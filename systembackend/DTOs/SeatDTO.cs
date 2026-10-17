namespace systembackend.DTOs
{
    public class SeatDto
    {
        public int Id { get; set; }
        public int RoomId { get; set; }        // SQL: RoomID (FK)
        public int SeatTypeId { get; set; }    // SQL: SeatTypeID (FK)
        public int RowNumber { get; set; }     // SQL: RowNumber (A jegyre kerülő sor)
        public int SeatNumber { get; set; }    // SQL: SeatNumber (A jegyre kerülő szék)
        public int PosX { get; set; }          // SQL: PosX (X koordináta a rácson)
        public int PosY { get; set; }          // SQL: PosY (Y koordináta a rácson)
        public bool IsAvailable { get; set; }  // SQL: IsAvailable (BIT -> bool)
    }
}