using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Movie
{
    public int Id { get; set; }

    public int TmdbId { get; set; }

    public string? ImdbId { get; set; }

    public string Title { get; set; } = null!;

    public string? OriginalTitle { get; set; }

    public string? MovieDescription { get; set; }

    public DateOnly? ReleaseDate { get; set; }

    public int DurationMinutes { get; set; }

    public int AgeRating { get; set; }

    public int? StudioId { get; set; }

    public int? OriginalLanguageId { get; set; }

    public string? PosterUrl { get; set; }

    public string? BackdropUrl { get; set; }

    public decimal? VoteAverage { get; set; }

    public int? VoteCount { get; set; }

    public decimal? Popularity { get; set; }

    public string? InternalNote { get; set; }

    public DateTime? CreatedAt { get; set; }

    public DateTime? UpdatedAt { get; set; }

    public bool? IsActive { get; set; }

    public string ShowStatus { get; set; } = null!;

    public bool IsAdultOnly { get; set; }

    public virtual ICollection<Credit> Credits { get; set; } = new List<Credit>();

    public virtual Language? OriginalLanguage { get; set; }

    public virtual ICollection<Rating> Ratings { get; set; } = new List<Rating>();

    public virtual ICollection<Screening> Screenings { get; set; } = new List<Screening>();

    public virtual Studio? Studio { get; set; }

    public virtual ICollection<UserActivityLog> UserActivityLogs { get; set; } = new List<UserActivityLog>();

    public virtual ICollection<Genre> Genres { get; set; } = new List<Genre>();
}
