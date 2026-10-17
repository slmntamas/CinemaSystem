namespace systembackend.Models
{
    public class ScreeningCreateDto
    {
        public int MovieId { get; set; }
        public int RoomId { get; set; }
        public DateTime StartTime { get; set; }
        public decimal BasePrice { get; set; }
        public decimal PriceMultiplier { get; set; }
        public int AudioLanguageId { get; set; }
        public int? SubtitleLanguageId { get; set; }
    }
}