using System;
using System.Collections.Generic;

namespace systembackend.Models;

public partial class User
{
    public int Id { get; set; }

    public int? RoleId { get; set; }

    public string UserName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string PasswordHash { get; set; } = null!;

    public DateTime? RegistrationDate { get; set; }

    public DateTime? LastLogin { get; set; }

    public string Status { get; set; } = null!;

    public DateTime? DeletedAt { get; set; }

    public virtual ICollection<Booking> Bookings { get; set; } = new List<Booking>();

    public virtual ICollection<Rating> Ratings { get; set; } = new List<Rating>();

    public virtual ICollection<ReservedSeat> ReservedSeats { get; set; } = new List<ReservedSeat>();

    public virtual Role? Role { get; set; }

    public virtual ICollection<UserActivityLog> UserActivityLogs { get; set; } = new List<UserActivityLog>();

    public virtual UserProfile? UserProfile { get; set; }

    public virtual ICollection<Genre> Genres { get; set; } = new List<Genre>();
}
