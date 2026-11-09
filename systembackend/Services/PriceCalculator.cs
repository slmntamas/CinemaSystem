namespace systembackend.Services
{
    // Az árszámítás egyetlen helye: a székek listája, a fizetés és a filmenkénti "ettől" ár is ezt használja.
    public static class PriceCalculator
    {
        // Szék ára: vetítés alapára × vetítéstípus szorzó × székkategória szorzó
        public static decimal SeatPrice(decimal basePrice, decimal screeningMultiplier, decimal seatMultiplier)
            => Round(basePrice * screeningMultiplier * seatMultiplier);

        // Fizetendő ár: a szék ára × jegytípus (kedvezmény) szorzója
        public static decimal FinalPrice(decimal seatPrice, decimal discountMultiplier)
            => Round(seatPrice * discountMultiplier);

        private static decimal Round(decimal value)
            => decimal.Round(value, 0, MidpointRounding.AwayFromZero);
    }
}