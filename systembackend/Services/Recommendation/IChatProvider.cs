namespace systembackend.Services.Recommendation
{
    public interface IChatProvider
    {
        string ModelName { get; }
        Task<string> CompleteAsync(string system, string user, CancellationToken ct = default);
        void Unload();
    }
}