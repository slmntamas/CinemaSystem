using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Personal
{
    public int Id { get; set; }

    public int? TmdbPersonalId { get; set; }

    public string FullName { get; set; } = null!;

    public virtual ICollection<Credit> Credits { get; set; } = new List<Credit>();
}
