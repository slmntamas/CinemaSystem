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

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateSeatType(int id, [FromBody] int newTypeId)
        {
            var seat = await _context.Seats.FindAsync(id);
            if (seat == null) return NotFound();

            seat.SeatTypeId = newTypeId;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Szék típusa frissítve!" });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteSeat(int id)
        {
            var seat = await _context.Seats.FindAsync(id);
            if (seat == null) return NotFound();

            _context.Seats.Remove(seat);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Szék eltávolítva (folyosó létrehozva)." });
        }


        // POST: api/Seat/add-to-grid
        [HttpPost("add-to-grid")]
        public async Task<IActionResult> AddSeatToGrid([FromBody] System.Text.Json.JsonElement seatData)
        {
            try
            {
                int GetInt(string name)
                {
                    if (seatData.TryGetProperty(name, out var prop)) return prop.GetInt32();
                    string camelCase = char.ToLower(name[0]) + name.Substring(1);
                    if (seatData.TryGetProperty(camelCase, out var propCamel)) return propCamel.GetInt32();
                    throw new KeyNotFoundException($"Mező nem található: {name}");
                }

                var newSeat = new Seat
                {
                    RoomId = GetInt("RoomId"),
                    SeatTypeId = GetInt("SeatTypeId"),
                    RowNumber = GetInt("RowNumber"),
                    SeatNumber = GetInt("SeatNumber"),
                    PosX = GetInt("PosX"),
                    PosY = GetInt("PosY"),
                    IsAvailable = true
                };

                _context.Seats.Add(newSeat);
                await _context.SaveChangesAsync();

                return Ok(newSeat);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = "Backend hiba: " + ex.Message });
            }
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
