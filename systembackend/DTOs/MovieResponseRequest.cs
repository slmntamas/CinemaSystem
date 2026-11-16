namespace systembackend.DTOs
{
    public class MovieStatusRequest
    {
        public bool IsActive { get; set; }
        public string ShowStatus { get; set; } = "";
    }
    public class MovieUpdateRequest
    {
        public string? Title { get; set; }
        public string? MovieDescription { get; set; }
        public int? DurationMinutes { get; set; }
        public int? AgeRating { get; set; }
        public bool IsAdultOnly { get; set; }
    }
}