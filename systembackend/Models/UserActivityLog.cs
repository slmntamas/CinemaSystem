using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class UserActivityLog
{
    public long Id { get; set; }

    public int? UserId { get; set; }

    public int? MovieId { get; set; }

    public string? ActivityType { get; set; }

    public string? Metadata { get; set; }

    public DateTime? ActivityTimestamp { get; set; }

    public virtual Movie? Movie { get; set; }

    public virtual User? User { get; set; }
}
