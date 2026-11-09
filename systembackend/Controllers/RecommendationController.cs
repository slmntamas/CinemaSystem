using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using systembackend.DTOs;
using systembackend.Models;
using systembackend.Services;
using systembackend.Services.Recommendation;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Customer")]
    [ServiceFilter(typeof(ActiveUserFilter))]
    public class RecommendationController : ControllerBase
    {
        private readonly RecommendationService _service;
        private readonly ILogger<RecommendationController> _logger;

        public RecommendationController(RecommendationService service, ILogger<RecommendationController> logger)
        {
            _service = service;
            _logger = logger;
        }

        private int CurrentUserId => int.Parse(User.FindFirst("sub")!.Value);

        // GET: api/Recommendation?count=10
        [HttpGet]
        public async Task<IActionResult> GetRecommendations([FromQuery] int count = 10, CancellationToken ct = default)
        {
            try
            {
                var result = await _service.GetForUserAsync(CurrentUserId, count, ct);
                Response.Headers["X-Recommendation-Pending"] = result.Pending ? "1" : "0";
                return Ok(result.Items);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Az ajánlások lekérdezése sikertelen.");
                return Ok(new List<RecommendationDto>());
            }
        }
    }
}