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
    public class RatingController : ControllerBase
    {
        private const int DefaultPageSize = 20;
        private const int MaxPageSize = 50;

        private readonly CinemaDbContext _context;

        public RatingController(CinemaDbContext context)
        {
            _context = context;
        }

        private int CurrentUserId => int.Parse(User.FindFirst("sub")!.Value);

        [AllowAnonymous]
        [HttpGet]
        public async Task<IActionResult> GetRatings([FromQuery] string? search, [FromQuery] int? movieId,
            [FromQuery] int page = 1, [FromQuery] int pageSize = DefaultPageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, MaxPageSize);
            var term = search?.Trim();

            var query = _context.Ratings.AsNoTracking().Where(r => r.MovieId != null);

            if (movieId != null)
                query = query.Where(r => r.MovieId == movieId);

            if (!string.IsNullOrEmpty(term))
                query = query.Where(r => r.Movie!.Title.Contains(term)
                                      || (r.User != null && r.User.Status != UserStatus.Deleted && r.User.UserName.Contains(term)));

            var total = await query.CountAsync();

            double? average = null;
            if (movieId != null && total > 0)
                average = Math.Round(await query.AverageAsync(r => (double)r.Score), 1);

            var items = await query
                .OrderByDescending(r => r.CreatedAt)
                .ThenByDescending(r => r.Id)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(r => new
                {
                    r.Id,
                    r.Score,
                    r.ReviewText,
                    r.CreatedAt,
                    r.UpdatedAt,
                    UserName = r.User != null && r.User.Status != UserStatus.Deleted ? r.User.UserName : null,
                    MovieId = r.MovieId!.Value,
                    MovieTitle = r.Movie!.Title,
                    r.Movie.PosterUrl
                })
                .ToListAsync();

            return Ok(new { total, page, pageSize, average, items });
        }

        [Authorize(Roles = RoleNames.Customer)]
        [ServiceFilter(typeof(ActiveUserFilter))]
        [HttpGet("mine")]
        public async Task<IActionResult> GetMine()
        {
            var userId = CurrentUserId;
            var now = DateTime.Now;

            var rated = await _context.Ratings
                .AsNoTracking()
                .Where(r => r.UserId == userId && r.MovieId != null)
                .OrderByDescending(r => r.UpdatedAt ?? r.CreatedAt)
                .Select(r => new
                {
                    r.Id,
                    MovieId = r.MovieId!.Value,
                    MovieTitle = r.Movie!.Title,
                    r.Movie.PosterUrl,
                    r.Score,
                    r.ReviewText,
                    r.CreatedAt,
                    r.UpdatedAt
                })
                .ToListAsync();

            var ratedIds = rated.Select(r => r.MovieId).ToList();

            var watched = await RatingRules.WatchedBookings(_context, userId, now)
                .Where(b => !ratedIds.Contains(b.Screening!.MovieId!.Value))
                .GroupBy(b => b.Screening!.MovieId!.Value)
                .Select(g => new { MovieId = g.Key, LastWatched = g.Max(b => b.Screening!.StartTime) })
                .ToListAsync();

            var watchedIds = watched.Select(w => w.MovieId).ToList();
            var movies = await _context.Movies
                .AsNoTracking()
                .Where(m => watchedIds.Contains(m.Id))
                .Select(m => new { m.Id, m.Title, m.PosterUrl })
                .ToDictionaryAsync(m => m.Id);

            var pending = watched
                .Where(w => movies.ContainsKey(w.MovieId))
                .OrderByDescending(w => w.LastWatched)
                .Select(w => new
                {
                    w.MovieId,
                    MovieTitle = movies[w.MovieId].Title,
                    movies[w.MovieId].PosterUrl,
                    w.LastWatched
                })
                .ToList();

            return Ok(new { pending, rated });
        }

        [Authorize(Roles = RoleNames.Customer)]
        [ServiceFilter(typeof(ActiveUserFilter))]
        [HttpGet("movie/{movieId:int}/mine")]
        public async Task<IActionResult> GetMineForMovie(int movieId)
        {
            var userId = CurrentUserId;

            var rating = await _context.Ratings
                .AsNoTracking()
                .Where(r => r.UserId == userId && r.MovieId == movieId)
                .Select(r => new { r.Score, r.ReviewText, r.CreatedAt, r.UpdatedAt })
                .FirstOrDefaultAsync();

            var canRate = await RatingRules.CanRateAsync(_context, userId, movieId);

            return Ok(new { canRate, rating });
        }

        [Authorize(Roles = RoleNames.Customer)]
        [ServiceFilter(typeof(ActiveUserFilter))]
        [HttpPut("movie/{movieId:int}")]
        public async Task<IActionResult> SaveRating(int movieId, [FromBody] RatingSaveRequest request)
        {
            if (request.Score < RatingRules.MinScore || request.Score > RatingRules.MaxScore)
                return BadRequest($"A pontszám {RatingRules.MinScore} és {RatingRules.MaxScore} között lehet.");

            var text = request.ReviewText?.Trim();
            if (string.IsNullOrEmpty(text)) text = null;
            if (text != null && text.Length > RatingRules.MaxReviewLength)
                return BadRequest($"A vélemény legfeljebb {RatingRules.MaxReviewLength} karakter lehet.");

            var userId = CurrentUserId;

            if (!await _context.Movies.AnyAsync(m => m.Id == movieId))
                return NotFound("A film nem található.");
            if (!await RatingRules.CanRateAsync(_context, userId, movieId))
                return StatusCode(403, "Ezt a filmet csak a megtekintése után értékelheted.");

            var now = DateTime.Now;
            var rating = await _context.Ratings.FirstOrDefaultAsync(r => r.UserId == userId && r.MovieId == movieId);

            if (rating == null)
            {
                rating = new Rating { UserId = userId, MovieId = movieId, CreatedAt = now };
                _context.Ratings.Add(rating);
            }
            else
            {
                rating.UpdatedAt = now;
            }

            rating.Score = request.Score;
            rating.ReviewText = text;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return Conflict("Ezt a filmet közben már értékelted. Frissítsd az oldalt!");
            }

            return Ok(new { rating.Id, rating.Score, rating.ReviewText, rating.CreatedAt, rating.UpdatedAt });
        }

        [Authorize(Roles = RoleNames.Customer)]
        [ServiceFilter(typeof(ActiveUserFilter))]
        [HttpDelete("movie/{movieId:int}")]
        public async Task<IActionResult> DeleteRating(int movieId)
        {
            var userId = CurrentUserId;

            var rating = await _context.Ratings.FirstOrDefaultAsync(r => r.UserId == userId && r.MovieId == movieId);
            if (rating == null) return NotFound("Nincs értékelésed ehhez a filmhez.");

            _context.Ratings.Remove(rating);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Az értékelés törölve." });
        }
    }
}