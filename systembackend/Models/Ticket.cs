using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Ticket
{
    public int Id { get; set; }

    public int? BookingId { get; set; }

    public int? SeatId { get; set; }

    public int? TicketTypeId { get; set; }

    public decimal FinalPrice { get; set; }

    public string TicketTypeName { get; set; } = null!;

    public decimal DiscountMultiplier { get; set; }

    public decimal SeatPrice { get; set; }

    public virtual Booking? Booking { get; set; }

    public virtual Seat? Seat { get; set; }

    public virtual TicketType? TicketType { get; set; }
}
