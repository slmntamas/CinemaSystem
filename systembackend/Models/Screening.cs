using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Screening
{
    public int Id { get; set; }

    public int? MovieId { get; set; }

    public int? RoomId { get; set; }

    public DateTime StartTime { get; set; }

    public decimal BasePrice { get; set; }

    public decimal PriceMultiplier { get; set; }

    public int AudioLanguageId { get; set; }

    public int? SubtitleLanguageId { get; set; }

    public bool IsPublished { get; set; }

    public int ScreeningTypeId { get; set; }

    public virtual Language AudioLanguage { get; set; } = null!;

    public virtual ICollection<Booking> Bookings { get; set; } = new List<Booking>();

    public virtual Movie? Movie { get; set; }

    public virtual ICollection<ReservedSeat> ReservedSeats { get; set; } = new List<ReservedSeat>();

    public virtual Room? Room { get; set; }

    public virtual ScreeningType ScreeningType { get; set; } = null!;

    public virtual Language? SubtitleLanguage { get; set; }
}
