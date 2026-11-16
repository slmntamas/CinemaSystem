using Microsoft.EntityFrameworkCore;
using systembackend.Models;
using System.Security.Claims;

namespace systembackend.Services
{
    public static class AgeRestriction
    {
        public static async Task<string?> CheckAsync(
            CinemaDbContext context, ClaimsPrincipal principal, int userId, int ageRating, DateTime screeningStart)
        {
            if (principal.IsInRole("Admin")) return null;
            if (ageRating < 0) return "Ennek a filmnek nincs megadva a korhatára, ezért jelenleg nem foglalható.";
            if (ageRating == 0) return null;

            var birthDate = await context.Users
                .Where(u => u.Id == userId)
                .Select(u => u.UserProfile != null ? u.UserProfile.BirthDate : null)
                .FirstOrDefaultAsync();
            if (birthDate == null)
                return "Korhatáros filmre csak megadott születési dátummal foglalhatsz.";

            var day = DateOnly.FromDateTime(screeningStart);
            var age = day.Year - birthDate.Value.Year;
            if (birthDate.Value > day.AddYears(-age)) age--;

            return age < ageRating
                ? $"Ehhez a filmhez legalább {ageRating} éves kor szükséges, ezért nem foglalhatsz rá jegyet."
                : null;
        }
        public static bool IsValidManualRating(int ageRating, bool isAdultOnly) =>
            ageRating is 0 or 6 or 12 or 16 or 18 && (!isAdultOnly || ageRating == 18);
    }
}