using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Occupation
{
    public int Id { get; set; }

    public string Title { get; set; } = null!;

    public virtual ICollection<Credit> Credits { get; set; } = new List<Credit>();
}
