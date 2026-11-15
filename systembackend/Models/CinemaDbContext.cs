using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;

namespace systembackend.Models;

public partial class CinemaDbContext : DbContext
{
    public CinemaDbContext(DbContextOptions<CinemaDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Booking> Bookings { get; set; }

    public virtual DbSet<Credit> Credits { get; set; }

    public virtual DbSet<Genre> Genres { get; set; }

    public virtual DbSet<Language> Languages { get; set; }

    public virtual DbSet<Movie> Movies { get; set; }

    public virtual DbSet<Occupation> Occupations { get; set; }

    public virtual DbSet<Personal> Personals { get; set; }

    public virtual DbSet<PricingSetting> PricingSettings { get; set; }

    public virtual DbSet<Rating> Ratings { get; set; }

    public virtual DbSet<ReservedSeat> ReservedSeats { get; set; }

    public virtual DbSet<Role> Roles { get; set; }

    public virtual DbSet<Room> Rooms { get; set; }

    public virtual DbSet<Screening> Screenings { get; set; }

    public virtual DbSet<ScreeningType> ScreeningTypes { get; set; }

    public virtual DbSet<Seat> Seats { get; set; }

    public virtual DbSet<SeatType> SeatTypes { get; set; }

    public virtual DbSet<Studio> Studios { get; set; }

    public virtual DbSet<Ticket> Tickets { get; set; }

    public virtual DbSet<TicketType> TicketTypes { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<UserActivityLog> UserActivityLogs { get; set; }

    public virtual DbSet<UserProfile> UserProfiles { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Booking>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Bookings__3214EC2768BFE905");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.BookingStatus)
                .HasMaxLength(20)
                .HasDefaultValue("Pending");
            entity.Property(e => e.BookingTime).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.ScreeningId).HasColumnName("ScreeningID");
            entity.Property(e => e.TotalPrice).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.Screening).WithMany(p => p.Bookings)
                .HasForeignKey(d => d.ScreeningId)
                .HasConstraintName("FK__Bookings__Screen__1AD3FDA4");

            entity.HasOne(d => d.User).WithMany(p => p.Bookings)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK__Bookings__UserID__19DFD96B");
        });

        modelBuilder.Entity<Credit>(entity =>
        {
            entity.HasKey(e => new { e.MovieId, e.PersonalId, e.OccupationId }).HasName("PK__Credits__E5D8C05A92977313");

            entity.Property(e => e.MovieId).HasColumnName("MovieID");
            entity.Property(e => e.PersonalId).HasColumnName("PersonalID");
            entity.Property(e => e.OccupationId).HasColumnName("OccupationID");

            entity.HasOne(d => d.Movie).WithMany(p => p.Credits)
                .HasForeignKey(d => d.MovieId)
                .HasConstraintName("FK__Credits__MovieID__70DDC3D8");

            entity.HasOne(d => d.Occupation).WithMany(p => p.Credits)
                .HasForeignKey(d => d.OccupationId)
                .HasConstraintName("FK__Credits__Occupat__72C60C4A");

            entity.HasOne(d => d.Personal).WithMany(p => p.Credits)
                .HasForeignKey(d => d.PersonalId)
                .HasConstraintName("FK__Credits__Persona__71D1E811");
        });

        modelBuilder.Entity<Genre>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Genres__3214EC27A573A27C");

            entity.HasIndex(e => e.TmdbGenreId, "UQ__Genres__385F0212E357C666").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.TmdbGenreId).HasColumnName("TmdbGenreID");
            entity.Property(e => e.Type).HasMaxLength(50);
        });

        modelBuilder.Entity<Language>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Language__3214EC27DB416E44");

            entity.HasIndex(e => e.IsoCode, "UQ__Language__24C7F22B9C7F7BDD").IsUnique();

            entity.HasIndex(e => e.Name, "UQ__Language__737584F662ACFDC8").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.IsoCode).HasMaxLength(10);
            entity.Property(e => e.Name).HasMaxLength(50);
        });

        modelBuilder.Entity<Movie>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Movies__3214EC27E965398E");

            entity.HasIndex(e => e.TmdbId, "UQ__Movies__30F6D976CCF30136").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.BackdropUrl).HasMaxLength(2048);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.ImdbId)
                .HasMaxLength(20)
                .HasColumnName("ImdbID");
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.OriginalLanguageId).HasColumnName("OriginalLanguageID");
            entity.Property(e => e.OriginalTitle).HasMaxLength(255);
            entity.Property(e => e.Popularity).HasColumnType("decimal(12, 3)");
            entity.Property(e => e.PosterUrl).HasMaxLength(2048);
            entity.Property(e => e.ShowStatus)
                .HasMaxLength(20)
                .HasDefaultValue("Draft", "DF_Movies_ShowStatus");
            entity.Property(e => e.StudioId).HasColumnName("StudioID");
            entity.Property(e => e.Title).HasMaxLength(255);
            entity.Property(e => e.TmdbId).HasColumnName("TmdbID");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.VoteAverage).HasColumnType("decimal(3, 2)");

            entity.HasOne(d => d.OriginalLanguage).WithMany(p => p.Movies)
                .HasForeignKey(d => d.OriginalLanguageId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK__Movies__Original__6B24EA82");

            entity.HasOne(d => d.Studio).WithMany(p => p.Movies)
                .HasForeignKey(d => d.StudioId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK__Movies__StudioID__6A30C649");

            entity.HasMany(d => d.Genres).WithMany(p => p.Movies)
                .UsingEntity<Dictionary<string, object>>(
                    "MovieGenre",
                    r => r.HasOne<Genre>().WithMany()
                        .HasForeignKey("GenreId")
                        .HasConstraintName("FK__MovieGenr__Genre__76969D2E"),
                    l => l.HasOne<Movie>().WithMany()
                        .HasForeignKey("MovieId")
                        .HasConstraintName("FK__MovieGenr__Movie__75A278F5"),
                    j =>
                    {
                        j.HasKey("MovieId", "GenreId").HasName("PK__MovieGen__BBEAC46F8E4CE7A8");
                        j.ToTable("MovieGenres");
                        j.IndexerProperty<int>("MovieId").HasColumnName("MovieID");
                        j.IndexerProperty<int>("GenreId").HasColumnName("GenreID");
                    });
        });

        modelBuilder.Entity<Occupation>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Occupati__3214EC273A7DD18A");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.Title).HasMaxLength(50);
        });

        modelBuilder.Entity<Personal>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Personal__3214EC27E9A633E9");

            entity.HasIndex(e => e.TmdbPersonalId, "UQ__Personal__58D4047370BF52F0").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.FullName).HasMaxLength(255);
            entity.Property(e => e.TmdbPersonalId).HasColumnName("TmdbPersonalID");
        });

        modelBuilder.Entity<PricingSetting>(entity =>
        {
            entity.Property(e => e.Id)
                .ValueGeneratedNever()
                .HasColumnName("ID");
            entity.Property(e => e.DefaultBasePrice).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("(getdate())", "DF_PricingSettings_UpdatedAt");
        });

        modelBuilder.Entity<Rating>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Ratings__3214EC278AB4007E");

            entity.HasIndex(e => new { e.UserId, e.MovieId }, "UQ_OneRatingPerUser")
                .IsUnique()
                .HasFilter("([UserID] IS NOT NULL)");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.MovieId).HasColumnName("MovieID");
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.Movie).WithMany(p => p.Ratings)
                .HasForeignKey(d => d.MovieId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK__Ratings__MovieID__282DF8C2");

            entity.HasOne(d => d.User).WithMany(p => p.Ratings)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK__Ratings__UserID__2739D489");
        });

        modelBuilder.Entity<ReservedSeat>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Reserved__3214EC278EA88774");

            entity.HasIndex(e => new { e.ScreeningId, e.SeatId }, "UQ__Reserved__54259550E926B0FE").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.IsConfirmed).HasDefaultValue(false);
            entity.Property(e => e.ScreeningId).HasColumnName("ScreeningID");
            entity.Property(e => e.SeatId).HasColumnName("SeatID");
            entity.Property(e => e.SessionId)
                .HasMaxLength(100)
                .HasColumnName("SessionID");
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.Screening).WithMany(p => p.ReservedSeats)
                .HasForeignKey(d => d.ScreeningId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK__ReservedS__Scree__14270015");

            entity.HasOne(d => d.Seat).WithMany(p => p.ReservedSeats)
                .HasForeignKey(d => d.SeatId)
                .HasConstraintName("FK__ReservedS__SeatI__151B244E");

            entity.HasOne(d => d.User).WithMany(p => p.ReservedSeats)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("FK__ReservedS__UserI__160F4887");
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Roles__3214EC27A6ED3170");

            entity.HasIndex(e => e.Type, "UQ__Roles__F9B8A48B8D073907").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.Type).HasMaxLength(20);
        });

        modelBuilder.Entity<Room>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Rooms__3214EC275C5F0279");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.DefaultCleanupTime).HasDefaultValue(20);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.RoomName).HasMaxLength(50);
        });

        modelBuilder.Entity<Screening>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Screenin__3214EC27B850DC89");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.AudioLanguageId).HasColumnName("AudioLanguageID");
            entity.Property(e => e.BasePrice).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.MovieId).HasColumnName("MovieID");
            entity.Property(e => e.PriceMultiplier)
                .HasDefaultValue(1.0m)
                .HasColumnType("decimal(3, 2)");
            entity.Property(e => e.RoomId).HasColumnName("RoomID");
            entity.Property(e => e.ScreeningTypeId).HasColumnName("ScreeningTypeID");
            entity.Property(e => e.SubtitleLanguageId).HasColumnName("SubtitleLanguageID");

            entity.HasOne(d => d.AudioLanguage).WithMany(p => p.ScreeningAudioLanguages)
                .HasForeignKey(d => d.AudioLanguageId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Screening__Audio__0F624AF8");

            entity.HasOne(d => d.Movie).WithMany(p => p.Screenings)
                .HasForeignKey(d => d.MovieId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK__Screening__Movie__0B91BA14");

            entity.HasOne(d => d.Room).WithMany(p => p.Screenings)
                .HasForeignKey(d => d.RoomId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK__Screening__RoomI__0C85DE4D");

            entity.HasOne(d => d.ScreeningType).WithMany(p => p.Screenings)
                .HasForeignKey(d => d.ScreeningTypeId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Screenings_ScreeningTypes");

            entity.HasOne(d => d.SubtitleLanguage).WithMany(p => p.ScreeningSubtitleLanguages)
                .HasForeignKey(d => d.SubtitleLanguageId)
                .HasConstraintName("FK__Screening__Subti__10566F31");
        });

        modelBuilder.Entity<ScreeningType>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Screenin__3214EC2725F436C4");

            entity.HasIndex(e => e.TypeName, "UQ__Screenin__D4E7DFA808ABDD81").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.Multiplier).HasColumnType("decimal(5, 2)");
            entity.Property(e => e.TypeName).HasMaxLength(50);
        });

        modelBuilder.Entity<Seat>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Seats__3214EC278110929C");

            entity.HasIndex(e => new { e.RoomId, e.RowNumber, e.SeatNumber }, "UQ_Seat_Location").IsUnique();

            entity.HasIndex(e => new { e.RoomId, e.PosX, e.PosY }, "UQ_Seat_VisualPos").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.IsAvailable).HasDefaultValue(true);
            entity.Property(e => e.RoomId).HasColumnName("RoomID");
            entity.Property(e => e.SeatTypeId).HasColumnName("SeatTypeID");

            entity.HasOne(d => d.Room).WithMany(p => p.Seats)
                .HasForeignKey(d => d.RoomId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK__Seats__RoomID__03F0984C");

            entity.HasOne(d => d.SeatType).WithMany(p => p.Seats)
                .HasForeignKey(d => d.SeatTypeId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Seats__SeatTypeI__04E4BC85");
        });

        modelBuilder.Entity<SeatType>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__SeatType__3214EC27BF45D50E");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.Multiplier)
                .HasDefaultValue(1.0m)
                .HasColumnType("decimal(5, 2)");
            entity.Property(e => e.TypeName).HasMaxLength(50);
        });

        modelBuilder.Entity<Studio>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Studios__3214EC27F69ABD90");

            entity.HasIndex(e => e.Name, "UQ__Studios__737584F68EBC21C2").IsUnique();

            entity.HasIndex(e => e.TmdbStudioId, "UQ__Studios__7674609673028BB1").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.Name).HasMaxLength(255);
            entity.Property(e => e.TmdbStudioId).HasColumnName("TmdbStudioID");
        });

        modelBuilder.Entity<Ticket>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Tickets__3214EC27C08EB992");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.BookingId).HasColumnName("BookingID");
            entity.Property(e => e.DiscountMultiplier).HasColumnType("decimal(5, 2)");
            entity.Property(e => e.FinalPrice).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.SeatId).HasColumnName("SeatID");
            entity.Property(e => e.SeatPrice).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.TicketTypeId).HasColumnName("TicketTypeID");
            entity.Property(e => e.TicketTypeName).HasMaxLength(50);

            entity.HasOne(d => d.Booking).WithMany(p => p.Tickets)
                .HasForeignKey(d => d.BookingId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK__Tickets__Booking__2180FB33");

            entity.HasOne(d => d.Seat).WithMany(p => p.Tickets)
                .HasForeignKey(d => d.SeatId)
                .HasConstraintName("FK__Tickets__SeatID__22751F6C");

            entity.HasOne(d => d.TicketType).WithMany(p => p.Tickets)
                .HasForeignKey(d => d.TicketTypeId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK__Tickets__TicketT__236943A5");
        });

        modelBuilder.Entity<TicketType>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__TicketTy__3214EC277FA1E5E9");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.DiscountMultiplier)
                .HasDefaultValue(1.0m)
                .HasColumnType("decimal(5, 2)");
            entity.Property(e => e.Name).HasMaxLength(50);
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__Users__3214EC275FDA2B89");

            entity.HasIndex(e => e.Email, "UQ__Users__A9D10534B41E4160").IsUnique();

            entity.HasIndex(e => e.UserName, "UQ__Users__C9F2845602527BE0").IsUnique();

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.Email).HasMaxLength(255);
            entity.Property(e => e.RegistrationDate).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.RoleId).HasColumnName("RoleID");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("Active", "DF_Users_Status");
            entity.Property(e => e.UserName).HasMaxLength(50);

            entity.HasOne(d => d.Role).WithMany(p => p.Users)
                .HasForeignKey(d => d.RoleId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK__Users__RoleID__4F7CD00D");

            entity.HasMany(d => d.Genres).WithMany(p => p.Users)
                .UsingEntity<Dictionary<string, object>>(
                    "UserPreferredGenre",
                    r => r.HasOne<Genre>().WithMany()
                        .HasForeignKey("GenreId")
                        .HasConstraintName("FK__UserPrefe__Genre__32AB8735"),
                    l => l.HasOne<User>().WithMany()
                        .HasForeignKey("UserId")
                        .HasConstraintName("FK__UserPrefe__UserI__31B762FC"),
                    j =>
                    {
                        j.HasKey("UserId", "GenreId").HasName("PK__UserPref__E7B09CF97F431544");
                        j.ToTable("UserPreferredGenres");
                        j.IndexerProperty<int>("UserId").HasColumnName("UserID");
                        j.IndexerProperty<int>("GenreId").HasColumnName("GenreID");
                    });
        });

        modelBuilder.Entity<UserActivityLog>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PK__UserActi__3214EC270371AEAD");

            entity.Property(e => e.Id).HasColumnName("ID");
            entity.Property(e => e.ActivityTimestamp).HasDefaultValueSql("(getdate())");
            entity.Property(e => e.ActivityType).HasMaxLength(100);
            entity.Property(e => e.MovieId).HasColumnName("MovieID");
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.Movie).WithMany(p => p.UserActivityLogs)
                .HasForeignKey(d => d.MovieId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK__UserActiv__Movie__2DE6D218");

            entity.HasOne(d => d.User).WithMany(p => p.UserActivityLogs)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK__UserActiv__UserI__2CF2ADDF");
        });

        modelBuilder.Entity<UserProfile>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("PK__UserProf__1788CCACDB70E323");

            entity.Property(e => e.UserId)
                .ValueGeneratedNever()
                .HasColumnName("UserID");
            entity.Property(e => e.FirstName).HasMaxLength(100);
            entity.Property(e => e.LastName).HasMaxLength(100);

            entity.HasOne(d => d.User).WithOne(p => p.UserProfile)
                .HasForeignKey<UserProfile>(d => d.UserId)
                .HasConstraintName("FK__UserProfi__UserI__5441852A");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
