using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using systembackend.Services;

namespace systembackend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class BookingAdminController : ControllerBase
    {
        private const int CancelHoursBefore = 1;

        private readonly CinemaDbContext _context;

        public BookingAdminController(CinemaDbContext context)
        {
            _context = context;
        }

        // GET: api/BookingAdmin
        [HttpGet]
        public async Task<IActionResult> GetBookings()
        {
            var rows = await _context.Bookings
                .AsNoTracking()
                .OrderByDescending(b => b.BookingTime)
                .Select(b => new
                {
                    b.Id,
                    b.BookingTime,
                    b.TotalPrice,
                    b.BookingStatus,
                    b.UserId,
                    UserName = b.User != null && b.User.Status != UserStatus.Deleted ? b.User.UserName : null,
                    Email = b.User != null && b.User.Status != UserStatus.Deleted ? b.User.Email : null,
                    FullName = b.User != null && b.User.UserProfile != null
                        ? ((b.User.UserProfile.LastName ?? "") + " " + (b.User.UserProfile.FirstName ?? "")).Trim()
                        : null,
                    MovieId = b.Screening!.MovieId,
                    MovieTitle = b.Screening.Movie!.Title,
                    StartTime = b.Screening.StartTime,
                    RoomName = b.Screening.Room!.RoomName,
                    AudioLanguage = b.Screening.AudioLanguage.Name,
                    SubtitleLanguage = b.Screening.SubtitleLanguage != null ? b.Screening.SubtitleLanguage.Name : null,
                    Tickets = b.Tickets.Select(t => new
                    {
                        t.Id,
                        PosX = t.Seat != null ? t.Seat.PosX : 0,
                        PosY = t.Seat != null ? t.Seat.PosY : 0,
                        SeatType = t.Seat != null ? t.Seat.SeatType.TypeName : null,
                        TicketType = t.TicketTypeName,
                        t.DiscountMultiplier,
                        t.SeatPrice,
                        t.FinalPrice
                    }).ToList()
                })
                .ToListAsync();

            var deadline = DateTime.Now.AddHours(CancelHoursBefore);

            return Ok(rows.Select(r => new
            {
                r.Id,
                r.BookingTime,
                r.TotalPrice,
                r.BookingStatus,
                r.UserId,
                r.UserName,
                r.Email,
                r.FullName,
                r.MovieId,
                r.MovieTitle,
                r.StartTime,
                r.RoomName,
                r.AudioLanguage,
                r.SubtitleLanguage,
                r.Tickets,
                CanCancel = r.BookingStatus == "Paid" && r.StartTime > deadline
            }));
        }
    }
}