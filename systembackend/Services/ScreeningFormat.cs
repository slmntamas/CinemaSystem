using Microsoft.EntityFrameworkCore;
using systembackend.Models;

namespace systembackend.Services
{
    public static class ScreeningFormat
    {
        private const int VipSeatTypeId = 4;
        public static async Task<Func<decimal, string?>> LoadAsync(CinemaDbContext context)
        {
            var types = await context.SeatTypes.ToListAsync();
            var standard = types.Select(t => t.Multiplier).DefaultIfEmpty(1m).Min();

            var formats = types
                .Where(t => t.Id != VipSeatTypeId && t.Multiplier != standard)
                .ToList();

            return multiplier => formats.FirstOrDefault(t => t.Multiplier == multiplier)?.TypeName;
        }
    }
}