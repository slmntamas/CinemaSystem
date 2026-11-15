namespace systembackend.Services
{
    public static class MovieShowStatus
    {
        public const string Draft = "Draft";
        public const string ComingSoon = "ComingSoon";
        public const string NowShowing = "NowShowing";

        public static bool IsValid(string? value) =>
            value == Draft || value == ComingSoon || value == NowShowing;
    }
}