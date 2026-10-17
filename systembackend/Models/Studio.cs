using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Studio
{
    public int Id { get; set; }

    public int? TmdbStudioId { get; set; }

    public string Name { get; set; } = null!;

    public virtual ICollection<Movie> Movies { get; set; } = new List<Movie>();
}
