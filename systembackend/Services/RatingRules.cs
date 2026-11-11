using Microsoft.EntityFrameworkCore;
using systembackend.Models;

namespace systembackend.Services
{
    public static class RatingRules
    {
        public const int MinScore = 1;
        public const int MaxScore = 10;
        public const int MaxReviewLength = 1000;

        public static IQueryable<Booking> WatchedBookings(CinemaDbContext context, int userId, DateTime now) =>
            context.Bookings.Where(b => b.UserId == userId
                && b.BookingStatus == "Paid"
                && b.Screening != null
                && b.Screening.MovieId != null
                && b.Screening.StartTime.AddMinutes(b.Screening.Movie!.DurationMinutes) <= now);

        public static Task<bool> CanRateAsync(CinemaDbContext context, int userId, int movieId) =>
            WatchedBookings(context, userId, DateTime.Now).AnyAsync(b => b.Screening!.MovieId == movieId);
    }
}