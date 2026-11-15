using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.Services;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [AllowAnonymous]
    public class PricingController : ControllerBase
    {
        private readonly CinemaDbContext _context;

        public PricingController(CinemaDbContext context)
        {
            _context = context;
        }

        // GET: api/Pricing (publikus)
        [HttpGet]
        public async Task<IActionResult> GetPricing()
        {
            var now = DateTime.Now;

            var seatTypes = await _context.SeatTypes
                .OrderBy(t => t.Multiplier)
                .Select(t => new { t.Id, t.TypeName, t.Multiplier })
                .ToListAsync();

            var screeningTypes = await _context.ScreeningTypes
                .OrderBy(t => t.Multiplier)
                .Select(t => new { t.Id, t.TypeName, t.Multiplier })
                .ToListAsync();

            var ticketTypes = await _context.TicketTypes
                .OrderByDescending(t => t.DiscountMultiplier)
                .Select(t => new { t.Id, t.Name, t.DiscountMultiplier })
                .ToListAsync();

            var basePrices = await _context.Screenings
                .Where(s => s.StartTime > now
                        && s.IsPublished
                        && s.Movie.IsActive == true
                        && s.Movie.ShowStatus == MovieShowStatus.NowShowing)
                .Select(s => s.BasePrice)
                .Distinct()
                .OrderBy(p => p)
                .ToListAsync();

            return Ok(new { seatTypes, screeningTypes, ticketTypes, basePrices });
        }
    }
}