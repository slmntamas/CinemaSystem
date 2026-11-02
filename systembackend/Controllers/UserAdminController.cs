using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.Services;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class UserAdminController : ControllerBase
    {
        private const int CancelHoursBefore = 1; // ugyanaz, mint a BookingController-ben

        private readonly CinemaDbContext _context;

        public UserAdminController(CinemaDbContext context)
        {
            _context = context;
        }

        private int CurrentUserId => int.Parse(User.FindFirst("sub")!.Value);

        // GET: api/UserAdmin
        [HttpGet]
        public async Task<IActionResult> GetUsers()
        {
            var users = await _context.Users
                .AsNoTracking()
                .OrderBy(u => u.Id)
                .Select(u => new
                {
                    u.Id,
                    u.UserName,
                    u.Email,
                    Role = u.Role != null ? u.Role.Type : null,
                    FirstName = u.UserProfile != null ? u.UserProfile.FirstName : null,
                    LastName = u.UserProfile != null ? u.UserProfile.LastName : null,
                    u.RegistrationDate,
                    u.LastLogin,
                    BookingCount = u.Bookings.Count(b => b.BookingStatus == "Paid")
                })
                .ToListAsync();

            return Ok(users);
        }

        // GET: api/UserAdmin/5
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetUser(int id)
        {
            var user = await _context.Users
                .AsNoTracking()
                .Include(u => u.Role)
                .Include(u => u.UserProfile)
                .Include(u => u.Genres)
                .FirstOrDefaultAsync(u => u.Id == id);

            if (user == null) return NotFound("A felhasználó nem található.");

            var rows = await _context.Bookings
                .AsNoTracking()
                .Where(b => b.UserId == id)
                .OrderByDescending(b => b.BookingTime)
                .Select(b => new
                {
                    b.Id,
                    b.BookingTime,
                    b.TotalPrice,
                    b.BookingStatus,
                    b.UserId,
                    UserName = b.User != null ? b.User.UserName : null,
                    Email = b.User != null ? b.User.Email : null,
                    FullName = b.User != null && b.User.UserProfile != null
                        ? ((b.User.UserProfile.LastName ?? "") + " " + (b.User.UserProfile.FirstName ?? "")).Trim()
                        : null,
                    MovieId = b.Screening!.MovieId,
                    MovieTitle = b.Screening.Movie!.Title,
                    StartTime = b.Screening.StartTime,
                    RoomName = b.Screening.Room!.RoomName,
                    AudioLanguage = b.Screening.AudioLanguage.Name,
                    SubtitleLanguage = b.Screening.SubtitleLanguage != null ? b.Screening.SubtitleLanguage.Name : null,
                    Tickets = b.Tickets.Select(t => new
                    {
                        t.Id,
                        PosX = t.Seat != null ? t.Seat.PosX : 0,
                        PosY = t.Seat != null ? t.Seat.PosY : 0,
                        SeatType = t.Seat != null ? t.Seat.SeatType.TypeName : null,
                        TicketType = t.TicketType != null ? t.TicketType.Name : null,
                        t.FinalPrice
                    }).ToList()
                })
                .ToListAsync();

            var deadline = DateTime.Now.AddHours(CancelHoursBefore);

            int? age = null;
            var birth = user.UserProfile?.BirthDate;
            if (birth != null)
            {
                var today = DateOnly.FromDateTime(DateTime.Today);
                age = today.Year - birth.Value.Year - (today < birth.Value.AddYears(today.Year - birth.Value.Year) ? 1 : 0);
            }

            return Ok(new
            {
                user.Id,
                user.UserName,
                user.Email,
                Role = user.Role?.Type,
                user.RegistrationDate,
                user.LastLogin,
                FirstName = user.UserProfile?.FirstName,
                LastName = user.UserProfile?.LastName,
                BirthDate = birth,
                Age = age,
                Genres = user.Genres.Select(g => g.Type).OrderBy(g => g).ToList(),
                Bookings = rows.Select(r => new
                {
                    r.Id,
                    r.BookingTime,
                    r.TotalPrice,
                    r.BookingStatus,
                    r.UserId,
                    r.UserName,
                    r.Email,
                    r.FullName,
                    r.MovieId,
                    r.MovieTitle,
                    r.StartTime,
                    r.RoomName,
                    r.AudioLanguage,
                    r.SubtitleLanguage,
                    r.Tickets,
                    CanCancel = r.BookingStatus == "Paid" && r.StartTime > deadline
                })
            });
        }

        // POST: api/UserAdmin/5/suspend
        [HttpPost("{id:int}/suspend")]
        public async Task<IActionResult> Suspend(int id)
        {
            if (id == CurrentUserId) return BadRequest("Saját magadat nem függesztheted fel.");

            var user = await _context.Users.Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == id);
            if (user == null) return NotFound("A felhasználó nem található.");
            if (user.Role?.Type != RoleNames.Customer)
                return BadRequest("Csak Customer szerepkörű felhasználó függeszthető fel.");

            user.RoleId = (await GetOrCreateRole(RoleNames.SuspendedCustomer)).Id;
            await _context.SaveChangesAsync();

            return Ok(new { message = "A felhasználó felfüggesztve." });
        }

        // POST: api/UserAdmin/5/unsuspend
        [HttpPost("{id:int}/unsuspend")]
        public async Task<IActionResult> Unsuspend(int id)
        {
            var user = await _context.Users.Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == id);
            if (user == null) return NotFound("A felhasználó nem található.");
            if (user.Role?.Type != RoleNames.SuspendedCustomer)
                return BadRequest("A felhasználó nincs felfüggesztve.");

            user.RoleId = (await GetOrCreateRole(RoleNames.Customer)).Id;
            await _context.SaveChangesAsync();

            return Ok(new { message = "A felfüggesztés feloldva." });
        }

        // POST: api/UserAdmin/bookings/5/cancel
        [HttpPost("bookings/{bookingId:int}/cancel")]
        public async Task<IActionResult> CancelBooking(int bookingId)
        {
            var booking = await _context.Bookings
                .Include(b => b.Screening)
                .Include(b => b.Tickets)
                .FirstOrDefaultAsync(b => b.Id == bookingId);

            if (booking == null) return NotFound("A foglalás nem található.");
            if (booking.BookingStatus != "Paid") return BadRequest("Ez a foglalás már nem mondható le.");
            if (booking.Screening == null || booking.Screening.StartTime <= DateTime.Now.AddHours(CancelHoursBefore))
                return BadRequest($"A foglalás a vetítés előtt legfeljebb {CancelHoursBefore} órával mondható le.");

            var seatIds = booking.Tickets.Select(t => t.SeatId ?? 0).ToList();
            var reserved = await _context.ReservedSeats
                .Where(r => r.ScreeningId == booking.ScreeningId && r.UserId == booking.UserId
                         && r.IsConfirmed == true && seatIds.Contains(r.SeatId ?? 0))
                .ToListAsync();

            _context.ReservedSeats.RemoveRange(reserved);
            booking.BookingStatus = "Cancelled";
            await _context.SaveChangesAsync();

            return Ok(new { message = "A foglalás lemondva, a helyek felszabadultak." });
        }

        private async Task<Role> GetOrCreateRole(string type)
        {
            var role = await _context.Roles.FirstOrDefaultAsync(r => r.Type == type);
            if (role == null)
            {
                role = new Role { Type = type };
                _context.Roles.Add(role);
                await _context.SaveChangesAsync();
            }
            return role;
        }
    }
}