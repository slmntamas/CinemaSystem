using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using systembackend.Services;

namespace systembackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly TmdbService _tmdbService;

        public AdminController(TmdbService tmdbService)
        {
            _tmdbService = tmdbService;
        }

        [HttpPost("import/{tmdbId}")]
        public async Task<IActionResult> ImportMovie(int tmdbId)
        {
            try
            {
                var movie = await _tmdbService.ImportMovieAsync(tmdbId);
                if (movie == null) return BadRequest("Nem sikerült a filmet lekérni a TMDB-ről.");

                return Ok(new { Message = "Film sikeresen importálva!", MovieTitle = movie.Title });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Hiba történt: {ex.Message}");
            }
        }
    }
}
