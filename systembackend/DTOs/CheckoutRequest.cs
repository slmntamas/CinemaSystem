namespace systembackend.DTOs
{
    public class CheckoutRequest
    {
        public List<CheckoutSeat> Seats { get; set; } = new();
    }

    public class CheckoutSeat
    {
        public int SeatId { get; set; }
        public int TicketTypeId { get; set; }
    }
}