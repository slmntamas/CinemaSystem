using Microsoft.EntityFrameworkCore;
using systembackend.Models;

namespace systembackend.Services
{
    public static class ScreeningPublishing
    {
        public static Task<bool> HasUpcomingPaidBookingsAsync(CinemaDbContext context, int movieId, DateTime now) =>
            context.Bookings.AnyAsync(b => b.BookingStatus == "Paid"
                                        && b.Screening!.MovieId == movieId
                                        && b.Screening.StartTime > now);

        public static Task<int> CountUpcomingDraftsAsync(CinemaDbContext context, int movieId, DateTime now) =>
            context.Screenings.CountAsync(s => s.MovieId == movieId && !s.IsPublished && s.StartTime > now);

        public static Task<int> PublishUpcomingDraftsAsync(CinemaDbContext context, int movieId, DateTime now) =>
            context.Screenings
                .Where(s => s.MovieId == movieId && !s.IsPublished && s.StartTime > now)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsPublished, true));

        public static async Task<int> UnpublishUpcomingAsync(CinemaDbContext context, int movieId, DateTime now)
        {
            var ids = await context.Screenings
                .Where(s => s.MovieId == movieId && s.IsPublished && s.StartTime > now)
                .Select(s => s.Id)
                .ToListAsync();

            if (ids.Count == 0) return 0;

            await RemovePendingHoldsAsync(context, ids);

            return await context.Screenings
                .Where(s => ids.Contains(s.Id))
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsPublished, false));
        }

        public static Task<int> RemovePendingHoldsAsync(CinemaDbContext context, List<int> screeningIds) =>
            context.ReservedSeats
                .Where(r => r.ScreeningId != null && screeningIds.Contains(r.ScreeningId.Value) && r.IsConfirmed != true)
                .ExecuteDeleteAsync();
    }
}