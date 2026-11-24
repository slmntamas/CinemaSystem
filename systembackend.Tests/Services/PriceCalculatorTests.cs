using systembackend.Services;

namespace systembackend.Tests.Services
{
    public class PriceCalculatorTests
    {
        [Theory]
        [InlineData(2000, 1.0, 1.0, 2000)]
        [InlineData(2000, 1.5, 1.0, 3000)]
        [InlineData(2000, 1.5, 1.2, 3600)]
        [InlineData(0, 1.5, 1.2, 0)]
        public void SeatPrice_MultipliesAllFactors(double basePrice, double screening, double seat, double expected)
        {
            var result = PriceCalculator.SeatPrice((decimal)basePrice, (decimal)screening, (decimal)seat);

            Assert.Equal((decimal)expected, result);
        }

        [Fact]
        public void SeatPrice_RoundsHalfAwayFromZero()
        {
            var result = PriceCalculator.SeatPrice(667m, 1.5m, 1m);

            Assert.Equal(1001m, result);
        }

        [Theory]
        [InlineData(2000, 1.0, 2000)]
        [InlineData(2000, 0.5, 1000)]
        [InlineData(2000, 0.0, 0)]
        public void FinalPrice_AppliesDiscount(double seatPrice, double discount, double expected)
        {
            var result = PriceCalculator.FinalPrice((decimal)seatPrice, (decimal)discount);

            Assert.Equal((decimal)expected, result);
        }

        [Fact]
        public void FinalPrice_RoundsHalfAwayFromZero()
        {
            var result = PriceCalculator.FinalPrice(1001m, 0.5m);

            Assert.Equal(501m, result);
        }
    }
}