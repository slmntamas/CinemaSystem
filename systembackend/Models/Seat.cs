using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Seat
{
    public int Id { get; set; }

    public int? RoomId { get; set; }

    public int SeatTypeId { get; set; }

    public int RowNumber { get; set; }

    public int SeatNumber { get; set; }

    public int PosX { get; set; }

    public int PosY { get; set; }

    public bool? IsAvailable { get; set; }

    public virtual ICollection<ReservedSeat> ReservedSeats { get; set; } = new List<ReservedSeat>();

    public virtual Room? Room { get; set; }

    public virtual SeatType SeatType { get; set; } = null!;

    public virtual ICollection<Ticket> Tickets { get; set; } = new List<Ticket>();
}
