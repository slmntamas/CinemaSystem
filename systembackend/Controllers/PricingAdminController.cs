using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.DTOs;
using systembackend.Models;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class PricingAdminController : ControllerBase
    {
        private const decimal MaxBasePrice = 100000m;

        private readonly CinemaDbContext _context;
        private readonly ILogger<PricingAdminController> _logger;

        public PricingAdminController(CinemaDbContext context, ILogger<PricingAdminController> logger)
        {
            _context = context;
            _logger = logger;
        }

        private string AdminId => User.FindFirst("sub")?.Value ?? "?";

        // GET: api/PricingAdmin
        [HttpGet]
        public async Task<IActionResult> GetPricing()
        {
            var settings = await _context.PricingSettings.AsNoTracking().FirstOrDefaultAsync();
            if (settings == null) return NotFound("Az alapár beállítás nem található.");

            var ticketTypes = await _context.TicketTypes
                .AsNoTracking()
                .OrderByDescending(t => t.DiscountMultiplier)
                .Select(t => new { t.Id, t.Name, t.DiscountMultiplier })
                .ToListAsync();

            var seatTypes = await _context.SeatTypes
                .AsNoTracking()
                .OrderBy(t => t.Multiplier)
                .Select(t => new { t.Id, t.TypeName, t.Multiplier })
                .ToListAsync();

            var screeningTypes = await _context.ScreeningTypes
                .AsNoTracking()
                .OrderBy(t => t.Multiplier)
                .Select(t => new { t.Id, t.TypeName, t.Multiplier })
                .ToListAsync();

            return Ok(new { settings.DefaultBasePrice, settings.UpdatedAt, ticketTypes, seatTypes, screeningTypes });
        }

        // PUT: api/PricingAdmin/default-base-price
        [HttpPut("default-base-price")]
        public async Task<IActionResult> UpdateDefaultBasePrice([FromBody] UpdateBasePriceRequest request)
        {
            if (request == null) return BadRequest("Érvénytelen adatok.");
            if (request.DefaultBasePrice < 0 || request.DefaultBasePrice > MaxBasePrice)
                return BadRequest($"Az alapár 0 és {MaxBasePrice:N0} Ft között lehet.");

            var settings = await _context.PricingSettings.FirstOrDefaultAsync();
            if (settings == null) return NotFound("Az alapár beállítás nem található.");

            var oldPrice = settings.DefaultBasePrice;
            settings.DefaultBasePrice = decimal.Round(request.DefaultBasePrice, 0, MidpointRounding.AwayFromZero);
            settings.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Alapár alapértéke módosítva: {Old} -> {New} Ft (admin: {AdminId})",
                oldPrice, settings.DefaultBasePrice, AdminId);

            return Ok(new { settings.DefaultBasePrice, settings.UpdatedAt });
        }

        // PUT: api/PricingAdmin/ticket-types
        [HttpPut("ticket-types")]
        public async Task<IActionResult> UpdateDiscounts([FromBody] UpdateDiscountsRequest request)
        {
            var items = request?.Items ?? new List<DiscountChange>();

            if (items.Count == 0) return BadRequest("Nincs módosítandó kedvezmény.");
            if (items.Select(i => i.Id).Distinct().Count() != items.Count)
                return BadRequest("Egy jegytípus csak egyszer szerepelhet.");
            if (items.Any(i => i.DiscountPercent < 0 || i.DiscountPercent > 100 || i.DiscountPercent != decimal.Truncate(i.DiscountPercent)))
                return BadRequest("A kedvezmény 0 és 100 közötti egész szám lehet.");

            var ids = items.Select(i => i.Id).ToList();
            var types = await _context.TicketTypes.Where(t => ids.Contains(t.Id)).ToListAsync();
            if (types.Count != ids.Count) return NotFound("Valamelyik jegytípus nem található.");

            var changes = new List<(string Name, decimal Old, decimal New)>();
            foreach (var item in items)
            {
                var type = types.First(t => t.Id == item.Id);
                var oldPercent = decimal.Round((1 - type.DiscountMultiplier) * 100, 0);
                type.DiscountMultiplier = (100 - item.DiscountPercent) / 100m;
                changes.Add((type.Name, oldPercent, item.DiscountPercent));
            }

            await _context.SaveChangesAsync();

            foreach (var c in changes)
                _logger.LogInformation("Kedvezmény módosítva: {Name} {Old}% -> {New}% (admin: {AdminId})",
                    c.Name, c.Old, c.New, AdminId);

            return Ok(types.Select(t => new { t.Id, t.Name, t.DiscountMultiplier }));
        }
    }
}