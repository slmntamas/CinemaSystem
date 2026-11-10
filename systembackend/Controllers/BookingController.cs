using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.DTOs;
using systembackend.Models;
using systembackend.Services;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    [ServiceFilter(typeof(ActiveUserFilter))]
    public class BookingController : ControllerBase
    {
        private const string ChildTicketName = "Gyermek";
        private const int ChildMaxAgeRating = 12;
        private const int CancelHoursBefore = 1;

        private readonly CinemaDbContext _context;

        public BookingController(CinemaDbContext context)
        {
            _context = context;
        }

        private int CurrentUserId => int.Parse(User.FindFirst("sub")!.Value);

        // GET: api/Booking/ticket-types
        [HttpGet("ticket-types")]
        public async Task<IActionResult> GetTicketTypes()
        {
            var types = await _context.TicketTypes
                .OrderByDescending(t => t.DiscountMultiplier)
                .Select(t => new
                {
                    t.Id,
                    t.Name,
                    t.DiscountMultiplier,
                    IsChild = t.Name == ChildTicketName
                })
                .ToListAsync();

            return Ok(new { childMaxAgeRating = ChildMaxAgeRating, types });
        }

        // POST: api/Booking/screening/5/checkout (szimulált fizetés)
        [HttpPost("screening/{screeningId}/checkout")]
        public async Task<IActionResult> Checkout(int screeningId, [FromBody] CheckoutRequest request)
        {
            var now = DateTime.Now;
            var userId = CurrentUserId;
            var items = request?.Seats ?? new List<CheckoutSeat>();

            if (items.Count == 0) return BadRequest("Nincs kiválasztott szék.");
            if (items.Select(i => i.SeatId).Distinct().Count() != items.Count)
                return BadRequest("Egy szék csak egyszer szerepelhet.");

            var screening = await _context.Screenings
                .Include(s => s.Movie)
                .Include(s => s.Room)
                .FirstOrDefaultAsync(s => s.Id == screeningId);

            if (screening == null) return NotFound("A vetítés nem található.");
            if (screening.StartTime <= now) return BadRequest("Erre a vetítésre már nem lehet jegyet vásárolni.");
            if (screening.Movie?.IsActive != true || screening.Movie.InternalNote != MovieShowStatus.NowShowing)
                return BadRequest("Ez a vetítés jelenleg nem foglalható.");
            var ageError = await AgeRestriction.CheckAsync(_context, User, userId, screening.Movie.AgeRating, screening.StartTime);
            if (ageError != null) return BadRequest(ageError);

            var holds = await _context.ReservedSeats
                .Where(r => r.ScreeningId == screeningId && r.UserId == userId
                         && r.IsConfirmed != true && r.ExpiresAt > now)
                .ToListAsync();

            var holdSeatIds = holds.Select(h => h.SeatId ?? 0).ToHashSet();
            if (!holdSeatIds.SetEquals(items.Select(i => i.SeatId)))
                return Conflict("A foglalásod lejárt vagy megváltozott. Válaszd ki újra a helyeket!");

            var ticketTypeIds = items.Select(i => i.TicketTypeId).Distinct().ToList();
            var ticketTypes = await _context.TicketTypes
                .Where(t => ticketTypeIds.Contains(t.Id))
                .ToDictionaryAsync(t => t.Id);
            if (ticketTypes.Count != ticketTypeIds.Count)
                return BadRequest("Érvénytelen jegytípus.");

            var seatIds = items.Select(i => i.SeatId).ToList();
            var seats = await _context.Seats
                .Include(s => s.SeatType)
                .Where(s => seatIds.Contains(s.Id))
                .ToDictionaryAsync(s => s.Id);

            var tickets = new List<Ticket>();
            decimal total = 0;

            foreach (var item in items)
            {
                var type = ticketTypes[item.TicketTypeId];
                var seat = seats[item.SeatId];

                if (type.Name == ChildTicketName && (screening.Movie.AgeRating < 0 || screening.Movie.AgeRating > ChildMaxAgeRating))
                    return BadRequest($"Gyermekjegy csak {ChildMaxAgeRating} éves vagy annál kisebb korhatárú filmre váltható.");

                var seatPrice = PriceCalculator.SeatPrice(screening.BasePrice, screening.PriceMultiplier, seat.SeatType.Multiplier);
                var finalPrice = PriceCalculator.FinalPrice(seatPrice, type.DiscountMultiplier);

                total += finalPrice;
                tickets.Add(new Ticket
                {
                    SeatId = seat.Id,
                    TicketTypeId = type.Id,
                    TicketTypeName = type.Name,
                    DiscountMultiplier = type.DiscountMultiplier,
                    SeatPrice = seatPrice,
                    FinalPrice = finalPrice
                });
            }

            if (request?.ExpectedTotal is decimal expected && expected != total)
                return Conflict($"Az ár időközben megváltozott, a fizetendő összeg most {total:N0} Ft. Ellenőrizd, és fizess újra!");

            await using var tx = await _context.Database.BeginTransactionAsync();

            var holdIds = holds.Select(h => h.Id).ToList();
            var confirmNow = DateTime.Now;
            var confirmed = await _context.ReservedSeats
                .Where(r => holdIds.Contains(r.Id) && r.IsConfirmed != true && r.ExpiresAt > confirmNow)
                .ExecuteUpdateAsync(s => s.SetProperty(r => r.IsConfirmed, true));

            if (confirmed != holdIds.Count)
            {
                await tx.RollbackAsync();
                return Conflict("A foglalásod lejárt vagy megváltozott. Válaszd ki újra a helyeket!");
            }

            var booking = new Booking
            {
                UserId = userId,
                ScreeningId = screeningId,
                BookingTime = now,
                TotalPrice = total,
                BookingStatus = "Paid"
            };
            _context.Bookings.Add(booking);
            await _context.SaveChangesAsync();

            foreach (var ticket in tickets) ticket.BookingId = booking.Id;
            _context.Tickets.AddRange(tickets);

            await _context.SaveChangesAsync();
            await tx.CommitAsync();

            return Ok(new { message = "Sikeres fizetés!", bookingId = booking.Id, total });
        }

        // GET: api/Booking/mine
        [HttpGet("mine")]
        public async Task<IActionResult> GetMyBookings()
        {
            var userId = CurrentUserId;

            var rows = await _context.Bookings
                .Where(b => b.UserId == userId)
                .OrderByDescending(b => b.BookingTime)
                .Select(b => new
                {
                    b.Id,
                    b.BookingTime,
                    b.TotalPrice,
                    b.BookingStatus,
                    StartTime = b.Screening!.StartTime,
                    MovieId = b.Screening.MovieId,
                    MovieTitle = b.Screening.Movie!.Title,
                    PosterUrl = b.Screening.Movie!.PosterUrl,
                    RoomName = b.Screening.Room!.RoomName,
                    Tickets = b.Tickets.Select(t => new
                    {
                        PosX = t.Seat!.PosX,
                        PosY = t.Seat.PosY,
                        TicketType = t.TicketTypeName,
                        t.DiscountMultiplier,
                        t.SeatPrice,
                        t.FinalPrice
                    }).ToList()
                })
                .ToListAsync();

            var deadline = DateTime.Now.AddHours(CancelHoursBefore);

            return Ok(rows.Select(r => new
            {
                r.Id,
                r.BookingTime,
                r.TotalPrice,
                r.BookingStatus,
                r.StartTime,
                r.MovieId,
                r.MovieTitle,
                r.PosterUrl,
                r.RoomName,
                r.Tickets,
                CanCancel = r.BookingStatus == "Paid" && r.StartTime > deadline
            }));
        }

        // POST: api/Booking/5/cancel
        [HttpPost("{id}/cancel")]
        public async Task<IActionResult> Cancel(int id)
        {
            var userId = CurrentUserId;

            var booking = await _context.Bookings
                .Include(b => b.Screening)
                .Include(b => b.Tickets)
                .FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId);

            if (booking == null) return NotFound("A foglalás nem található.");
            if (booking.BookingStatus != "Paid") return BadRequest("Ez a foglalás már nem mondható le.");
            if (booking.Screening == null || booking.Screening.StartTime <= DateTime.Now.AddHours(CancelHoursBefore))
                return BadRequest($"A foglalás a vetítés előtt legfeljebb {CancelHoursBefore} órával mondható le.");

            var seatIds = booking.Tickets.Select(t => t.SeatId ?? 0).ToList();
            var reserved = await _context.ReservedSeats
                .Where(r => r.ScreeningId == booking.ScreeningId && r.UserId == userId
                         && r.IsConfirmed == true && seatIds.Contains(r.SeatId ?? 0))
                .ToListAsync();

            _context.ReservedSeats.RemoveRange(reserved);
            booking.BookingStatus = "Cancelled";
            await _context.SaveChangesAsync();

            return Ok(new { message = "A foglalás lemondva, a helyek felszabadultak." });
        }
    }
}