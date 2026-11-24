using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Controllers;
using systembackend.DTOs;
using systembackend.Models;
using systembackend.Services;
using systembackend.Tests.Helpers;

namespace systembackend.Tests.Controllers
{
    public class ReservationControllerTests
    {
        private const int UserId = 10;
        private const int OtherUserId = 20;
        private const int ScreeningId = 1;

        private static ReservationController CreateController(CinemaDbContext context)
        {
            var controller = new ReservationController(context);
            TestSetup.SetUser(controller, UserId, RoleNames.Customer);
            return controller;
        }

        private static async Task SeedAsync(CinemaDbContext context, Action<Screening>? change = null, DateOnly? birthDate = null)
        {
            var seatType = new SeatType { Id = 1, TypeName = "Normál", Multiplier = 1m };
            var room = new Room { Id = 1, RoomName = "Terem 1", TotalRows = 5, TotalColumns = 5 };
            var otherRoom = new Room { Id = 2, RoomName = "Terem 2", TotalRows = 5, TotalColumns = 5 };

            var screening = new Screening
            {
                Id = ScreeningId,
                StartTime = DateTime.Now.AddDays(1),
                BasePrice = 2000m,
                PriceMultiplier = 1m,
                IsPublished = true,
                Room = room,
                Movie = new Movie
                {
                    Id = 1,
                    Title = "Tesztfilm",
                    DurationMinutes = 120,
                    AgeRating = 0,
                    IsActive = true,
                    ShowStatus = MovieShowStatus.NowShowing
                },
                AudioLanguage = new Language { Id = 1, IsoCode = "hu", Name = "Magyar" },
                ScreeningType = new ScreeningType { Id = 1, TypeName = "2D", Multiplier = 1m }
            };
            change?.Invoke(screening);
            context.Screenings.Add(screening);

            context.Seats.AddRange(
                new Seat { Id = 1, Room = room, SeatType = seatType, RowNumber = 1, SeatNumber = 1, PosX = 1, PosY = 1, IsAvailable = true },
                new Seat { Id = 2, Room = room, SeatType = seatType, RowNumber = 1, SeatNumber = 2, PosX = 2, PosY = 1, IsAvailable = true },
                new Seat { Id = 3, Room = room, SeatType = seatType, RowNumber = 1, SeatNumber = 3, PosX = 3, PosY = 1, IsAvailable = false },
                new Seat { Id = 4, Room = otherRoom, SeatType = seatType, RowNumber = 1, SeatNumber = 1, PosX = 1, PosY = 1, IsAvailable = true });

            context.Users.Add(new User
            {
                Id = UserId,
                UserName = "vasarlo",
                Email = "vasarlo@teszt.hu",
                PasswordHash = "x",
                Status = UserStatus.Active,
                UserProfile = new UserProfile { FirstName = "Vásárló", LastName = "Teszt", BirthDate = birthDate ?? new DateOnly(2000, 1, 1) }
            });

            await context.SaveChangesAsync();
        }

        private static async Task<IActionResult> HoldAsync(Action<Screening>? change = null, DateOnly? birthDate = null, List<int>? seatIds = null)
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context, change, birthDate);
            return await CreateController(context).HoldSeats(ScreeningId, new HoldRequest { SeatIds = seatIds ?? new List<int> { 1 } });
        }

        private static ReservedSeat Hold(int seatId, int userId) => new ReservedSeat
        {
            ScreeningId = ScreeningId,
            SeatId = seatId,
            UserId = userId,
            SessionId = Guid.NewGuid().ToString(),
            ExpiresAt = DateTime.Now.AddMinutes(5),
            IsConfirmed = false
        };

        [Fact]
        public async Task HoldSeats_NoSeats_ReturnsBadRequest()
        {
            var result = await HoldAsync(seatIds: new List<int>());
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_MoreThanEightSeats_ReturnsBadRequest()
        {
            var result = await HoldAsync(seatIds: Enumerable.Range(1, 9).ToList());
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_UnknownScreening_ReturnsNotFound()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).HoldSeats(99, new HoldRequest { SeatIds = new List<int> { 1 } });

            Assert.IsType<NotFoundObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_PastScreening_ReturnsBadRequest()
        {
            var result = await HoldAsync(s => s.StartTime = DateTime.Now.AddHours(-1));
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_UnpublishedScreening_ReturnsBadRequest()
        {
            var result = await HoldAsync(s => s.IsPublished = false);
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_InactiveMovie_ReturnsBadRequest()
        {
            var result = await HoldAsync(s => s.Movie!.IsActive = false);
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_ComingSoonMovie_ReturnsBadRequest()
        {
            var result = await HoldAsync(s => s.Movie!.ShowStatus = MovieShowStatus.ComingSoon);
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_UnderAgeUser_ReturnsBadRequest()
        {
            var result = await HoldAsync(s => s.Movie!.AgeRating = 18, new DateOnly(2015, 1, 1));
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_MissingAgeRating_ReturnsBadRequest()
        {
            var result = await HoldAsync(s => s.Movie!.AgeRating = -1);
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Theory]
        [InlineData(3)]
        [InlineData(4)]
        public async Task HoldSeats_UnavailableOrOtherRoomSeat_ReturnsBadRequest(int seatId)
        {
            var result = await HoldAsync(seatIds: new List<int> { seatId });
            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task HoldSeats_SeatHeldByOtherUser_ReturnsConflictAndKeepsTheirHold()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);
            context.ReservedSeats.Add(Hold(1, OtherUserId));
            await context.SaveChangesAsync();

            var result = await CreateController(context).HoldSeats(ScreeningId, new HoldRequest { SeatIds = new List<int> { 1 } });

            Assert.IsType<ConflictObjectResult>(result);
            var hold = await context.ReservedSeats.SingleAsync();
            Assert.Equal(OtherUserId, hold.UserId);
        }

        [Fact]
        public async Task ReleaseSeats_RemovesOnlyMyHolds()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);
            context.ReservedSeats.AddRange(Hold(1, UserId), Hold(2, OtherUserId));
            await context.SaveChangesAsync();

            var result = await CreateController(context).ReleaseSeats(ScreeningId);

            Assert.IsType<OkObjectResult>(result);
            var remaining = await context.ReservedSeats.SingleAsync();
            Assert.Equal(OtherUserId, remaining.UserId);
        }
    }
}