namespace systembackend.Services
{
    public static class PriceCalculator
    {
        public static decimal SeatPrice(decimal basePrice, decimal screeningMultiplier, decimal seatMultiplier)
            => Round(basePrice * screeningMultiplier * seatMultiplier);

        public static decimal FinalPrice(decimal seatPrice, decimal discountMultiplier)
            => Round(seatPrice * discountMultiplier);

        private static decimal Round(decimal value)
            => decimal.Round(value, 0, MidpointRounding.AwayFromZero);
    }
}