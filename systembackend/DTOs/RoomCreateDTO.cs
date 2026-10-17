namespace systembackend.DTOs
{
    public class RoomCreateDTO
    {
        public string RoomName { get; set; } = null!;
        public int TotalRows { get; set; }
        public int TotalColumns { get; set; }
        public int DefaultCleanupTime { get; set; }

        public int DefaultSeatTypeId { get; set; }
    }
}
