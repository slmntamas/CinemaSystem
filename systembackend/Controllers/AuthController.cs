using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.Services;

namespace systembackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private const string HashPrefix = "AQAAAA";
        private readonly CinemaDbContext _context;
        private readonly PasswordHasher<User> _hasher = new();

        private readonly TokenService _tokenService;

        public AuthController(CinemaDbContext context, TokenService tokenService)
        {
            _context = context;
            _tokenService = tokenService;
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrEmpty(request.Password))
                return BadRequest(new { message = "Add meg az email címet és a jelszót!" });

            var user = await _context.Users
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.Email == request.Email.Trim());

            if (user == null || user.Status == UserStatus.Deleted || !VerifyPassword(user, request.Password))
            {
                return Unauthorized(new { message = "Hibás email vagy jelszó!" });
            }
            if (user.Status == UserStatus.Suspended)
                return StatusCode(403, new { message = "A fiókod fel van függesztve. Fordulj az ügyfélszolgálathoz." });

            user.LastLogin = DateTime.Now;
            await _context.SaveChangesAsync();

            return Ok(BuildResponse(user));
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            var userName = request.UserName?.Trim();
            var email = request.Email?.Trim();
            var firstName = request.FirstName?.Trim();
            var lastName = request.LastName?.Trim();

            if (string.IsNullOrEmpty(userName) || string.IsNullOrEmpty(email) || string.IsNullOrEmpty(request.Password))
                return BadRequest(new { message = "Minden mező kitöltése kötelező!" });
            if (userName.Length > 50)
                return BadRequest(new { message = "A felhasználónév legfeljebb 50 karakter lehet!" });
            if (!email.Contains('@') || !email.Contains('.') || email.Length > 255)
                return BadRequest(new { message = "Érvénytelen email cím!" });
            if (request.Password.Length < 6)
                return BadRequest(new { message = "A jelszó legalább 6 karakter legyen!" });
            if (string.IsNullOrEmpty(firstName) || string.IsNullOrEmpty(lastName))
                return BadRequest(new { message = "A keresztnév és a vezetéknév megadása kötelező!" });
            if (firstName.Length > 100 || lastName.Length > 100)
                return BadRequest(new { message = "A név legfeljebb 100 karakter lehet!" });
            if (request.BirthDate == null)
                return BadRequest(new { message = "A születési dátum megadása kötelező!" });
            if (request.BirthDate.Value >= DateOnly.FromDateTime(DateTime.Today) || request.BirthDate.Value.Year < 1900)
                return BadRequest(new { message = "Érvénytelen születési dátum!" });
            if (await _context.Users.AnyAsync(u => u.Email == email))
                return Conflict(new { message = "Ez az email cím már regisztrálva van!" });
            if (await _context.Users.AnyAsync(u => u.UserName == userName))
                return Conflict(new { message = "Ez a felhasználónév már foglalt!" });

            var role = await _context.Roles.FirstOrDefaultAsync(r => r.Type == "Customer");
            if (role == null)
            {
                role = new Role { Type = "Customer" };
                _context.Roles.Add(role);
                await _context.SaveChangesAsync();
            }

            var user = new User
            {
                UserName = userName,
                Email = email,
                RoleId = role.Id,
                PasswordHash = "",
                RegistrationDate = DateTime.Now,
                LastLogin = DateTime.Now,
                Status = UserStatus.Active,
                UserProfile = new UserProfile
                {
                    FirstName = firstName,
                    LastName = lastName,
                    BirthDate = request.BirthDate
                }
            };
            user.PasswordHash = _hasher.HashPassword(user, request.Password);

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            user.Role = role;
            return Ok(BuildResponse(user));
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

            if (user.PasswordHash != password) return false;
            user.PasswordHash = _hasher.HashPassword(user, password);
            return true;
        }

        private object BuildResponse(User user) => new
        {
            id = user.Id,
            email = user.Email,
            userName = user.UserName,
            role = user.Role?.Type, // "Admin" vagy "Customer"
            token = _tokenService.CreateToken(user)
        };
    }

    public class LoginRequest
    {
        public string Email { get; set; }
        public string Password { get; set; }
    }

    public class RegisterRequest
    {
        public string UserName { get; set; }
        public string Email { get; set; }
        public string Password { get; set; }
        public string FirstName { get; set; }
        public string LastName { get; set; }
        public DateOnly? BirthDate { get; set; }
    }
}