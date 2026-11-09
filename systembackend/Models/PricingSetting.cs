using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class PricingSetting
{
    public int Id { get; set; }

    public decimal DefaultBasePrice { get; set; }

    public DateTime UpdatedAt { get; set; }
}
