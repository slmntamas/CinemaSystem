namespace systembackend.Services
{
    public static class MovieShowStatus
    {
        public const string Draft = "Draft";
        public const string ComingSoon = "ComingSoon";
        public const string NowShowing = "NowShowing";

        public static bool IsValid(string? value) =>
            value == Draft || value == ComingSoon || value == NowShowing;

        // Tárolt érték; ennek hiányában: van jövőbeli vetítés = Műsoron, különben Előkészítés
        public static string Resolve(string? stored, int upcomingScreeningCount) =>
            IsValid(stored) ? stored! : (upcomingScreeningCount > 0 ? NowShowing : Draft);
    }
}