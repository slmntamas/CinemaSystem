using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Booking
{
    public int Id { get; set; }

    public int? UserId { get; set; }

    public int? ScreeningId { get; set; }

    public DateTime? BookingTime { get; set; }

    public decimal TotalPrice { get; set; }

    public string? BookingStatus { get; set; }

    public virtual Screening? Screening { get; set; }

    public virtual ICollection<Ticket> Tickets { get; set; } = new List<Ticket>();

    public virtual User? User { get; set; }
}
