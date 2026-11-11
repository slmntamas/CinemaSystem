namespace systembackend.DTOs
{
    public class RatingSaveRequest
    {
        public int Score { get; set; }
        public string? ReviewText { get; set; }
    }
}