using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.DTOs;
using systembackend.Services;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    [ServiceFilter(typeof(ActiveUserFilter))]
    public class ReservationController : ControllerBase
    {
        private const int HoldMinutes = 10;
        private const int MaxSeatsPerBooking = 8;

        private readonly CinemaDbContext _context;

        public ReservationController(CinemaDbContext context)
        {
            _context = context;
        }

        private int CurrentUserId => int.Parse(User.FindFirst("sub")!.Value);

        // GET: api/Reservation/screening/5
        [HttpGet("screening/{screeningId}")]
        public async Task<IActionResult> GetScreeningSeats(int screeningId)
        {
            var now = DateTime.Now;
            var userId = CurrentUserId;

            var screening = await _context.Screenings
                .Where(s => s.Id == screeningId)
                .Select(s => new
                {
                    s.Id,
                    s.MovieId,
                    s.RoomId,
                    s.StartTime,
                    s.BasePrice,
                    s.PriceMultiplier,
                    MovieTitle = s.Movie.Title,
                    AgeRating = s.Movie.AgeRating,
                    MovieActive = s.Movie.IsActive,
                    ShowStatus = s.Movie.ShowStatus,
                    s.IsPublished,
                    RoomName = s.Room.RoomName,
                    s.Room.TotalRows,
                    s.Room.TotalColumns,
                    AudioLanguage = s.AudioLanguage.Name,
                    SubtitleLanguage = s.SubtitleLanguage != null ? s.SubtitleLanguage.Name : null
                })
                .FirstOrDefaultAsync();

            if (screening == null) return NotFound("A vetítés nem található.");
            if (screening.StartTime <= now) return BadRequest("Erre a vetítésre már nem lehet jegyet foglalni.");
            if (!screening.IsPublished || screening.MovieActive != true || screening.ShowStatus != MovieShowStatus.NowShowing)
                return BadRequest("Ez a vetítés jelenleg nem foglalható.");
            var ageError = await AgeRestriction.CheckAsync(_context, User, userId, screening.AgeRating, screening.StartTime);
            if (ageError != null) return BadRequest(ageError);

            var format = await ScreeningFormat.LoadAsync(_context);

            var seats = await _context.Seats
                .Where(s => s.RoomId == screening.RoomId)
                .Select(s => new
                {
                    s.Id,
                    s.RowNumber,
                    s.SeatNumber,
                    s.PosX,
                    s.PosY,
                    s.SeatTypeId,
                    SeatTypeName = s.SeatType.TypeName,
                    SeatMultiplier = s.SeatType.Multiplier,
                    s.IsAvailable
                })
                .ToListAsync();

            var reservations = await _context.ReservedSeats
                .Where(r => r.ScreeningId == screeningId && (r.IsConfirmed == true || r.ExpiresAt > now))
                .Select(r => new { r.SeatId, r.UserId, r.IsConfirmed, r.ExpiresAt })
                .ToListAsync();

            var bySeat = reservations
                .Where(r => r.SeatId != null)
                .ToDictionary(r => r.SeatId!.Value);

            string StatusOf(int seatId, bool? isAvailable)
            {
                if (isAvailable == false) return "unavailable";
                if (bySeat.TryGetValue(seatId, out var r))
                    return (r.IsConfirmed != true && r.UserId == userId) ? "mine" : "taken";
                return "free";
            }

            var myHold = reservations.Where(r => r.IsConfirmed != true && r.UserId == userId).ToList();
            int? mySecondsLeft = myHold.Count > 0
                ? Math.Max(0, (int)Math.Ceiling((myHold.Min(r => r.ExpiresAt) - now).TotalSeconds))
                : null;

            return Ok(new
            {
                screening = new
                {
                    screening.Id,
                    screening.MovieId,
                    screening.MovieTitle,
                    screening.AgeRating,
                    screening.RoomName,
                    screening.StartTime,
                    screening.TotalRows,
                    screening.TotalColumns,
                    screening.AudioLanguage,
                    screening.SubtitleLanguage,
                    Format = format(screening.PriceMultiplier),
                    HoldMinutes,
                    MaxSeats = MaxSeatsPerBooking
                },
                seats = seats.Select(s => new
                {
                    s.Id,
                    s.RowNumber,
                    s.SeatNumber,
                    s.PosX,
                    s.PosY,
                    s.SeatTypeId,
                    s.SeatTypeName,
                    Price = PriceCalculator.SeatPrice(screening.BasePrice, screening.PriceMultiplier, s.SeatMultiplier),
                    Status = StatusOf(s.Id, s.IsAvailable)
                }),
                mySecondsLeft
            });
        }

        // POST: api/Reservation/screening/5/hold
        [HttpPost("screening/{screeningId}/hold")]
        public async Task<IActionResult> HoldSeats(int screeningId, [FromBody] HoldRequest request)
        {
            var now = DateTime.Now;
            var userId = CurrentUserId;
            var seatIds = (request?.SeatIds ?? new List<int>()).Distinct().ToList();

            if (seatIds.Count == 0) return BadRequest("Válassz legalább egy széket!");
            if (seatIds.Count > MaxSeatsPerBooking)
                return BadRequest($"Egyszerre legfeljebb {MaxSeatsPerBooking} szék foglalható!");

            var screening = await _context.Screenings
                .Include(s => s.Movie)
                .Include(s => s.Room)
                .FirstOrDefaultAsync(s => s.Id == screeningId);

            if (screening == null) return NotFound("A vetítés nem található.");
            if (screening.StartTime <= now) return BadRequest("Erre a vetítésre már nem lehet jegyet foglalni.");
            if (!screening.IsPublished || screening.Movie?.IsActive != true || screening.Movie.ShowStatus != MovieShowStatus.NowShowing)
                return BadRequest("Ez a vetítés jelenleg nem foglalható.");
            var ageError = await AgeRestriction.CheckAsync(_context, User, userId, screening.Movie.AgeRating, screening.StartTime);
            if (ageError != null) return BadRequest(ageError);

            var validSeatCount = await _context.Seats
                .CountAsync(s => s.RoomId == screening.RoomId && seatIds.Contains(s.Id) && s.IsAvailable != false);
            if (validSeatCount != seatIds.Count)
                return BadRequest("A kiválasztott székek közül legalább egy nem elérhető.");

            var stale = await _context.ReservedSeats
                .Where(r => r.ScreeningId == screeningId
                         && r.IsConfirmed != true
                         && (r.ExpiresAt <= now || r.UserId == userId))
                .ToListAsync();
            var staleIds = stale.Select(r => r.Id).ToList();
            var otherHolds = await _context.ReservedSeats
                .Where(r => r.ScreeningId != screeningId && r.UserId == userId && r.IsConfirmed != true)
                .ToListAsync();

            var blocked = await _context.ReservedSeats
                .AnyAsync(r => r.ScreeningId == screeningId
                            && seatIds.Contains(r.SeatId ?? 0)
                            && !staleIds.Contains(r.Id));

            if (blocked)
                return Conflict("Közben valaki lefoglalta az egyik kiválasztott széket. Válassz másikat!");

            try
            {
                await using var tx = await _context.Database.BeginTransactionAsync();

                await _context.ReservedSeats
                    .Where(r => staleIds.Contains(r.Id) && r.IsConfirmed != true
                             && (r.ExpiresAt <= now || r.UserId == userId))
                    .ExecuteDeleteAsync();

                var otherHoldIds = otherHolds.Select(r => r.Id).ToList();
                await _context.ReservedSeats
                    .Where(r => otherHoldIds.Contains(r.Id) && r.IsConfirmed != true)
                    .ExecuteDeleteAsync();

                var expiresAt = now.AddMinutes(HoldMinutes);
                var sessionId = Guid.NewGuid().ToString();

                foreach (var seatId in seatIds)
                {
                    _context.ReservedSeats.Add(new ReservedSeat
                    {
                        ScreeningId = screeningId,
                        SeatId = seatId,
                        UserId = userId,
                        SessionId = sessionId,
                        ExpiresAt = expiresAt,
                        IsConfirmed = false
                    });
                }

                await _context.SaveChangesAsync();
                await tx.CommitAsync();

                return Ok(new { message = "Helyek lefoglalva!", secondsLeft = HoldMinutes * 60 });
            }
            catch (DbUpdateException)
            {
                return Conflict("Közben valaki lefoglalta az egyik kiválasztott széket. Válassz másikat!");
            }
        }

        // DELETE: api/Reservation/screening/5/hold
        [HttpDelete("screening/{screeningId}/hold")]
        public async Task<IActionResult> ReleaseSeats(int screeningId)
        {
            var userId = CurrentUserId;

            var mine = await _context.ReservedSeats
                .Where(r => r.ScreeningId == screeningId && r.UserId == userId && r.IsConfirmed != true)
                .ToListAsync();

            _context.ReservedSeats.RemoveRange(mine);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Foglalás visszavonva." });
        }

        // GET: api/Reservation/active-hold
        [HttpGet("active-hold")]
        public async Task<IActionResult> GetActiveHold()
        {
            var now = DateTime.Now;
            var userId = CurrentUserId;

            var holds = await _context.ReservedSeats
                .Where(r => r.UserId == userId && r.IsConfirmed != true && r.ExpiresAt > now && r.ScreeningId != null)
                .Select(r => new { ScreeningId = r.ScreeningId!.Value, r.ExpiresAt })
                .ToListAsync();

            if (holds.Count == 0) return Ok(new { active = false });

            var screeningId = holds
                .GroupBy(h => h.ScreeningId)
                .OrderByDescending(g => g.Max(h => h.ExpiresAt))
                .First().Key;

            var mine = holds.Where(h => h.ScreeningId == screeningId).ToList();

            var screening = await _context.Screenings
                .Where(s => s.Id == screeningId)
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    MovieTitle = s.Movie.Title,
                    RoomName = s.Room.RoomName
                })
                .FirstOrDefaultAsync();

            if (screening == null || screening.StartTime <= now) return Ok(new { active = false });

            var secondsLeft = Math.Max(0, (int)Math.Ceiling((mine.Min(h => h.ExpiresAt) - now).TotalSeconds));

            return Ok(new
            {
                active = true,
                screeningId = screening.Id,
                screening.MovieTitle,
                screening.StartTime,
                screening.RoomName,
                seatCount = mine.Count,
                secondsLeft
            });
        }
    }
}