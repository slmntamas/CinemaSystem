namespace systembackend.DTOs
{
    public class SeatPositionDto
    {
        public int PosX { get; set; }
        public int PosY { get; set; }
    }

    public class RoomCreateDTO
    {
        public string RoomName { get; set; } = null!;
        public int TotalRows { get; set; }
        public int TotalColumns { get; set; }
        public int DefaultCleanupTime { get; set; }

        public int DefaultSeatTypeId { get; set; }

        public List<SeatPositionDto> RemovedSeats { get; set; } = new();
    }
}