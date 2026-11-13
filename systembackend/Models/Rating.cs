using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class Rating
{
    public int Id { get; set; }

    public int? UserId { get; set; }

    public int? MovieId { get; set; }

    public int Score { get; set; }

    public string? ReviewText { get; set; }

    public DateTime? CreatedAt { get; set; }

    public DateTime? UpdatedAt { get; set; }

    public bool IsHidden { get; set; }

    public DateTime? ModeratedAt { get; set; }

    public virtual Movie? Movie { get; set; }

    public virtual User? User { get; set; }
}
