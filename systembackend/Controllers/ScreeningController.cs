using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.Services;
using systembackend.DTOs;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class ScreeningController : ControllerBase
    {
        private const decimal MaxBasePrice = 100000m;
        private const decimal MaxPriceMultiplier = 10m;
        private const int UpcomingDays = 7;
        private readonly CinemaDbContext _context;

        public ScreeningController(CinemaDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetScreenings()
        {
            var rows = await _context.Screenings
                .Select(s => new
                {
                    s.Id,
                    s.RoomId,
                    s.MovieId,
                    MovieTitle = s.Movie.Title,
                    MovieActive = s.Movie.IsActive,
                    MovieNote = s.Movie.InternalNote,
                    RoomName = s.Room.RoomName,
                    s.StartTime,
                    s.BasePrice,
                    s.PriceMultiplier,
                    DurationMinutes = s.Movie.DurationMinutes,
                    PaidBookings = _context.Bookings.Count(b => b.ScreeningId == s.Id && b.BookingStatus == "Paid"),
                    CleanupMinutes = s.Room.DefaultCleanupTime
                })
                .OrderBy(s => s.StartTime)
                .ToListAsync();

            return Ok(rows.Select(r => new
            {
                r.Id,
                r.RoomId,
                r.MovieId,
                r.MovieTitle,
                r.MovieActive,
                ShowStatus = MovieShowStatus.Resolve(r.MovieNote, 0),
                r.RoomName,
                r.StartTime,
                r.BasePrice,
                r.PriceMultiplier,
                r.DurationMinutes,
                r.PaidBookings,
                r.CleanupMinutes
            }));
        }

        // GET: api/Screening/5/details
        [HttpGet("{id:int}/details")]
        public async Task<IActionResult> GetScreeningDetails(int id)
        {
            var s = await _context.Screenings
                .AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new
                {
                    x.Id,
                    x.StartTime,
                    x.BasePrice,
                    x.PriceMultiplier,
                    MovieId = x.MovieId,
                    MovieTitle = x.Movie.Title,
                    MovieActive = x.Movie.IsActive,
                    MovieNote = x.Movie.InternalNote,
                    DurationMinutes = x.Movie.DurationMinutes,
                    RoomName = x.Room.RoomName,
                    Capacity = _context.Seats.Count(t => t.RoomId == x.RoomId && t.IsAvailable != false),
                    AudioLanguage = x.AudioLanguage.Name,
                    SubtitleLanguage = x.SubtitleLanguage != null ? x.SubtitleLanguage.Name : null
                })
                .FirstOrDefaultAsync();

            if (s == null) return NotFound("A vetítés nem található.");

            var typeName = await _context.SeatTypes
                .Where(t => t.Multiplier == s.PriceMultiplier)
                .Select(t => t.TypeName)
                .FirstOrDefaultAsync();

            var bookings = await _context.Bookings
                .AsNoTracking()
                .Where(b => b.ScreeningId == id)
                .OrderByDescending(b => b.BookingTime)
                .Select(b => new
                {
                    b.Id,
                    b.BookingTime,
                    b.TotalPrice,
                    b.BookingStatus,
                    b.UserId,
                    UserName = b.User != null && b.User.Status != UserStatus.Deleted ? b.User.UserName : null,
                    Email = b.User != null && b.User.Status != UserStatus.Deleted ? b.User.Email : null,
                    FullName = b.User != null && b.User.UserProfile != null
                        ? ((b.User.UserProfile.LastName ?? "") + " " + (b.User.UserProfile.FirstName ?? "")).Trim()
                        : null,
                    MovieTitle = s.MovieTitle,
                    StartTime = s.StartTime,
                    RoomName = s.RoomName,
                    AudioLanguage = s.AudioLanguage,
                    SubtitleLanguage = s.SubtitleLanguage,
                    Tickets = b.Tickets.Select(t => new
                    {
                        t.Id,
                        PosX = t.Seat != null ? t.Seat.PosX : 0,
                        PosY = t.Seat != null ? t.Seat.PosY : 0,
                        SeatType = t.Seat != null ? t.Seat.SeatType.TypeName : null,
                        TicketType = t.TicketTypeName,
                        t.DiscountMultiplier,
                        t.SeatPrice,
                        t.FinalPrice
                    }).ToList()
                })
                .ToListAsync();

            var deadline = DateTime.Now.AddHours(1);
            var paid = bookings.Where(b => b.BookingStatus == "Paid").ToList();

            var ticketTypes = paid
                .SelectMany(b => b.Tickets)
                .GroupBy(t => t.TicketType ?? "Jegy")
                .Select(g => new { Name = g.Key, Count = g.Count() })
                .OrderByDescending(g => g.Count)
                .ToList();

            return Ok(new
            {
                s.Id,
                s.StartTime,
                s.BasePrice,
                s.PriceMultiplier,
                ScreeningType = typeName,
                s.MovieId,
                s.MovieTitle,
                ShowStatus = MovieShowStatus.Resolve(s.MovieNote, 0),
                s.MovieActive,
                s.RoomName,
                s.Capacity,
                s.AudioLanguage,
                s.SubtitleLanguage,
                SoldTickets = paid.Sum(b => b.Tickets.Count),
                Revenue = paid.Sum(b => b.TotalPrice),
                CancelledCount = bookings.Count(b => b.BookingStatus == "Cancelled"),
                TicketTypes = ticketTypes,
                Bookings = bookings.Select(b => new
                {
                    b.Id,
                    b.BookingTime,
                    b.TotalPrice,
                    b.BookingStatus,
                    b.UserId,
                    b.UserName,
                    b.Email,
                    b.FullName,
                    b.MovieTitle,
                    b.StartTime,
                    b.RoomName,
                    b.AudioLanguage,
                    b.SubtitleLanguage,
                    b.Tickets,
                    CanCancel = b.BookingStatus == "Paid" && b.StartTime > deadline
                })
            });
        }

        [AllowAnonymous]
        [HttpGet("upcoming")]
        public async Task<IActionResult> GetUpcoming()
        {
            var now = DateTime.Now;
            var until = now.Date.AddDays(UpcomingDays);

            var list = await _context.Screenings
                .AsNoTracking()
                .Where(s => s.MovieId != null
                         && s.StartTime > now
                         && s.StartTime < until
                         && s.Movie!.IsActive == true
                         && s.Movie.InternalNote == MovieShowStatus.NowShowing)
                .OrderBy(s => s.StartTime)
                .Select(s => new
                {
                    MovieId = s.MovieId!.Value,
                    s.StartTime,
                    AudioLanguage = s.AudioLanguage.Name
                })
                .ToListAsync();

            return Ok(list);
        }

        // GET: api/Screening/movie/5
        [AllowAnonymous]
        [HttpGet("movie/{movieId}")]
        public async Task<ActionResult<IEnumerable<object>>> GetScreeningsByMovie(int movieId)
        {
            var now = DateTime.Now;

            var list = await _context.Screenings
                .Where(s => s.MovieId == movieId
                         && s.StartTime > now
                         && s.Movie.IsActive == true
                         && s.Movie.InternalNote == MovieShowStatus.NowShowing)
                .OrderBy(s => s.StartTime)
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    RoomName = s.Room.RoomName,
                    s.BasePrice,
                    s.PriceMultiplier,
                    MinSeatMultiplier = _context.Seats
                        .Where(t => t.RoomId == s.RoomId && t.IsAvailable != false)
                        .Min(t => (decimal?)t.SeatType.Multiplier),
                    s.RoomId,
                    AudioLanguage = s.AudioLanguage.Name,
                    SubtitleLanguage = s.SubtitleLanguage != null ? s.SubtitleLanguage.Name : null
                })
                .ToListAsync();

            var format = await ScreeningFormat.LoadAsync(_context);

            return Ok(list.Select(s => new
            {
                s.Id,
                s.StartTime,
                s.RoomName,
                Price = PriceCalculator.SeatPrice(s.BasePrice, s.PriceMultiplier, s.MinSeatMultiplier ?? 1m),
                s.AudioLanguage,
                s.SubtitleLanguage,
                Format = format(s.PriceMultiplier)
            }));
        }

        [HttpPost]
        public async Task<IActionResult> CreateScreening([FromBody] ScreeningCreateDto dto)
        {
            if (dto == null) return BadRequest("Érvénytelen adatok.");
            if (dto.StartTime <= DateTime.Now)
                return BadRequest($"{dto.StartTime:yyyy. MM. dd. HH:mm} – múltbeli időpontra nem írható ki vetítés!");
            if (dto.BasePrice < 0 || dto.BasePrice > MaxBasePrice)
                return BadRequest($"Az alapár 0 és {MaxBasePrice:N0} Ft között lehet.");
            if (dto.PriceMultiplier <= 0 || dto.PriceMultiplier >= MaxPriceMultiplier)
                return BadRequest("Érvénytelen vetítéstípus-szorzó.");

            try
            {
                if (!await _context.Languages.AnyAsync(l => l.Id == dto.AudioLanguageId))
                    return BadRequest("Érvénytelen hangnyelv.");
                if (dto.SubtitleLanguageId != null && !await _context.Languages.AnyAsync(l => l.Id == dto.SubtitleLanguageId))
                    return BadRequest("Érvénytelen feliratnyelv.");
                var movie = await _context.Movies.FindAsync(dto.MovieId);
                if (movie == null) return NotFound("A film nem található.");
                if (movie.IsActive != true)
                    return BadRequest("Inaktív filmre nem írható ki vetítés!");

                var room = await _context.Rooms.FindAsync(dto.RoomId);
                if (room == null) return NotFound("A terem nem található.");
                if (room.IsActive != true)
                    return BadRequest("Inaktív terembe nem írható ki vetítés!");

                // Ütközésvizsgálat
                var newStart = dto.StartTime;
                var newEnd = newStart.AddMinutes(movie.DurationMinutes + room.DefaultCleanupTime);

                var candidates = await _context.Screenings
                    .Include(s => s.Movie)
                    .Where(s => s.RoomId == dto.RoomId
                             && s.StartTime < newEnd
                             && s.StartTime > newStart.AddHours(-24))
                    .ToListAsync();

                var conflict = candidates.FirstOrDefault(s =>
                    s.StartTime.AddMinutes((s.Movie?.DurationMinutes ?? 0) + room.DefaultCleanupTime) > newStart);

                if (conflict != null)
                {
                    var freeFrom = conflict.StartTime.AddMinutes((conflict.Movie?.DurationMinutes ?? 0) + room.DefaultCleanupTime);
                    return Conflict($"{newStart:yyyy. MM. dd. HH:mm} – ütközés: a(z) {room.RoomName} terem foglalt " +
                                    $"({conflict.Movie?.Title}, {conflict.StartTime:HH:mm}), legkorábban {freeFrom:HH:mm}-tól szabad.");
                }

                var newScreening = new Screening
                {
                    MovieId = dto.MovieId,
                    RoomId = dto.RoomId,
                    StartTime = dto.StartTime,
                    BasePrice = dto.BasePrice,
                    PriceMultiplier = dto.PriceMultiplier,
                    AudioLanguageId = dto.AudioLanguageId,
                    SubtitleLanguageId = dto.SubtitleLanguageId
                };

                _context.Screenings.Add(newScreening);
                await _context.SaveChangesAsync();

                return Ok(new { message = "Vetítés sikeresen rögzítve!", id = newScreening.Id });
            }
            catch (Exception ex)
            {
                return StatusCode(500, "Belső szerverhiba történt a vetítés mentésekor.");
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteScreening(int id)
        {
            var screening = await _context.Screenings.FindAsync(id);
            if (screening == null) return NotFound("A vetítés nem található.");

            try
            {
                _context.Screenings.Remove(screening);
                await _context.SaveChangesAsync();
                return Ok(new { message = "Vetítés sikeresen törölve." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Hiba a törlés során: {ex.Message}");
            }
        }

        // DELETE: api/Screening/movie/5
        [HttpDelete("movie/{movieId}")]
        public async Task<IActionResult> DeleteScreeningsByMovie(int movieId)
        {
            var movie = await _context.Movies.FirstOrDefaultAsync(m => m.Id == movieId);
            if (movie == null) return NotFound("A film nem található.");

            if (movie.IsActive == true && movie.InternalNote == MovieShowStatus.NowShowing)
                return BadRequest("Publikált film vetítései nem törölhetők. Előbb vond vissza a publikálást.");

            var screenings = await _context.Screenings
                .Where(s => s.MovieId == movieId)
                .ToListAsync();

            var screeningIds = screenings.Select(s => s.Id).ToList();
            var withBookings = await _context.Bookings
                .Where(b => b.ScreeningId != null && screeningIds.Contains(b.ScreeningId.Value))
                .Select(b => b.ScreeningId!.Value)
                .Distinct()
                .ToListAsync();

            var deletable = screenings.Where(s => !withBookings.Contains(s.Id)).ToList();
            var deletableIds = deletable.Select(s => s.Id).ToList();

            var holds = await _context.ReservedSeats
                .Where(r => r.ScreeningId != null && deletableIds.Contains(r.ScreeningId.Value))
                .ToListAsync();

            _context.ReservedSeats.RemoveRange(holds);
            _context.Screenings.RemoveRange(deletable);
            await _context.SaveChangesAsync();

            return Ok(new { deleted = deletable.Count, skipped = screenings.Count - deletable.Count });
        }

        [HttpGet("seat-types")]
        public async Task<ActionResult<IEnumerable<object>>> GetScreeningSeatTypes()
        {
            var types = await _context.SeatTypes
                .Select(st => new {
                    id = st.Id,
                    typeName = st.TypeName,
                    multiplier = st.Multiplier
                })
                .ToListAsync();
            return Ok(types);
        }

        [HttpGet("languages")]
        public async Task<ActionResult<IEnumerable<object>>> GetLanguages()
        {
            var languages = await _context.Languages
                .Select(l => new { l.Id, l.Name, l.IsoCode })
                .ToListAsync();
            return Ok(languages);
        }
        // GET: api/Screening/default-base-price
        [HttpGet("default-base-price")]
        public async Task<IActionResult> GetDefaultBasePrice()
        {
            var settings = await _context.PricingSettings.FirstOrDefaultAsync();
            if (settings == null) return NotFound("Az alapár beállítás nem található.");

            return Ok(new { defaultBasePrice = settings.DefaultBasePrice });
        }
    }
}
