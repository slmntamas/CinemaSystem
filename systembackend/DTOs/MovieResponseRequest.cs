namespace systembackend.DTOs
{
    public class MovieStatusRequest
    {
        public bool IsActive { get; set; }
        public string ShowStatus { get; set; } = "";
    }
}