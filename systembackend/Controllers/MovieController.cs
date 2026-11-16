using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.DTOs;
using systembackend.Models;
using systembackend.Services;

namespace systembackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class MovieController : ControllerBase
    {
        private readonly CinemaDbContext _context;
        private readonly TmdbService _tmdbService;
        private const string ImageBaseUrl = "https://image.tmdb.org/t/p/w500";
        private const string BackdropBaseUrl = "https://image.tmdb.org/t/p/original";
        private const int MaxTitleLength = 255;

        public MovieController(CinemaDbContext context, TmdbService tmdbService)
        {
            _context = context;
            _tmdbService = tmdbService;
        }

        [Authorize(Roles = "Admin")]
        [HttpGet("tmdb/search")]
        public async Task<IActionResult> SearchTmdb([FromQuery] string query)
        {
            if (string.IsNullOrWhiteSpace(query))
                return BadRequest("Keresési kulcsszó megadása kötelező!");

            try
            {
                var results = await _tmdbService.SearchMoviesAsync(query);
                return Ok(results);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Hiba a TMDB keresés során: {ex.Message}");
            }
        }

        // POST: api/Movie/import/123
        [Authorize(Roles = "Admin")]
        [HttpPost("import/{tmdbId}")]
        public async Task<IActionResult> ImportMovie(int tmdbId)
        {
            try
            {
                var movie = await _tmdbService.ImportMovieAsync(tmdbId);

                if (movie == null)
                    return NotFound("A film nem található a TMDB rendszerében.");

                return Ok(new
                {
                    message = "Film sikeresen importálva!",
                    id = movie.Id,
                    title = movie.Title
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Hiba az importálás során: {ex.Message}");
            }
        }

        // GET: api/Movie
        [HttpGet]
        public async Task<IActionResult> GetMovies()
        {
            try
            {
                var now = DateTime.Now;
                var isAdmin = User.IsInRole("Admin");

                var rows = await _context.Movies
                    .OrderByDescending(m => m.ReleaseDate)
                    .Select(m => new
                    {
                        Dto = new MovieListDto
                        {
                            Id = m.Id,
                            TmdbId = m.TmdbId,
                            OriginalLanguageId = m.OriginalLanguageId,
                            Title = m.Title,
                            OriginalTitle = m.OriginalTitle,
                            MovieDescription = m.MovieDescription,

                            PosterUrl = string.IsNullOrEmpty(m.PosterUrl)
                                ? ""
                                : (m.PosterUrl.StartsWith("http") ? m.PosterUrl : ImageBaseUrl + m.PosterUrl),

                            ReleaseDate = m.ReleaseDate ?? DateOnly.FromDateTime(DateTime.Now),
                            DurationMinutes = m.DurationMinutes,
                            VoteAverage = m.VoteAverage ?? 0m,
                            AgeRating = m.AgeRating,
                            IsAdultOnly = m.IsAdultOnly,
                            UpcomingScreeningCount = m.Screenings.Count(s => s.StartTime > now && s.IsPublished),
                            UnpublishedScreeningCount = m.Screenings.Count(s => s.StartTime > now && !s.IsPublished),
                            IsActive = m.IsActive ?? false,
                            CreatedAt = m.CreatedAt,
                            UpdatedAt = m.UpdatedAt,
                            GenreNames = m.Genres.Select(g => g.Type).ToList()
                        },
                        ShowStatus = m.ShowStatus,
                        RawPoster = m.PosterUrl,
                        RawBackdrop = m.BackdropUrl,
                        RawReleaseDate = m.ReleaseDate,
                        RawVoteAverage = m.VoteAverage,
                        m.StudioId,
                        m.ImdbId,
                        m.Popularity,
                        VoteCount = m.VoteCount,
                        DirectorCount = m.Credits.Count(c => c.Occupation.Title == "Rendező"),
                        ActorCount = m.Credits.Count(c => c.Occupation.Title == "Színész")
                    })
                    .ToListAsync();

                var movies = rows.Select(r =>
                {
                    r.Dto.ShowStatus = r.ShowStatus;

                    var required = MovieCompleteness.MissingRequired(
                        r.Dto.Title, r.Dto.DurationMinutes, r.Dto.AgeRating, r.RawPoster, r.Dto.MovieDescription);

                    var missing = new List<string>(required);
                    if (string.IsNullOrWhiteSpace(r.RawBackdrop) || r.RawBackdrop == BackdropBaseUrl) missing.Add("Háttérkép");
                    if (string.IsNullOrWhiteSpace(r.Dto.OriginalTitle)) missing.Add("Eredeti cím");
                    if (r.RawReleaseDate == null) missing.Add("Megjelenés dátuma");
                    if ((r.VoteCount ?? 0) <= 0 || (r.RawVoteAverage ?? 0) <= 0) missing.Add("Értékelés");
                    if ((r.Popularity ?? 0) <= 0) missing.Add("Népszerűség");
                    if (r.Dto.GenreNames.Count == 0) missing.Add("Műfaj");
                    if (r.DirectorCount == 0) missing.Add("Rendező");
                    if (r.ActorCount == 0) missing.Add("Szereplők");
                    if (r.StudioId == null) missing.Add("Stúdió");
                    if (r.Dto.OriginalLanguageId == null) missing.Add("Nyelv");
                    if (string.IsNullOrWhiteSpace(r.ImdbId)) missing.Add("IMDb azonosító");

                    r.Dto.MissingFields = isAdmin ? missing : new List<string>();
                    r.Dto.MissingRequiredFields = isAdmin ? required : new List<string>();
                    if (!isAdmin) r.Dto.UnpublishedScreeningCount = 0;
                    return r.Dto;
                })
                .Where(d => isAdmin || (d.IsActive && d.ShowStatus != MovieShowStatus.Draft))
                .ToList();

                return Ok(movies);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Hiba a lekérdezés során: {ex.Message}");
            }
        }

        // GET: api/Movie/5
        [HttpGet("{id}")]
        public async Task<IActionResult> GetMovie(int id)
        {
            var movie = await _context.Movies
                .AsNoTracking()
                .Include(m => m.Genres)
                .Include(m => m.Studio)
                .Include(m => m.OriginalLanguage)
                .Include(m => m.Credits).ThenInclude(c => c.Personal)
                .Include(m => m.Credits).ThenInclude(c => c.Occupation)
                .FirstOrDefaultAsync(m => m.Id == id);

            if (movie == null)
                return NotFound("A film nem található.");

            var showStatus = movie.ShowStatus;

            if (!User.IsInRole("Admin") && (movie.IsActive != true || showStatus == MovieShowStatus.Draft))
                return NotFound("A film nem található.");
            var now = DateTime.Now;
            var scheduledScreeningCount = User.IsInRole("Admin")
                ? await _context.Screenings.CountAsync(s => s.MovieId == id && s.StartTime > now)
                : 0;

            FixUrls(movie);

            return Ok(new
            {
                movie.Id,
                movie.TmdbId,
                movie.ImdbId,
                movie.Title,
                movie.OriginalTitle,
                movie.MovieDescription,
                movie.ReleaseDate,
                movie.DurationMinutes,
                movie.AgeRating,
                movie.IsAdultOnly,
                movie.PosterUrl,
                movie.BackdropUrl,
                movie.VoteAverage,
                movie.VoteCount,
                movie.Popularity,
                movie.CreatedAt,
                movie.UpdatedAt,
                movie.IsActive,
                movie.OriginalLanguageId,
                movie.Studio,
                movie.OriginalLanguage,
                movie.Genres,
                movie.Credits,
                ScheduledScreeningCount = scheduledScreeningCount,
                ShowStatus = showStatus
            });
        }

        [Authorize(Roles = "Admin")]
        [HttpPatch("{id}/status")]
        public async Task<IActionResult> SetMovieStatus(int id, [FromBody] MovieStatusRequest request)
        {
            if (!MovieShowStatus.IsValid(request.ShowStatus))
                return BadRequest("Érvénytelen állapot.");

            var movie = await _context.Movies.FindAsync(id);
            if (movie == null) return NotFound("A film nem található.");

            var now = DateTime.Now;
            var wasPublished = movie.IsActive == true && movie.ShowStatus == MovieShowStatus.NowShowing;
            var willBePublished = request.IsActive && request.ShowStatus == MovieShowStatus.NowShowing;

            if (wasPublished && !willBePublished
                && await ScreeningPublishing.HasUpcomingPaidBookingsAsync(_context, id, now))
                return Conflict("A filmre már érkezett foglalás, a publikálás nem vonható vissza.");

            if (!wasPublished && willBePublished)
            {
                var missingRequired = MovieCompleteness.MissingRequired(movie);
                if (missingRequired.Count > 0)
                    return BadRequest($"Hiányos adatú film nem tehető Műsoron állapotba. Hiányzik: {string.Join(", ", missingRequired)}.");
            }

            if (!wasPublished && willBePublished
                && await ScreeningPublishing.CountUpcomingDraftsAsync(_context, id, now) == 0)
                return BadRequest("A film nem tehető Műsoron állapotba, mert nincs kiírt jövőbeli vetítése.");

            await using var tx = await _context.Database.BeginTransactionAsync();

            if (wasPublished && !willBePublished)
                await ScreeningPublishing.UnpublishUpcomingAsync(_context, id, now);
            else if (!wasPublished && willBePublished)
                await ScreeningPublishing.PublishUpcomingDraftsAsync(_context, id, now);

            movie.IsActive = request.IsActive;
            movie.ShowStatus = request.IsActive ? request.ShowStatus : MovieShowStatus.Draft;
            movie.UpdatedAt = now;
            await _context.SaveChangesAsync();
            await tx.CommitAsync();

            return Ok(new { message = "Film állapota sikeresen frissítve!" });
        }

        [Authorize(Roles = "Admin")]
        [HttpPatch("{id}")]
        public async Task<IActionResult> UpdateMovie(int id, [FromBody] MovieUpdateRequest request)
        {
            if (request == null) return BadRequest("Érvénytelen adatok.");

            var title = request.Title?.Trim();
            var description = request.MovieDescription?.Trim();

            if (string.IsNullOrEmpty(title))
                return BadRequest("A cím megadása kötelező.");
            if (title.Length > MaxTitleLength)
                return BadRequest($"A cím legfeljebb {MaxTitleLength} karakter lehet.");
            if (string.IsNullOrEmpty(description))
                return BadRequest("A leírás megadása kötelező.");
            if (request.DurationMinutes is not > 0)
                return BadRequest("A film hosszának pozitív egész számnak kell lennie.");
            if (request.AgeRating == null || !AgeRestriction.IsValidManualRating(request.AgeRating.Value, request.IsAdultOnly))
                return BadRequest("Érvénytelen korhatár. Választható: KN, 6, 12, 16, 18 vagy X.");

            var movie = await _context.Movies.FindAsync(id);
            if (movie == null) return NotFound("A film nem található.");

            var now = DateTime.Now;
            var upcoming = await _context.Screenings.CountAsync(s => s.MovieId == id && s.StartTime > now);
            if (upcoming > 0)
                return Conflict($"A filmnek {upcoming} jövőbeli vetítése van (publikált vagy terv), ezért nem szerkeszthető. Előbb vond vissza és töröld a vetítéseket.");

            movie.Title = title;
            movie.MovieDescription = description;
            movie.DurationMinutes = request.DurationMinutes.Value;
            movie.AgeRating = request.AgeRating.Value;
            movie.IsAdultOnly = request.IsAdultOnly;
            movie.UpdatedAt = now;
            await _context.SaveChangesAsync();

            return Ok(new { message = "A film adatai sikeresen frissítve!" });
        }

        // GET: api/Movie/5/sync-preview
        [Authorize(Roles = "Admin")]
        [HttpGet("{id}/sync-preview")]
        public async Task<IActionResult> SyncPreview(int id)
        {
            var preview = await _tmdbService.GetSyncPreviewAsync(id);
            if (preview == null) return NotFound("A film nem található.");
            if (!preview.Success) return StatusCode(502, preview.Error);

            return Ok(preview);
        }

        // POST: api/Movie/5/sync-apply
        [Authorize(Roles = "Admin")]
        [HttpPost("{id}/sync-apply")]
        public async Task<IActionResult> SyncApply(int id, [FromBody] SyncApplyRequest request)
        {
            var result = await _tmdbService.ApplySyncAsync(id, request?.Keys ?? new List<string>());
            if (result == null) return NotFound("A film nem található.");
            if (!result.Success) return StatusCode(502, result.Error);

            return Ok(result);
        }

        [Authorize(Roles = "Admin")]
        [HttpGet("tmdb/details/{id}")]
        public async Task<IActionResult> GetTmdbDetails(int id)
        {
            try
            {
                var details = await _tmdbService.GetMovieDetailsAsync(id);
                if (details == null) return NotFound();
                return Ok(details);
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }

        private void FixUrls(Movie movie)
        {
            if (!string.IsNullOrEmpty(movie.PosterUrl) && !movie.PosterUrl.StartsWith("http"))
                movie.PosterUrl = ImageBaseUrl + movie.PosterUrl;

            if (!string.IsNullOrEmpty(movie.BackdropUrl) && !movie.BackdropUrl.StartsWith("http"))
                movie.BackdropUrl = ImageBaseUrl + movie.BackdropUrl;
        }
    }
}