namespace systembackend.DTOs
{
    public class MovieListDto
    {
        public int Id { get; set; }
        public int TmdbId { get; set; }
        public int? OriginalLanguageId { get; set; }
        public string Title { get; set; } = null!;
        public string OriginalTitle { get; set; } = null!;
        public string? MovieDescription { get; set; }
        public string? PosterUrl { get; set; }
        public DateOnly ReleaseDate { get; set; }
        public int DurationMinutes { get; set; }
        public decimal VoteAverage { get; set; }
        public int AgeRating { get; set; }
        public bool IsAdultOnly { get; set; }
        public int UpcomingScreeningCount { get; set; }
        public int UnpublishedScreeningCount { get; set; }
        public bool IsActive { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }

        public List<string> GenreNames { get; set; } = new();
        public string ShowStatus { get; set; } = "Draft";
        public List<string> MissingFields { get; set; } = new();
        public List<string> MissingRequiredFields { get; set; } = new();
    }
}