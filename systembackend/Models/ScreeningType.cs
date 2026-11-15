using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class ScreeningType
{
    public int Id { get; set; }

    public string TypeName { get; set; } = null!;

    public decimal Multiplier { get; set; }

    public virtual ICollection<Screening> Screenings { get; set; } = new List<Screening>();
}
