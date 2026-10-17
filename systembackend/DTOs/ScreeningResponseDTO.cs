namespace systembackend.DTOs
{
    public class ScreeningResponseDTO
    {
        public int Id { get; set; }
        public string MovieTitle { get; set; } = null!;
        public string RoomName { get; set; } = null!;
        public DateTime StartTime { get; set; }
        public decimal BasePrice { get; set; }
        public decimal PriceMultiplier { get; set; }
    }
}
