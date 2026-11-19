using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.DTOs;

namespace systembackend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class SeatController : ControllerBase
    {
        private readonly CinemaDbContext _context;

        public SeatController(CinemaDbContext context)
        {
            _context = context;
        }

        [HttpGet("room/{roomId}")]
        public async Task<ActionResult<IEnumerable<SeatDto>>> GetSeatsByRoom(int roomId)
        {
            var seats = await _context.Seats
                .Where(s => s.RoomId == roomId)
                .Select(s => new SeatDto
                {
                    Id = s.Id,
                    SeatTypeId = s.SeatTypeId,
                    RowNumber = s.RowNumber,
                    SeatNumber = s.SeatNumber,
                    PosX = s.PosX,
                    PosY = s.PosY,
                    IsAvailable = s.IsAvailable ?? true
                })
                .ToListAsync();

            return Ok(seats);
        }

        // PATCH: api/Seat/5/available
        [HttpPatch("{id}/available")]
        public async Task<IActionResult> SetSeatAvailable(int id, [FromBody] bool isAvailable)
        {
            var seat = await _context.Seats.FindAsync(id);
            if (seat == null) return NotFound();

            await using var tx = await _context.Database.BeginTransactionAsync();

            seat.IsAvailable = isAvailable;
            await _context.SaveChangesAsync();

            if (!isAvailable)
            {
                await _context.ReservedSeats
                    .Where(r => r.SeatId == id && r.IsConfirmed != true)
                    .ExecuteDeleteAsync();
            }

            await tx.CommitAsync();

            return Ok(new { message = isAvailable ? "Szék újra elérhető." : "Szék kivonva a használatból.", isAvailable });
        }

        // POST: api/Seat/deactivation-impact
        [HttpPost("deactivation-impact")]
        public async Task<IActionResult> GetDeactivationImpact([FromBody] List<int> seatIds)
        {
            var now = DateTime.Now;

            var affected = await _context.ReservedSeats
                .CountAsync(r => r.SeatId != null
                              && seatIds.Contains(r.SeatId.Value)
                              && r.Screening!.StartTime > now
                              && (r.IsConfirmed == true || r.ExpiresAt > now));

            return Ok(new { affected });
        }

        [HttpGet("types")]
        public async Task<ActionResult<IEnumerable<object>>> GetSeatTypes()
        {
            var types = await _context.SeatTypes
                .Select(st => new { st.Id, TypeName = st.TypeName, Multiplier = st.Multiplier })
                .ToListAsync();

            return Ok(types);
        }
    }
}