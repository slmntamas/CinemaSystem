namespace systembackend.Services.Recommendation
{
    public interface IEmbeddingProvider
    {
        string ModelName { get; }
        Task<float[]> EmbedAsync(string text, CancellationToken ct = default);
        void Unload();
    }
}