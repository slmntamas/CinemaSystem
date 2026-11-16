using systembackend.Models;

namespace systembackend.Services
{
    public static class MovieCompleteness
    {
        private const string EmptyPosterUrl = "https://image.tmdb.org/t/p/w500";

        public static List<string> MissingRequired(string? title, int durationMinutes, int ageRating, string? posterUrl, string? description)
        {
            var missing = new List<string>();
            if (string.IsNullOrWhiteSpace(title)) missing.Add("Cím");
            if (durationMinutes <= 0) missing.Add("Hossz");
            if (ageRating < 0) missing.Add("Korhatár");
            if (string.IsNullOrWhiteSpace(posterUrl) || posterUrl == EmptyPosterUrl) missing.Add("Poszter");
            if (string.IsNullOrWhiteSpace(description)) missing.Add("Leírás");
            return missing;
        }

        public static List<string> MissingRequired(Movie movie) =>
            MissingRequired(movie.Title, movie.DurationMinutes, movie.AgeRating, movie.PosterUrl, movie.MovieDescription);
    }
}