using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Room
{
    public int Id { get; set; }

    public string RoomName { get; set; } = null!;

    public int TotalRows { get; set; }

    public int TotalColumns { get; set; }

    public int DefaultCleanupTime { get; set; }

    public bool? IsActive { get; set; }

    public virtual ICollection<Screening> Screenings { get; set; } = new List<Screening>();

    public virtual ICollection<Seat> Seats { get; set; } = new List<Seat>();
}
