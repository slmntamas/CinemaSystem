namespace systembackend.DTOs
{
    public class MovieSyncResult
    {
        public bool Success { get; set; }
        public string? Error { get; set; }
        public List<string> Filled { get; set; } = new();
        public List<string> Unavailable { get; set; } = new();
    }
}