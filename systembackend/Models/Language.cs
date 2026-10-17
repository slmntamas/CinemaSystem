using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Language
{
    public int Id { get; set; }

    public string IsoCode { get; set; } = null!;

    public string Name { get; set; } = null!;

    public virtual ICollection<Movie> Movies { get; set; } = new List<Movie>();

    public virtual ICollection<Screening> ScreeningAudioLanguages { get; set; } = new List<Screening>();

    public virtual ICollection<Screening> ScreeningSubtitleLanguages { get; set; } = new List<Screening>();
}
