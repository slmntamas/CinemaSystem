using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using systembackend.Models;
using systembackend.Services;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace systembackend.Tests.Helpers
{
    public static class TestSetup
    {
        public static CinemaDbContext CreateContext()
        {
            var options = new DbContextOptionsBuilder<CinemaDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
                .Options;

            return new CinemaDbContext(options);
        }

        public static TokenService CreateTokenService()
        {
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Jwt:Key"] = "teszt-kulcs-ami-legalabb-32-karakter-hosszu-1234567890",
                    ["Jwt:Issuer"] = "teszt",
                    ["Jwt:Audience"] = "teszt",
                    ["Jwt:ExpireMinutes"] = "60"
                })
                .Build();

            return new TokenService(config);
        }
        public static void SetUser(ControllerBase controller, int userId, string role)
        {
            var identity = new ClaimsIdentity(new[]
            {
                new Claim("sub", userId.ToString()),
                new Claim("role", role)
            }, "Test", "name", "role");

            controller.ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
            };
        }
    }
}