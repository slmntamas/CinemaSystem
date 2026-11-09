using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.DTOs;
using systembackend.Models;
using systembackend.Services;
using systembackend.Services.Recommendation;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    [ServiceFilter(typeof(ActiveUserFilter))]

    public class ProfileController : ControllerBase
    {
        private const string HashPrefix = "AQAAAA";
        private const int MinPasswordLength = 6;
        private const int MaxNameLength = 100;
        private readonly RecommendationService _recommendations;
        private readonly CinemaDbContext _context;
        private readonly PasswordHasher<User> _hasher = new();

        public ProfileController(CinemaDbContext context, RecommendationService recommendations)
        {
            _context = context;
            _recommendations = recommendations;
        }

        private int CurrentUserId => int.Parse(User.FindFirst("sub")!.Value);

        // GET: api/Profile
        [HttpGet]
        public async Task<IActionResult> GetProfile()
        {
            var user = await _context.Users
                .AsNoTracking()
                .Include(u => u.UserProfile)
                .Include(u => u.Genres)
                .FirstOrDefaultAsync(u => u.Id == CurrentUserId);

            if (user == null) return NotFound("A felhasználó nem található.");

            return Ok(new
            {
                user.UserName,
                user.Email,
                FirstName = user.UserProfile?.FirstName,
                LastName = user.UserProfile?.LastName,
                BirthDate = user.UserProfile?.BirthDate,
                GenreIds = user.Genres.Select(g => g.Id).ToList()
            });
        }

        // PUT: api/Profile
        [HttpPut]
        public async Task<IActionResult> UpdateProfile([FromBody] ProfileUpdateRequest request)
        {
            var firstName = request.FirstName?.Trim();
            var lastName = request.LastName?.Trim();

            if ((firstName?.Length ?? 0) > MaxNameLength || (lastName?.Length ?? 0) > MaxNameLength)
                return BadRequest($"A név legfeljebb {MaxNameLength} karakter lehet!");

            if (request.BirthDate != null)
            {
                if (request.BirthDate.Value >= DateOnly.FromDateTime(DateTime.Today))
                    return BadRequest("A születési dátum nem lehet jövőbeli!");
                if (request.BirthDate.Value.Year < 1900)
                    return BadRequest("Érvénytelen születési dátum!");
            }

            var user = await _context.Users
                .Include(u => u.UserProfile)
                .FirstOrDefaultAsync(u => u.Id == CurrentUserId);
            if (user == null) return NotFound("A felhasználó nem található.");

            if (user.UserProfile == null)
            {
                user.UserProfile = new UserProfile { UserId = user.Id };
                _context.UserProfiles.Add(user.UserProfile);
            }

            user.UserProfile.FirstName = string.IsNullOrEmpty(firstName) ? null : firstName;
            user.UserProfile.LastName = string.IsNullOrEmpty(lastName) ? null : lastName;
            user.UserProfile.BirthDate = request.BirthDate;

            await _context.SaveChangesAsync();
            _recommendations.Invalidate(CurrentUserId);
            return Ok(new { message = "A személyes adatok elmentve." });
        }

        // GET: api/Profile/genres
        [HttpGet("genres")]
        public async Task<IActionResult> GetGenres()
        {
            var genres = await _context.Genres
                .OrderBy(g => g.Type)
                .Select(g => new { g.Id, Name = g.Type })
                .ToListAsync();

            return Ok(genres);
        }

        // PUT: api/Profile/genres
        [HttpPut("genres")]
        public async Task<IActionResult> UpdateGenres([FromBody] GenreIdsRequest request)
        {
            var ids = (request?.GenreIds ?? new List<int>()).Distinct().ToList();

            var genres = await _context.Genres.Where(g => ids.Contains(g.Id)).ToListAsync();
            if (genres.Count != ids.Count) return BadRequest("Érvénytelen műfaj.");

            var user = await _context.Users
                .Include(u => u.Genres)
                .FirstOrDefaultAsync(u => u.Id == CurrentUserId);
            if (user == null) return NotFound("A felhasználó nem található.");

            user.Genres.Clear();
            foreach (var genre in genres) user.Genres.Add(genre);

            await _context.SaveChangesAsync();
            _recommendations.Invalidate(CurrentUserId);
            return Ok(new { message = "A kedvelt műfajok elmentve." });
        }

        // POST: api/Profile/change-password
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
        {
            if (string.IsNullOrEmpty(request.CurrentPassword) || string.IsNullOrEmpty(request.NewPassword))
                return BadRequest("Minden mező kitöltése kötelező!");
            if (request.NewPassword.Length < MinPasswordLength)
                return BadRequest($"Az új jelszó legalább {MinPasswordLength} karakter legyen!");

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == CurrentUserId);
            if (user == null) return NotFound("A felhasználó nem található.");

            if (!VerifyPassword(user, request.CurrentPassword))
                return BadRequest("A jelenlegi jelszó hibás!");
            if (request.CurrentPassword == request.NewPassword)
                return BadRequest("Az új jelszó nem egyezhet a jelenlegivel!");

            user.PasswordHash = _hasher.HashPassword(user, request.NewPassword);
            await _context.SaveChangesAsync();

            return Ok(new { message = "A jelszó módosítva." });
        }

        private bool VerifyPassword(User user, string password)
        {
            if (user.PasswordHash.StartsWith(HashPrefix))
            {
                try
                {
                    return _hasher.VerifyHashedPassword(user, user.PasswordHash, password) != PasswordVerificationResult.Failed;
                }
                catch (FormatException)
                {
                    return false;
                }
            }

            return user.PasswordHash == password;
        }
    }
}