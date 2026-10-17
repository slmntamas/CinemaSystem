using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Credit
{
    public int MovieId { get; set; }

    public int PersonalId { get; set; }

    public int OccupationId { get; set; }

    public virtual Movie Movie { get; set; } = null!;

    public virtual Occupation Occupation { get; set; } = null!;

    public virtual Personal Personal { get; set; } = null!;
}
