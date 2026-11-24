using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Controllers;
using systembackend.Models;
using systembackend.Services;
using systembackend.Tests.Helpers;

namespace systembackend.Tests.Controllers
{
    public class AuthControllerTests
    {
        private const string Email = "teszt@elek.hu";
        private const string Password = "jelszo123";

        private static AuthController CreateController(CinemaDbContext context)
            => new AuthController(context, TestSetup.CreateTokenService());

        private static RegisterRequest ValidRegister() => new RegisterRequest
        {
            UserName = "tesztelek",
            Email = Email,
            Password = Password,
            FirstName = "Elek",
            LastName = "Teszt",
            BirthDate = new DateOnly(2000, 1, 1)
        };

        private static async Task<IActionResult> RegisterWith(Action<RegisterRequest> change)
        {
            using var context = TestSetup.CreateContext();
            var request = ValidRegister();
            change(request);
            return await CreateController(context).Register(request);
        }

        private static async Task<User> AddUserAsync(CinemaDbContext context, string status)
        {
            var user = new User
            {
                UserName = "tesztelek",
                Email = Email,
                Status = status,
                Role = new Role { Type = RoleNames.Customer },
                PasswordHash = ""
            };
            user.PasswordHash = new PasswordHasher<User>().HashPassword(user, Password);

            context.Users.Add(user);
            await context.SaveChangesAsync();
            return user;
        }

        [Fact]
        public async Task Register_ValidData_ReturnsOkAndSavesHashedUser()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).Register(ValidRegister());

            Assert.IsType<OkObjectResult>(result);
            var user = await context.Users.Include(u => u.Role).SingleAsync();
            Assert.Equal("tesztelek", user.UserName);
            Assert.Equal(RoleNames.Customer, user.Role!.Type);
            Assert.NotEqual(Password, user.PasswordHash);
        }

        [Fact]
        public async Task Register_EmptyUserName_ReturnsBadRequest()
        {
            var result = await RegisterWith(r => r.UserName = "   ");
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task Register_TooLongUserName_ReturnsBadRequest()
        {
            var result = await RegisterWith(r => r.UserName = new string('a', 51));
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task Register_InvalidEmail_ReturnsBadRequest()
        {
            var result = await RegisterWith(r => r.Email = "nemjoemail");
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task Register_ShortPassword_ReturnsBadRequest()
        {
            var result = await RegisterWith(r => r.Password = "12345");
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task Register_MissingFirstName_ReturnsBadRequest()
        {
            var result = await RegisterWith(r => r.FirstName = "");
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task Register_MissingBirthDate_ReturnsBadRequest()
        {
            var result = await RegisterWith(r => r.BirthDate = null);
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task Register_FutureBirthDate_ReturnsBadRequest()
        {
            var result = await RegisterWith(r => r.BirthDate = DateOnly.FromDateTime(DateTime.Today.AddDays(1)));
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task Register_ExistingEmail_ReturnsConflict()
        {
            using var context = TestSetup.CreateContext();
            await AddUserAsync(context, UserStatus.Active);
            var request = ValidRegister();
            request.UserName = "masvalaki";

            var result = await CreateController(context).Register(request);

            Assert.IsType<ConflictObjectResult>(result);
        }

        [Fact]
        public async Task Login_CorrectPassword_ReturnsOkAndSetsLastLogin()
        {
            using var context = TestSetup.CreateContext();
            var user = await AddUserAsync(context, UserStatus.Active);

            var result = await CreateController(context).Login(new LoginRequest { Email = Email, Password = Password });

            Assert.IsType<OkObjectResult>(result);
            Assert.NotNull(user.LastLogin);
        }

        [Fact]
        public async Task Login_WrongPassword_ReturnsUnauthorized()
        {
            using var context = TestSetup.CreateContext();
            await AddUserAsync(context, UserStatus.Active);

            var result = await CreateController(context).Login(new LoginRequest { Email = Email, Password = "rosszjelszo" });

            Assert.IsType<UnauthorizedObjectResult>(result);
        }

        [Fact]
        public async Task Login_UnknownEmail_ReturnsUnauthorized()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).Login(new LoginRequest { Email = "nincs@ilyen.hu", Password = Password });

            Assert.IsType<UnauthorizedObjectResult>(result);
        }

        [Fact]
        public async Task Login_DeletedUser_ReturnsUnauthorized()
        {
            using var context = TestSetup.CreateContext();
            await AddUserAsync(context, UserStatus.Deleted);

            var result = await CreateController(context).Login(new LoginRequest { Email = Email, Password = Password });

            Assert.IsType<UnauthorizedObjectResult>(result);
        }

        [Fact]
        public async Task Login_SuspendedUser_ReturnsForbidden()
        {
            using var context = TestSetup.CreateContext();
            await AddUserAsync(context, UserStatus.Suspended);

            var result = await CreateController(context).Login(new LoginRequest { Email = Email, Password = Password });

            var objectResult = Assert.IsType<ObjectResult>(result);
            Assert.Equal(403, objectResult.StatusCode);
        }

        [Fact]
        public async Task Login_EmptyEmail_ReturnsBadRequest()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).Login(new LoginRequest { Email = "", Password = Password });

            Assert.IsType<BadRequestObjectResult>(result);
        }
    }
}