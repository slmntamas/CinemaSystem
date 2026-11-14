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
    public class RatingAdminController : ControllerBase
    {
        private const int DefaultPageSize = 20;
        private const int MaxPageSize = 50;

        private readonly CinemaDbContext _context;

        public RatingAdminController(CinemaDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetRatings([FromQuery] string? search, [FromQuery] string? status,
            [FromQuery] string? sort = null, [FromQuery] string? dir = null,
            [FromQuery] int page = 1, [FromQuery] int pageSize = DefaultPageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, MaxPageSize);
            var term = search?.Trim();

            var all = _context.Ratings.AsNoTracking().Where(r => r.MovieId != null);

            var statsTotal = await all.CountAsync();
            var weekAgo = DateTime.Now.AddDays(-7);
            var stats = new
            {
                Total = statsTotal,
                Hidden = await all.CountAsync(r => r.IsHidden),
                WithText = await all.CountAsync(r => r.ReviewText != null),
                Last7Days = await all.CountAsync(r => r.CreatedAt >= weekAgo),
                Average = statsTotal > 0 ? Math.Round(await all.AverageAsync(r => (double)r.Score), 1) : (double?)null
            };

            var query = all;

            if (status == "visible") query = query.Where(r => !r.IsHidden);
            else if (status == "hidden") query = query.Where(r => r.IsHidden);

            if (!string.IsNullOrEmpty(term))
                query = query.Where(r => r.Movie!.Title.Contains(term)
                                      || (r.ReviewText != null && r.ReviewText.Contains(term))
                                      || (r.User != null && r.User.Status != UserStatus.Deleted && r.User.UserName.Contains(term)));

            var total = await query.CountAsync();

            var desc = dir != "asc";
            var ordered = sort switch
            {
                "id" => desc ? query.OrderByDescending(r => r.Id) : query.OrderBy(r => r.Id),
                "score" => desc ? query.OrderByDescending(r => r.Score).ThenByDescending(r => r.Id) : query.OrderBy(r => r.Score).ThenByDescending(r => r.Id),
                _ => desc ? query.OrderByDescending(r => r.CreatedAt).ThenByDescending(r => r.Id) : query.OrderBy(r => r.CreatedAt).ThenBy(r => r.Id)
            };

            var items = await ordered
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(r => new
                {
                    r.Id,
                    r.Score,
                    r.ReviewText,
                    r.IsHidden,
                    r.ModeratedAt,
                    r.CreatedAt,
                    r.UpdatedAt,
                    r.UserId,
                    UserName = r.User != null && r.User.Status != UserStatus.Deleted ? r.User.UserName : null,
                    UserStatus = r.User != null ? r.User.Status : null,
                    MovieId = r.MovieId!.Value,
                    MovieTitle = r.Movie!.Title,
                    r.Movie.PosterUrl
                })
                .ToListAsync();

            return Ok(new { total, page, pageSize, stats, items });
        }

        [HttpPost("{id:int}/hide")]
        public async Task<IActionResult> Hide(int id)
        {
            var rating = await _context.Ratings.FirstOrDefaultAsync(r => r.Id == id);
            if (rating == null) return NotFound("Az értékelés nem található.");
            if (rating.IsHidden) return BadRequest("Ez a vélemény már rejtett.");
            if (rating.ReviewText == null) return BadRequest("Szöveg nélküli értékelést nem lehet elrejteni.");

            rating.IsHidden = true;
            rating.ModeratedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            return Ok(new { message = "A vélemény elrejtve.", rating.IsHidden, rating.ReviewText, rating.ModeratedAt });
        }

        [HttpPost("{id:int}/unhide")]
        public async Task<IActionResult> Unhide(int id)
        {
            var rating = await _context.Ratings.FirstOrDefaultAsync(r => r.Id == id);
            if (rating == null) return NotFound("Az értékelés nem található.");
            if (!rating.IsHidden) return BadRequest("Ez a vélemény nincs elrejtve.");

            rating.IsHidden = false;
            rating.ModeratedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            return Ok(new { message = "A vélemény ismét látható.", rating.IsHidden, rating.ReviewText, rating.ModeratedAt });
        }

        [HttpPost("{id:int}/clear-text")]
        public async Task<IActionResult> ClearText(int id)
        {
            var rating = await _context.Ratings.FirstOrDefaultAsync(r => r.Id == id);
            if (rating == null) return NotFound("Az értékelés nem található.");
            if (!rating.IsHidden) return BadRequest("Csak elrejtett vélemény szövege törölhető.");

            rating.ReviewText = null;
            rating.IsHidden = false;
            rating.ModeratedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            return Ok(new { message = "A szöveg törölve, a felhasználó újra szerkesztheti az értékelést.", rating.IsHidden, rating.ReviewText, rating.ModeratedAt });
        }
    }
}