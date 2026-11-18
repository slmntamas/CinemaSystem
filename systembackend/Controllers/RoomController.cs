using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.DTOs;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class RoomController : ControllerBase
    {
        private const int NormalSeatTypeId = 1;
        private const int VipSeatTypeId = 4;
        private const int MaxGridSize = 30;
        private readonly CinemaDbContext _context;

        public RoomController(CinemaDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<RoomDto>>> GetRooms()
        {
            var now = DateTime.Now;

            var rooms = await _context.Rooms
                .OrderBy(r => r.RoomName)
                .Select(r => new RoomDto
                {
                    Id = r.Id,
                    RoomName = r.RoomName,
                    TotalRows = r.TotalRows,
                    TotalColumns = r.TotalColumns,
                    DefaultCleanupTime = r.DefaultCleanupTime,
                    IsActive = r.IsActive ?? false,
                    SeatCount = _context.Seats.Count(s => s.RoomId == r.Id && s.IsAvailable != false),
                    InactiveSeatCount = _context.Seats.Count(s => s.RoomId == r.Id && s.IsAvailable == false),
                    UpcomingScreenings = _context.Screenings.Count(s => s.RoomId == r.Id && s.StartTime > now),
                    IsDeletable = !_context.Screenings.Any(s => s.RoomId == r.Id),
                    IsVip = _context.Seats.Any(s => s.RoomId == r.Id)
                        && !_context.Seats.Any(s => s.RoomId == r.Id && s.SeatTypeId != VipSeatTypeId)
                })
                .ToListAsync();

            var liveFrom = now.AddDays(-1);

            var running = await _context.Screenings
                .Where(s => s.IsPublished && s.StartTime >= liveFrom && s.StartTime <= now)
                .Select(s => new { s.RoomId, s.StartTime, s.Movie.DurationMinutes, Cleanup = s.Room.DefaultCleanupTime })
                .ToListAsync();

            foreach (var room in rooms)
            {
                room.InUse = running.Any(s => s.RoomId == room.Id
                    && s.StartTime.AddMinutes(s.DurationMinutes) > now);

                room.Cleaning = !room.InUse && running.Any(s => s.RoomId == room.Id
                    && s.StartTime.AddMinutes(s.DurationMinutes) <= now
                    && s.StartTime.AddMinutes(s.DurationMinutes + s.Cleanup) > now);
            }

            return rooms;
        }


        [HttpPost]
        public async Task<ActionResult<Room>> CreateRoom([FromBody] RoomCreateDTO dto)
        {
            if (dto == null || string.IsNullOrWhiteSpace(dto.RoomName))
                return BadRequest("A terem nevét meg kell adni!");
            if (dto.TotalRows < 1 || dto.TotalRows > MaxGridSize || dto.TotalColumns < 1 || dto.TotalColumns > MaxGridSize)
                return BadRequest($"A sorok és az oszlopok száma 1 és {MaxGridSize} között lehet!");
            if (dto.DefaultCleanupTime < 0 || dto.DefaultCleanupTime > 120)
                return BadRequest("A takarítási idő 0 és 120 perc között lehet!");
            if (dto.DefaultSeatTypeId != NormalSeatTypeId && dto.DefaultSeatTypeId != VipSeatTypeId)
                return BadRequest("Érvénytelen széktípus!");

            var removed = (dto.RemovedSeats ?? new List<SeatPositionDto>())
                .Select(p => (p.PosX, p.PosY))
                .ToHashSet();

            var positions = new List<(int Col, int Row)>();
            for (int row = 1; row <= dto.TotalRows; row++)
            {
                for (int col = 1; col <= dto.TotalColumns; col++)
                {
                    if (!removed.Contains((col, row))) positions.Add((col, row));
                }
            }

            if (positions.Count == 0)
                return BadRequest("Legalább egy széknek maradnia kell a teremben!");

            try
            {
                await using var tx = await _context.Database.BeginTransactionAsync();

                var room = new Room
                {
                    RoomName = dto.RoomName.Trim(),
                    TotalRows = dto.TotalRows,
                    TotalColumns = dto.TotalColumns,
                    DefaultCleanupTime = dto.DefaultCleanupTime,
                    IsActive = true
                };

                _context.Rooms.Add(room);
                await _context.SaveChangesAsync();

                foreach (var (col, row) in positions)
                {
                    _context.Seats.Add(new Seat
                    {
                        RoomId = room.Id,
                        SeatTypeId = dto.DefaultSeatTypeId,
                        RowNumber = row,
                        SeatNumber = col,
                        PosX = col,
                        PosY = row,
                        IsAvailable = true
                    });
                }

                await _context.SaveChangesAsync();
                await tx.CommitAsync();

                return Ok(new { message = "Terem és székek sikeresen létrehozva!", roomId = room.Id });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Hiba a terem létrehozásakor: {ex.Message}");
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteRoom(int id)
        {
            var room = await _context.Rooms.FindAsync(id);
            if (room == null) return NotFound();

            bool hasScreenings = await _context.Screenings.AnyAsync(s => s.RoomId == id);
            if (hasScreenings)
            {
                return BadRequest("A terem nem törölhető, mert hivatkoznak rá!");
            }

            _context.Rooms.Remove(room);
            await _context.SaveChangesAsync();
            return Ok(new { message = "Terem és az összes hozzá tartozó szék törölve." });
        }

        // PATCH: api/Room/5/toggle-active
        [HttpPatch("{id}/active")]
        public async Task<IActionResult> SetRoomActive(int id, [FromBody] bool isActive)
        {
            var room = await _context.Rooms.FindAsync(id);
            if (room == null) return NotFound();

            room.IsActive = isActive;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Terem státusza sikeresen frissítve!", isActive = room.IsActive });
        }

        [HttpPatch("{id}/cleanup-time")]
        public async Task<IActionResult> UpdateCleanupTime(int id, [FromBody] int cleanupTime)
        {
            var room = await _context.Rooms.FindAsync(id);
            if (room == null) return NotFound();

            if (cleanupTime < 0 || cleanupTime > 120)
                return BadRequest("A takarítási idő 0 és 120 perc között lehet!");

            if (cleanupTime > room.DefaultCleanupTime)
            {
                var now = DateTime.Now;
                var from = now.AddHours(-24);

                var screenings = await _context.Screenings
                    .AsNoTracking()
                    .Where(s => s.RoomId == id && s.StartTime > from)
                    .OrderBy(s => s.StartTime)
                    .ThenBy(s => s.Id)
                    .Select(s => new
                    {
                        s.Id,
                        s.StartTime,
                        Title = s.Movie != null ? s.Movie.Title : "",
                        Duration = s.Movie != null ? s.Movie.DurationMinutes : 0
                    })
                    .ToListAsync();

                var conflicts = new List<string>();
                var maxAllowed = int.MaxValue;

                for (var i = 1; i < screenings.Count; i++)
                {
                    var prev = screenings[i - 1];
                    var next = screenings[i];
                    if (next.StartTime <= now) continue;

                    var gap = (int)Math.Floor((next.StartTime - prev.StartTime.AddMinutes(prev.Duration)).TotalMinutes);
                    maxAllowed = Math.Min(maxAllowed, gap);

                    if (gap < cleanupTime)
                        conflicts.Add($"• {prev.StartTime:MM. dd. HH:mm} {prev.Title} (#{prev.Id}) → {next.StartTime:HH:mm} {next.Title} (#{next.Id}): {Math.Max(gap, 0)} perc szünet");
                }

                if (conflicts.Count > 0)
                {
                    var shown = string.Join("\n", conflicts.Take(5));
                    var more = conflicts.Count > 5 ? $"\n... és még {conflicts.Count - 5} további" : "";

                    return Conflict($"A takarítási idő nem állítható {cleanupTime} percre, mert {conflicts.Count} helyen nem fér be a már kiírt vetítések közé. " +
                                    $"Jelenleg legfeljebb {Math.Max(maxAllowed, 0)} perc állítható be.\n\n{shown}{more}");
                }
            }

            room.DefaultCleanupTime = cleanupTime;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Takarítási idő sikeresen frissítve!", defaultCleanupTime = room.DefaultCleanupTime });
        }
    }
}