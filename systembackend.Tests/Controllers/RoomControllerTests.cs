using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using systembackend.Controllers;
using systembackend.DTOs;
using systembackend.Models;
using systembackend.Services;
using systembackend.Tests.Helpers;

namespace systembackend.Tests.Controllers
{
    public class RoomControllerTests
    {
        private const int RoomId = 1;
        private const int NormalSeatTypeId = 1;

        private static RoomController CreateController(CinemaDbContext context)
        {
            var controller = new RoomController(context);
            TestSetup.SetUser(controller, 1, RoleNames.Admin);
            return controller;
        }

        private static RoomCreateDTO ValidRoom() => new RoomCreateDTO
        {
            RoomName = "Új terem",
            TotalRows = 3,
            TotalColumns = 4,
            DefaultCleanupTime = 15,
            DefaultSeatTypeId = NormalSeatTypeId
        };

        private static async Task<ActionResult<Room>> CreateWith(Action<RoomCreateDTO> change)
        {
            using var context = TestSetup.CreateContext();
            var dto = ValidRoom();
            change(dto);
            return await CreateController(context).CreateRoom(dto);
        }

        private static async Task SeedRoomAsync(CinemaDbContext context, int cleanupTime = 10)
        {
            context.Rooms.Add(new Room
            {
                Id = RoomId,
                RoomName = "Terem 1",
                TotalRows = 5,
                TotalColumns = 5,
                DefaultCleanupTime = cleanupTime,
                IsActive = true
            });
            await context.SaveChangesAsync();
        }

        private static Screening ScreeningAt(DateTime start) => new Screening
        {
            RoomId = RoomId,
            StartTime = start,
            BasePrice = 2000m,
            PriceMultiplier = 1m,
            IsPublished = true,
            Movie = new Movie
            {
                Title = "Tesztfilm",
                DurationMinutes = 120,
                AgeRating = 0,
                IsActive = true,
                ShowStatus = MovieShowStatus.NowShowing
            },
            AudioLanguage = new Language { IsoCode = "hu", Name = "Magyar" },
            ScreeningType = new ScreeningType { TypeName = "2D", Multiplier = 1m }
        };

        [Fact]
        public async Task CreateRoom_ValidData_CreatesRoomWithAllSeats()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).CreateRoom(ValidRoom());

