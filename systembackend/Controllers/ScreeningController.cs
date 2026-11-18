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
                    ShowStatus = s.Movie.ShowStatus,
                    s.IsPublished,
                    RoomName = s.Room.RoomName,
                    s.StartTime,
                    s.BasePrice,
                    s.PriceMultiplier,
                    s.ScreeningTypeId,
                    ScreeningType = s.ScreeningType.TypeName,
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
                r.ShowStatus,
                r.IsPublished,
                r.RoomName,
                r.StartTime,
                r.BasePrice,
                r.PriceMultiplier,
                r.ScreeningTypeId,
                r.ScreeningType,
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
                    ScreeningType = x.ScreeningType.TypeName,
                    MovieId = x.MovieId,
                    MovieTitle = x.Movie.Title,
                    MovieActive = x.Movie.IsActive,
                    ShowStatus = x.Movie.ShowStatus,
                    x.IsPublished,
                    DurationMinutes = x.Movie.DurationMinutes,
                    RoomName = x.Room.RoomName,
                    Capacity = _context.Seats.Count(t => t.RoomId == x.RoomId && t.IsAvailable != false),
                    AudioLanguage = x.AudioLanguage.Name,
                    SubtitleLanguage = x.SubtitleLanguage != null ? x.SubtitleLanguage.Name : null
                })
                .FirstOrDefaultAsync();

            if (s == null) return NotFound("A vetítés nem található.");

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

            var now = DateTime.Now;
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
                s.ScreeningType,
                s.MovieId,
                s.MovieTitle,
                s.ShowStatus,
                s.IsPublished,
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
                    CanCancel = b.BookingStatus == "Paid" && BookingCancellation.IsCancellableByAdmin(b.StartTime, now)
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
                         && s.IsPublished
                         && s.Movie!.IsActive == true
                         && s.Movie.ShowStatus == MovieShowStatus.NowShowing)
                .OrderBy(s => s.StartTime)
                .Select(s => new
                {
                    MovieId = s.MovieId!.Value,
                    s.StartTime,
                    AudioLanguage = s.AudioLanguage.Name,
                    RoomName = s.Room.RoomName,
                    ScreeningType = s.ScreeningType.TypeName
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
                         && s.IsPublished
                         && s.Movie.IsActive == true
                         && s.Movie.ShowStatus == MovieShowStatus.NowShowing)
                .OrderBy(s => s.StartTime)
                .Select(s => new
                {
                    s.Id,
                    s.StartTime,
                    RoomName = s.Room.RoomName,
                    s.BasePrice,
                    s.PriceMultiplier,
                    Format = s.ScreeningType.TypeName,
                    MinSeatMultiplier = _context.Seats
                        .Where(t => t.RoomId == s.RoomId && t.IsAvailable != false)
                        .Min(t => (decimal?)t.SeatType.Multiplier),
                    s.RoomId,
                    AudioLanguage = s.AudioLanguage.Name,
                    SubtitleLanguage = s.SubtitleLanguage != null ? s.SubtitleLanguage.Name : null
                })
                .ToListAsync();

            return Ok(list.Select(s => new
            {
                s.Id,
                s.StartTime,
                s.RoomName,
                Price = PriceCalculator.SeatPrice(s.BasePrice, s.PriceMultiplier, s.MinSeatMultiplier ?? 1m),
                s.AudioLanguage,
                s.SubtitleLanguage,
                s.Format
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

            try
            {
                if (!await _context.Languages.AnyAsync(l => l.Id == dto.AudioLanguageId))
                    return BadRequest("Érvénytelen hangnyelv.");
                if (dto.SubtitleLanguageId != null && !await _context.Languages.AnyAsync(l => l.Id == dto.SubtitleLanguageId))
                    return BadRequest("Érvénytelen feliratnyelv.");
                var screeningType = await _context.ScreeningTypes.FindAsync(dto.ScreeningTypeId);
                if (screeningType == null) return BadRequest("Érvénytelen vetítéstípus.");
                var movie = await _context.Movies.FindAsync(dto.MovieId);
                if (movie == null) return NotFound("A film nem található.");
                if (movie.IsActive != true)
                    return BadRequest("Inaktív filmre nem írható ki vetítés!");
                var missingRequired = MovieCompleteness.MissingRequired(movie);
                if (missingRequired.Count > 0)
                    return BadRequest($"Hiányos adatú filmre nem írható ki vetítés! Hiányzik: {string.Join(", ", missingRequired)}.");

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
                    ScreeningTypeId = screeningType.Id,
                    PriceMultiplier = screeningType.Multiplier,
                    AudioLanguageId = dto.AudioLanguageId,
                    SubtitleLanguageId = dto.SubtitleLanguageId,
                    IsPublished = false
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
            if (screening.IsPublished)
                return BadRequest("Publikált vetítés nem törölhető. Előbb vond vissza a publikálást.");
            if (await _context.Bookings.AnyAsync(b => b.ScreeningId == id))
                return BadRequest("A vetítéshez foglalás tartozik, nem törölhető.");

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

        // POST: api/Screening/delete
        [HttpPost("delete")]
        public async Task<IActionResult> DeleteScreenings([FromBody] ScreeningIdsRequest request)
        {
            var (items, error) = await LoadSelectionAsync(request?.Ids);
            if (error != null) return error;

            var published = items!.Where(s => s.IsPublished).ToList();
            if (published.Count > 0)
                return BadRequest($"Publikált vetítés nem törölhető, előbb vond vissza: {IdList(published)}");

            var ids = items!.Select(s => s.Id).ToList();
            var withBookings = await _context.Bookings
                .Where(b => b.ScreeningId != null && ids.Contains(b.ScreeningId.Value))
                .Select(b => b.ScreeningId!.Value)
                .Distinct()
                .ToListAsync();
            if (withBookings.Count > 0)
                return BadRequest($"Ezekhez a vetítésekhez foglalás tartozik, nem törölhetők: {IdList(items!.Where(s => withBookings.Contains(s.Id)))}");

            var holds = await _context.ReservedSeats
                .Where(r => r.ScreeningId != null && ids.Contains(r.ScreeningId.Value))
                .ToListAsync();

            _context.ReservedSeats.RemoveRange(holds);
            _context.Screenings.RemoveRange(items!);
            await _context.SaveChangesAsync();

            return Ok(new { deleted = items!.Count });
        }

        // POST: api/Screening/publish
        [HttpPost("publish")]
        public async Task<IActionResult> PublishScreenings([FromBody] ScreeningIdsRequest request)
        {
            var now = DateTime.Now;
            var (items, error) = await LoadSelectionAsync(request?.Ids);
            if (error != null) return error;

            var movie = items![0].Movie!;
            if (movie.IsActive != true)
                return BadRequest("Inaktív film vetítései nem publikálhatók. Előbb aktiváld a filmet.");
            var missingRequired = MovieCompleteness.MissingRequired(movie);
            if (missingRequired.Count > 0)
                return BadRequest($"Hiányos adatú film vetítései nem publikálhatók. Hiányzik: {string.Join(", ", missingRequired)}.");

            var invalid = items!.Where(s => s.IsPublished || s.StartTime <= now).ToList();
            if (invalid.Count > 0)
                return BadRequest($"Ezek a vetítések már publikáltak vagy lejártak: {IdList(invalid)}");

            await using var tx = await _context.Database.BeginTransactionAsync();

            foreach (var s in items!) s.IsPublished = true;
            movie.ShowStatus = MovieShowStatus.NowShowing;
            movie.UpdatedAt = now;
            await _context.SaveChangesAsync();

            await tx.CommitAsync();

            return Ok(new { published = items!.Count });
        }

        // POST: api/Screening/unpublish
        [HttpPost("unpublish")]
        public async Task<IActionResult> UnpublishScreenings([FromBody] ScreeningIdsRequest request)
        {
            var now = DateTime.Now;
            var (items, error) = await LoadSelectionAsync(request?.Ids);
            if (error != null) return error;

            var movie = items![0].Movie!;

            var invalid = items!.Where(s => !s.IsPublished || s.StartTime <= now).ToList();
            if (invalid.Count > 0)
                return BadRequest($"Ezek a vetítések nincsenek publikálva vagy lejártak: {IdList(invalid)}");

            var ids = items!.Select(s => s.Id).ToList();
            var booked = await _context.Bookings
                .Where(b => b.ScreeningId != null && ids.Contains(b.ScreeningId.Value) && b.BookingStatus == "Paid")
                .Select(b => b.ScreeningId!.Value)
                .Distinct()
                .ToListAsync();
            if (booked.Count > 0)
                return Conflict($"Ezekre a vetítésekre már érkezett foglalás, nem vonhatók vissza: {IdList(items!.Where(s => booked.Contains(s.Id)))}");

            await using var tx = await _context.Database.BeginTransactionAsync();

            await ScreeningPublishing.RemovePendingHoldsAsync(_context, ids);
            foreach (var s in items!) s.IsPublished = false;

            var othersLeft = await _context.Screenings.AnyAsync(s => s.MovieId == movie.Id
                                                                  && !ids.Contains(s.Id)
                                                                  && s.IsPublished
                                                                  && s.StartTime > now);
            if (!othersLeft)
            {
                movie.ShowStatus = MovieShowStatus.Draft;
                movie.UpdatedAt = now;
            }

            await _context.SaveChangesAsync();
            await tx.CommitAsync();

            return Ok(new { unpublished = items!.Count, movieUnpublished = !othersLeft });
        }

        // POST: api/Screening/5/unpublish
        [HttpPost("{id:int}/unpublish")]
        public Task<IActionResult> UnpublishScreening(int id) =>
            UnpublishScreenings(new ScreeningIdsRequest { Ids = new List<int> { id } });

        private async Task<(List<Screening>? Items, IActionResult? Error)> LoadSelectionAsync(List<int>? ids)
        {
            var distinct = ids?.Distinct().ToList() ?? new List<int>();
            if (distinct.Count == 0) return (null, BadRequest("Nincs kijelölt vetítés."));

            var items = await _context.Screenings
                .Include(s => s.Movie)
                .Where(s => distinct.Contains(s.Id))
                .ToListAsync();

            if (items.Count != distinct.Count || items.Any(s => s.Movie == null))
                return (null, NotFound("A kijelölt vetítések közül legalább egy nem található."));
            if (items.Select(s => s.MovieId).Distinct().Count() > 1)
                return (null, BadRequest("Egyszerre csak egy film vetítései kezelhetők."));

            return (items, null);
        }

        private static string IdList(IEnumerable<Screening> screenings) =>
            string.Join(", ", screenings.Select(s => $"#{s.Id}"));

        [HttpGet("screening-types")]
        public async Task<ActionResult<IEnumerable<object>>> GetScreeningTypes()
        {
            var types = await _context.ScreeningTypes
                .OrderBy(t => t.Multiplier)
                .Select(t => new { t.Id, t.TypeName, t.Multiplier })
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
