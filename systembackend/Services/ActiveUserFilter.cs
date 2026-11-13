using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;

namespace systembackend.Services
{
    public static class RoleNames
    {
        public const string Admin = "Admin";
        public const string Customer = "Customer";
    }

    public static class UserStatus
    {
        public const string Active = "Active";
        public const string Suspended = "Suspended";
        public const string Deleted = "Deleted";
    }

    public class ActiveUserFilter : IAsyncActionFilter
    {
        private readonly CinemaDbContext _context;

        public ActiveUserFilter(CinemaDbContext context)
        {
            _context = context;
        }

        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            var sub = context.HttpContext.User.FindFirst("sub")?.Value;

            if (int.TryParse(sub, out var userId))
            {
                var status = await _context.Users
                    .Where(u => u.Id == userId)
                    .Select(u => u.Status)
                    .FirstOrDefaultAsync();

                if (status == null || status == UserStatus.Deleted)
                {
                    context.Result = new UnauthorizedResult();
                    return;
                }

                if (status == UserStatus.Suspended)
                {
                    context.Result = new ObjectResult(new
                    {
                        code = "suspended",
                        message = "A fiókod fel van függesztve. Fordulj az ügyfélszolgálathoz."
                    })
                    { StatusCode = StatusCodes.Status403Forbidden };
                    return;
                }
            }

            await next();
        }
    }
}