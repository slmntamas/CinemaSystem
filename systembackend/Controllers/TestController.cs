using systembackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

[Route("api/[controller]")]
[ApiController]
public class TestController : ControllerBase
{
    private readonly CinemaDbContext _context;

    public virtual CinemaDbContext Context => _context;

    public TestController(CinemaDbContext context)
    {
        _context = context;
    }

    [HttpGet("check-db")]
    public async Task<IActionResult> CheckDb()
    {
        var movieCount = await _context.Movies.CountAsync();
        return Ok(new { Message = "Sikerült csatlakozni!", Count = movieCount });
    }
}