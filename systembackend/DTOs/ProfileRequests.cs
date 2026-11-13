namespace systembackend.DTOs
{
    public class AccountUpdateRequest
    {
        public string? UserName { get; set; }
        public string? Email { get; set; }
        public string CurrentPassword { get; set; } = "";
    }
    public class DeleteAccountRequest
    {
        public string CurrentPassword { get; set; } = "";
    }

    public class GenreIdsRequest
    {
        public List<int> GenreIds { get; set; } = new();
    }

    public class ChangePasswordRequest
    {
        public string CurrentPassword { get; set; } = "";
        public string NewPassword { get; set; } = "";
    }
}