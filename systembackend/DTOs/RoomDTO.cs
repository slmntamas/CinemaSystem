namespace systembackend.DTOs
{
    public class RoomDto
    {
        public int Id { get; set; }
        public string RoomName { get; set; } = null!;
        public int TotalRows { get; set; }
        public int TotalColumns { get; set; }
        public int DefaultCleanupTime { get; set; }
        public bool IsActive { get; set; }
        public int SeatCount { get; set; }
        public bool IsDeletable { get; set; }
        public int InactiveSeatCount { get; set; }
        public int UpcomingScreenings { get; set; }
        public bool InUse { get; set; }
        public bool IsVip { get; set; }
        public bool Cleaning { get; set; }
    }
}