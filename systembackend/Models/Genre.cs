using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Genre
{
    public int Id { get; set; }

    public int? TmdbGenreId { get; set; }

    public string Type { get; set; } = null!;

    public virtual ICollection<Movie> Movies { get; set; } = new List<Movie>();

    public virtual ICollection<User> Users { get; set; } = new List<User>();
}
