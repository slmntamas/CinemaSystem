namespace systembackend.Services.Recommendation
{
    public class RecommendationOptions
    {
        public const string SectionName = "Recommendation";

        public bool Enabled { get; set; } = true;

        public string ModelPath { get; set; } = "AiModels/Qwen3-Embedding-4B-Q8_0.gguf";
        public string CacheDirectory { get; set; } = "AiCache";
        public int GpuLayerCount { get; set; } = 0;
        public int ContextSize { get; set; } = 1024;
        public int RefreshIntervalMinutes { get; set; } = 60;

        public bool ChatEnabled { get; set; } = true;
        public string ChatModelPath { get; set; } = "AiModels/Qwen3-8B-Q4_K_M.gguf";
        public int ChatGpuLayerCount { get; set; } = 99;
        public int ChatContextSize { get; set; } = 6144;
        public int ChatMaxTokens { get; set; } = 500;
        public float ChatTemperature { get; set; } = 0.6f;
        public float ChatTopP { get; set; } = 0.8f;
        public int ChatTopK { get; set; } = 20;
        public int ChatIdleUnloadMinutes { get; set; } = 5;
        public int ChatRetryMinutes { get; set; } = 5;
        public int CandidateCount { get; set; } = 25;
        public int PickCount { get; set; } = 5;
        public int DescriptionLength { get; set; } = 250;

        public int ResultCacheMinutes { get; set; } = 60;
        public bool ExcludeBookedMovies { get; set; } = true;
        public int DefaultCount { get; set; } = 5;
        public int MaxCount { get; set; } = 20;
    }
}