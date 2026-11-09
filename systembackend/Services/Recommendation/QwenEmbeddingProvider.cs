using LLama;
using LLama.Common;
using LLama.Native;
using Microsoft.Extensions.Options;

namespace systembackend.Services.Recommendation
{
    public sealed class QwenEmbeddingProvider : IEmbeddingProvider, IDisposable
    {
        private readonly RecommendationOptions _options;
        private readonly string _modelPath;
        private readonly ILogger<QwenEmbeddingProvider> _logger;
        private readonly SemaphoreSlim _gate = new(1, 1);

        private LLamaWeights? _weights;
        private LLamaEmbedder? _embedder;

        public QwenEmbeddingProvider(IOptions<RecommendationOptions> options, IHostEnvironment env, ILogger<QwenEmbeddingProvider> logger)
        {
            _options = options.Value;
            _logger = logger;
            _modelPath = Path.IsPathRooted(_options.ModelPath)
                ? _options.ModelPath
                : Path.Combine(env.ContentRootPath, _options.ModelPath);
        }

        public string ModelName => Path.GetFileName(_modelPath);

        public async Task<float[]> EmbedAsync(string text, CancellationToken ct = default)
        {
            await _gate.WaitAsync(ct);
            try
            {
                ct.ThrowIfCancellationRequested();
                EnsureLoaded();

                var result = await _embedder!.GetEmbeddings(text);
                var v = result[0];

                var norm = MathF.Sqrt(v.Sum(x => x * x));
                return norm > 0 ? v.Select(x => x / norm).ToArray() : v.ToArray();
            }
            finally
            {
                _gate.Release();
            }
        }

        public void Unload()
        {
            _gate.Wait();
            try
            {
                if (_embedder == null && _weights == null) return;

                _embedder?.Dispose();
                _weights?.Dispose();
                _embedder = null;
                _weights = null;
                _logger.LogInformation("Ajánló modell felszabadítva.");
            }
            finally
            {
                _gate.Release();
            }
        }

        public void Dispose() => Unload();

        private void EnsureLoaded()
        {
            if (_embedder != null) return;

            if (!File.Exists(_modelPath))
                throw new FileNotFoundException($"Az ajánló modell nem található: {_modelPath}");

            _logger.LogInformation("Ajánló modell betöltése: {Model}", ModelName);

            var parameters = new ModelParams(_modelPath)
            {
                GpuLayerCount = _options.GpuLayerCount,
                ContextSize = (uint)_options.ContextSize,
                Embeddings = true,
                PoolingType = LLamaPoolingType.Last
            };

            _weights = LLamaWeights.LoadFromFile(parameters);
            _embedder = new LLamaEmbedder(_weights, parameters);
        }
    }
}