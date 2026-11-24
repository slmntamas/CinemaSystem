using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using systembackend.Controllers;
using systembackend.DTOs;
using systembackend.Models;
using systembackend.Services;
using systembackend.Tests.Helpers;

namespace systembackend.Tests.Controllers
{
    public class PricingAdminControllerTests
    {
        private static PricingAdminController CreateController(CinemaDbContext context)
        {
            var controller = new PricingAdminController(context, NullLogger<PricingAdminController>.Instance);
            TestSetup.SetUser(controller, 1, RoleNames.Admin);
            return controller;
        }

        private static async Task SeedAsync(CinemaDbContext context)
        {
            context.PricingSettings.Add(new PricingSetting { Id = 1, DefaultBasePrice = 2000m, UpdatedAt = DateTime.Now });
            context.TicketTypes.AddRange(
                new TicketType { Id = 1, Name = "Felnőtt", DiscountMultiplier = 1.0m },
                new TicketType { Id = 2, Name = "Diák", DiscountMultiplier = 0.8m });
            await context.SaveChangesAsync();
        }

        private static UpdateDiscountsRequest Discounts(params (int Id, decimal Percent)[] items) => new UpdateDiscountsRequest
        {
            Items = items.Select(i => new DiscountChange { Id = i.Id, DiscountPercent = i.Percent }).ToList()
        };

        [Fact]
        public async Task GetPricing_NoSettings_ReturnsNotFound()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).GetPricing();

            Assert.IsType<NotFoundObjectResult>(result);
        }

        [Theory]
        [InlineData(0)]
        [InlineData(100000)]
        public async Task UpdateDefaultBasePrice_BoundaryValues_ReturnsOkAndSaves(double price)
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).UpdateDefaultBasePrice(new UpdateBasePriceRequest { DefaultBasePrice = (decimal)price });

            Assert.IsType<OkObjectResult>(result);
            Assert.Equal((decimal)price, (await context.PricingSettings.SingleAsync()).DefaultBasePrice);
        }

        [Theory]
        [InlineData(-1)]
        [InlineData(100001)]
        public async Task UpdateDefaultBasePrice_OutOfRange_ReturnsBadRequestAndKeepsOldPrice(double price)
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).UpdateDefaultBasePrice(new UpdateBasePriceRequest { DefaultBasePrice = (decimal)price });

            Assert.IsType<BadRequestObjectResult>(result);
            Assert.Equal(2000m, (await context.PricingSettings.SingleAsync()).DefaultBasePrice);
        }

        [Fact]
        public async Task UpdateDefaultBasePrice_DecimalValue_IsRoundedHalfAwayFromZero()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            await CreateController(context).UpdateDefaultBasePrice(new UpdateBasePriceRequest { DefaultBasePrice = 1500.5m });

            Assert.Equal(1501m, (await context.PricingSettings.SingleAsync()).DefaultBasePrice);
        }

        [Fact]
        public async Task UpdateDefaultBasePrice_NullRequest_ReturnsBadRequest()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).UpdateDefaultBasePrice(null!);

            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task UpdateDefaultBasePrice_NoSettings_ReturnsNotFound()
        {
            using var context = TestSetup.CreateContext();

            var result = await CreateController(context).UpdateDefaultBasePrice(new UpdateBasePriceRequest { DefaultBasePrice = 2500m });

            Assert.IsType<NotFoundObjectResult>(result);
        }

        [Fact]
        public async Task UpdateDiscounts_ValidPercent_SavesMultiplier()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).UpdateDiscounts(Discounts((2, 30m)));

            Assert.IsType<OkObjectResult>(result);
            Assert.Equal(0.7m, (await context.TicketTypes.SingleAsync(t => t.Id == 2)).DiscountMultiplier);
        }

        [Fact]
        public async Task UpdateDiscounts_EmptyList_ReturnsBadRequest()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).UpdateDiscounts(Discounts());

            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Fact]
        public async Task UpdateDiscounts_DuplicateId_ReturnsBadRequest()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).UpdateDiscounts(Discounts((2, 10m), (2, 20m)));

            Assert.IsType<BadRequestObjectResult>(result);
        }

        [Theory]
        [InlineData(-1)]
        [InlineData(101)]
        [InlineData(12.5)]
        public async Task UpdateDiscounts_InvalidPercent_ReturnsBadRequestAndKeepsOldValue(double percent)
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).UpdateDiscounts(Discounts((2, (decimal)percent)));

            Assert.IsType<BadRequestObjectResult>(result);
            Assert.Equal(0.8m, (await context.TicketTypes.SingleAsync(t => t.Id == 2)).DiscountMultiplier);
        }

        [Fact]
        public async Task UpdateDiscounts_UnknownTicketType_ReturnsNotFound()
        {
            using var context = TestSetup.CreateContext();
            await SeedAsync(context);

            var result = await CreateController(context).UpdateDiscounts(Discounts((99, 10m)));

            Assert.IsType<NotFoundObjectResult>(result);
        }
    }
}