            Assert.IsType<OkObjectResult>(result.Result);
            var room = await context.Rooms.SingleAsync();
            Assert.Equal("Új terem", room.RoomName);
            Assert.Equal(12, await context.Seats.CountAsync(s => s.RoomId == room.Id));
        }

        [Fact]
        public async Task CreateRoom_RemovedSeats_AreNotCreated()
        {
            using var context = TestSetup.CreateContext();
            var dto = ValidRoom();
            dto.RemovedSeats = new List<SeatPositionDto>
            {
                new SeatPositionDto { PosX = 1, PosY = 1 },
                new SeatPositionDto { PosX = 4, PosY = 3 }
            };

            await CreateController(context).CreateRoom(dto);

            Assert.Equal(10, await context.Seats.CountAsync());
            Assert.False(await context.Seats.AnyAsync(s => s.PosX == 1 && s.PosY == 1));
        }

        [Fact]
        public async Task CreateRoom_MaxGridSize_IsAccepted()
        {
            var result = await CreateWith(d => { d.TotalRows = 30; d.TotalColumns = 30; });
            Assert.IsType<OkObjectResult>(result.Result);
        }

        [Fact]
        public async Task CreateRoom_EmptyName_ReturnsBadRequest()
        {
            var result = await CreateWith(d => d.RoomName = "   ");
            Assert.IsType<BadRequestObjectResult>(result.Result);
        }

        [Theory]
        [InlineData(0, 5)]
        [InlineData(31, 5)]
        [InlineData(5, 0)]
        [InlineData(5, 31)]
        public async Task CreateRoom_InvalidGridSize_ReturnsBadRequest(int rows, int columns)
        {
            var result = await CreateWith(d => { d.TotalRows = rows; d.TotalColumns = columns; });
            Assert.IsType<BadRequestObjectResult>(result.Result);
        }

        [Theory]
        [InlineData(-1)]
        [InlineData(121)]
        public async Task CreateRoom_InvalidCleanupTime_ReturnsBadRequest(int cleanupTime)
        {
            var result = await CreateWith(d => d.DefaultCleanupTime = cleanupTime);
            Assert.IsType<BadRequestObjectResult>(result.Result);
        }

        [Fact]
        public async Task CreateRoom_InvalidSeatType_ReturnsBadRequest()
        {
            var result = await CreateWith(d => d.DefaultSeatTypeId = 2);
            Assert.IsType<BadRequestObjectResult>(result.Result);
        }

        [Fact]
        public async Task CreateRoom_AllSeatsRemoved_ReturnsBadRequest()
        {
            var result = await CreateWith(d =>
            {
                d.TotalRows = 1;
                d.TotalColumns = 1;
                d.RemovedSeats = new List<SeatPositionDto> { new SeatPositionDto { PosX = 1, PosY = 1 } };
            });
            Assert.IsType<BadRequestObjectResult>(result.Result);
        }

        [Fact]
        public async Task DeleteRoom_UnknownRoom_ReturnsNotFound()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).DeleteRoom(99);

            Assert.IsType<NotFoundResult>(result);
        }

        [Fact]
        public async Task DeleteRoom_WithScreening_ReturnsBadRequestAndKeepsRoom()
        {
            using var context = TestSetup.CreateContext();
            await SeedRoomAsync(context);
            context.Screenings.Add(ScreeningAt(DateTime.Now.AddDays(1)));
            await context.SaveChangesAsync();

            var result = await CreateController(context).DeleteRoom(RoomId);

            Assert.IsType<BadRequestObjectResult>(result);
            Assert.True(await context.Rooms.AnyAsync(r => r.Id == RoomId));
        }

        [Fact]
        public async Task DeleteRoom_WithoutScreening_RemovesRoom()
        {
            using var context = TestSetup.CreateContext();
            await SeedRoomAsync(context);

            var result = await CreateController(context).DeleteRoom(RoomId);

            Assert.IsType<OkObjectResult>(result);
            Assert.False(await context.Rooms.AnyAsync());
        }

        [Fact]
        public async Task SetRoomActive_False_DeactivatesRoom()
        {
            using var context = TestSetup.CreateContext();
            await SeedRoomAsync(context);

            var result = await CreateController(context).SetRoomActive(RoomId, false);

            Assert.IsType<OkObjectResult>(result);
            Assert.False((await context.Rooms.SingleAsync()).IsActive);
        }

        [Fact]
        public async Task UpdateCleanupTime_UnknownRoom_ReturnsNotFound()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).UpdateCleanupTime(99, 20);

            Assert.IsType<NotFoundResult>(result);
        }

        [Theory]
        [InlineData(-1)]
        [InlineData(121)]
        public async Task UpdateCleanupTime_OutOfRange_ReturnsBadRequest(int cleanupTime)
        {
            using var context = TestSetup.CreateContext();
            await SeedRoomAsync(context);

            var result = await CreateController(context).UpdateCleanupTime(RoomId, cleanupTime);

            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task UpdateCleanupTime_DoesNotFitBetweenScreenings_ReturnsConflictAndKeepsOldValue()
        {
            using var context = TestSetup.CreateContext();
            await SeedRoomAsync(context, cleanupTime: 10);
            var tomorrow = DateTime.Today.AddDays(1);
            context.Screenings.AddRange(
                ScreeningAt(tomorrow.AddHours(10)),
                ScreeningAt(tomorrow.AddHours(12).AddMinutes(20)));
            await context.SaveChangesAsync();

            var result = await CreateController(context).UpdateCleanupTime(RoomId, 30);

            Assert.IsType<ConflictObjectResult>(result);
            Assert.Equal(10, (await context.Rooms.SingleAsync()).DefaultCleanupTime);
        }

        [Fact]
        public async Task UpdateCleanupTime_FitsBetweenScreenings_ReturnsOkAndSaves()
        {
            using var context = TestSetup.CreateContext();
            await SeedRoomAsync(context, cleanupTime: 10);
            var tomorrow = DateTime.Today.AddDays(1);
            context.Screenings.AddRange(
                ScreeningAt(tomorrow.AddHours(10)),
                ScreeningAt(tomorrow.AddHours(12).AddMinutes(20)));
            await context.SaveChangesAsync();

            var result = await CreateController(context).UpdateCleanupTime(RoomId, 20);

            Assert.IsType<OkObjectResult>(result);
            Assert.Equal(20, (await context.Rooms.SingleAsync()).DefaultCleanupTime);
        }
    }
}