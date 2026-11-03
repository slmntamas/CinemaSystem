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
                    Price = s.BasePrice * s.PriceMultiplier,
                    AudioLanguage = s.AudioLanguage.Name,
                    SubtitleLanguage = s.SubtitleLanguage != null ? s.SubtitleLanguage.Name : null
                })
                .ToListAsync();

            return Ok(list);
        }

        [HttpPost]
        public async Task<IActionResult> CreateScreening([FromBody] ScreeningCreateDto dto)
        {
            if (dto == null) return BadRequest("Érvénytelen adatok.");

            try
            {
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
                return StatusCode(500, $"Belső szerverhiba: {ex.Message}");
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
    }
}
