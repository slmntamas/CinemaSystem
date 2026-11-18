using Microsoft.EntityFrameworkCore;
using systembackend.Models;

namespace systembackend.Services
{
    public static class BookingCancellation
    {
        public const int CancelHoursBefore = 1;

        public static bool IsCancellable(DateTime startTime, DateTime now) =>
            startTime > now.AddHours(CancelHoursBefore);
        public static bool IsCancellableByAdmin(DateTime startTime, DateTime now) =>
            startTime > now;
        public static async Task CancelAsync(CinemaDbContext context, Booking booking)
        {
            var seatIds = booking.Tickets.Select(t => t.SeatId ?? 0).ToList();

            var reserved = await context.ReservedSeats
                .Where(r => r.ScreeningId == booking.ScreeningId && r.UserId == booking.UserId
                         && r.IsConfirmed == true && seatIds.Contains(r.SeatId ?? 0))
                .ToListAsync();

            context.ReservedSeats.RemoveRange(reserved);
            booking.BookingStatus = "Cancelled";
        }
    }
}