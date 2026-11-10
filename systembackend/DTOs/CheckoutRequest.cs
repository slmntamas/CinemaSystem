namespace systembackend.DTOs
{
    public class CheckoutRequest
    {
        public List<CheckoutSeat> Seats { get; set; } = new();
        public decimal? ExpectedTotal { get; set; }
    }

    public class CheckoutSeat
    {
        public int SeatId { get; set; }
        public int TicketTypeId { get; set; }
    }
}