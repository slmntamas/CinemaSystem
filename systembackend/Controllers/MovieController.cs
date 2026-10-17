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
                            UpcomingScreeningCount = m.Screenings.Count(s => s.StartTime > now),
                            IsActive = m.IsActive ?? false,
                            CreatedAt = m.CreatedAt,
                            UpdatedAt = m.UpdatedAt,
                            GenreNames = m.Genres.Select(g => g.Type).ToList()
                        },
                        RawPoster = m.PosterUrl,
                        VoteCount = m.VoteCount,
                        DirectorCount = m.Credits.Count(c => c.Occupation.Title == "Rendező"),
                        ActorCount = m.Credits.Count(c => c.Occupation.Title == "Színész")
                    })
                    .ToListAsync();

                var movies = rows.Select(r =>
                {
                    var missing = new List<string>();

                    if (string.IsNullOrWhiteSpace(r.RawPoster) || r.RawPoster == ImageBaseUrl) missing.Add("Poszter");
                    if (string.IsNullOrWhiteSpace(r.Dto.Title)) missing.Add("Cím");
                    if (string.IsNullOrWhiteSpace(r.Dto.OriginalTitle)) missing.Add("Eredeti cím");
                    if (string.IsNullOrWhiteSpace(r.Dto.MovieDescription)) missing.Add("Leírás");
                    if (r.Dto.DurationMinutes <= 0) missing.Add("Hossz");
                    if ((r.VoteCount ?? 0) <= 0) missing.Add("Értékelés");
                    if (r.Dto.GenreNames.Count == 0) missing.Add("Műfaj");
                    if (r.DirectorCount == 0) missing.Add("Rendező");
                    if (r.ActorCount == 0) missing.Add("Szereplők");
                    if (r.Dto.OriginalLanguageId == null) missing.Add("Nyelv");

                    r.Dto.MissingFields = missing;
                    return r.Dto;
                }).ToList();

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
                .Include(m => m.Genres)
                .Include(m => m.Studio)
                .Include(m => m.OriginalLanguage)
                .Include(m => m.Credits).ThenInclude(c => c.Personal)
                .Include(m => m.Credits).ThenInclude(c => c.Occupation)
                .FirstOrDefaultAsync(m => m.Id == id);

            if (movie == null)
                return NotFound("A film nem található.");

            movie.InternalNote = null;   // ÚJ: belső megjegyzés ne menjen ki a publikus oldalra
            FixUrls(movie);
            return Ok(movie);
        }
        // PATCH: api/Movie/5/active
        [Authorize(Roles = "Admin")]
        [HttpPatch("{id}/active")]
        public async Task<IActionResult> SetMovieActive(int id, [FromBody] bool isActive)
        {
            var movie = await _context.Movies.FindAsync(id);
            if (movie == null) return NotFound("A film nem található.");

            movie.IsActive = isActive;
            movie.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Film státusza sikeresen frissítve!", isActive = movie.IsActive });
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