using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class ReservedSeat
{
    public int Id { get; set; }

    public int? ScreeningId { get; set; }

    public int? SeatId { get; set; }

    public int? UserId { get; set; }

    public string SessionId { get; set; } = null!;

    public DateTime ExpiresAt { get; set; }

    public bool? IsConfirmed { get; set; }

    public virtual Screening? Screening { get; set; }

    public virtual Seat? Seat { get; set; }

    public virtual User? User { get; set; }
}
