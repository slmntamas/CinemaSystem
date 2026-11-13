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
        private const int MaxUserNameLength = 50;
        private const int MaxEmailLength = 255;
        private const string DeletedPasswordHash = "AQAAAA!torolt";
        private readonly RecommendationService _recommendations;
        private readonly CinemaDbContext _context;
        private readonly PasswordHasher<User> _hasher = new();
        private readonly TokenService _tokenService;

        public ProfileController(CinemaDbContext context, RecommendationService recommendations, TokenService tokenService)
        {
            _context = context;
            _recommendations = recommendations;
            _tokenService = tokenService;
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

        [HttpPut("account")]
        public async Task<IActionResult> UpdateAccount([FromBody] AccountUpdateRequest request)
        {
            var userName = request?.UserName?.Trim();
            var email = request?.Email?.Trim();

            if (string.IsNullOrEmpty(userName) || string.IsNullOrEmpty(email))
                return BadRequest("A felhasználónév és az email cím megadása kötelező!");
            if (userName.Length > MaxUserNameLength)
                return BadRequest($"A felhasználónév legfeljebb {MaxUserNameLength} karakter lehet!");
            if (!email.Contains('@') || !email.Contains('.') || email.Length > MaxEmailLength)
                return BadRequest("Érvénytelen email cím!");
            if (string.IsNullOrEmpty(request!.CurrentPassword))
                return BadRequest("A módosításhoz add meg a jelenlegi jelszavadat!");

            var user = await _context.Users
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.Id == CurrentUserId);
            if (user == null) return NotFound("A felhasználó nem található.");

            if (!VerifyPassword(user, request.CurrentPassword))
                return BadRequest("A jelenlegi jelszó hibás!");

            if (user.UserName == userName && user.Email == email)
                return BadRequest("Nem módosítottál semmit.");

            if (user.Email != email && await _context.Users.AnyAsync(u => u.Id != user.Id && u.Email == email))
                return Conflict("Ez az email cím már regisztrálva van!");
            if (user.UserName != userName && await _context.Users.AnyAsync(u => u.Id != user.Id && u.UserName == userName))
                return Conflict("Ez a felhasználónév már foglalt!");

            user.UserName = userName;
            user.Email = email;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return Conflict("Az email cím vagy a felhasználónév közben foglalt lett. Próbálj másikat!");
            }

            return Ok(new
            {
                message = "A fiókadatok elmentve.",
                userName = user.UserName,
                email = user.Email,
                token = _tokenService.CreateToken(user)
            });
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

        [HttpPost("delete-account")]
        public async Task<IActionResult> DeleteAccount([FromBody] DeleteAccountRequest request)
        {
            if (string.IsNullOrEmpty(request.CurrentPassword))
                return BadRequest("A törléshez add meg a jelszavadat!");

            var userId = CurrentUserId;

            var user = await _context.Users
                .Include(u => u.Role)
                .Include(u => u.UserProfile)
                .Include(u => u.Genres)
                .FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null) return NotFound("A felhasználó nem található.");

            if (!VerifyPassword(user, request.CurrentPassword))
                return BadRequest("A jelszó hibás!");
            if (user.Role?.Type != RoleNames.Customer || user.Status != UserStatus.Active)
                return BadRequest("Ez a fiók nem törölhető.");

            var now = DateTime.Now;

            await using var tx = await _context.Database.BeginTransactionAsync();

            var cancellable = await _context.Bookings
                .Include(b => b.Screening)
                .Include(b => b.Tickets)
                .Where(b => b.UserId == userId && b.BookingStatus == "Paid" && b.Screening != null)
                .ToListAsync();
            cancellable = cancellable
                .Where(b => BookingCancellation.IsCancellable(b.Screening!.StartTime, now))
                .ToList();

            foreach (var booking in cancellable)
                await BookingCancellation.CancelAsync(_context, booking);

            await _context.ReservedSeats
                .Where(r => r.UserId == userId && r.IsConfirmed != true)
                .ExecuteDeleteAsync();

            if (user.UserProfile != null)
                _context.UserProfiles.Remove(user.UserProfile);
            user.Genres.Clear();

            var anonymousId = Guid.NewGuid().ToString("N");
            user.UserName = $"torolt_{anonymousId}";
            user.Email = $"torolt-{anonymousId}@torolt.invalid";
            user.PasswordHash = DeletedPasswordHash;
            user.Status = UserStatus.Deleted;
            user.DeletedAt = now;

            await _context.SaveChangesAsync();
            await tx.CommitAsync();

            return Ok(new { cancelledBookings = cancellable.Count });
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