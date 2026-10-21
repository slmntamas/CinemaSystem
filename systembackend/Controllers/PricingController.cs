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

            var ticketTypes = await _context.TicketTypes
                .OrderByDescending(t => t.DiscountMultiplier)
                .Select(t => new { t.Id, t.Name, t.DiscountMultiplier })
                .ToListAsync();

            // Csak a publikusan látható, jövőbeli vetítések alapárai
            var basePrices = await _context.Screenings
                .Where(s => s.StartTime > now
                         && s.Movie.IsActive == true
                         && s.Movie.InternalNote != MovieShowStatus.Draft
                         && s.Room.IsActive == true)
                .Select(s => s.BasePrice)
                .Distinct()
                .OrderBy(p => p)
                .ToListAsync();

            return Ok(new { seatTypes, ticketTypes, basePrices });
        }
    }
}