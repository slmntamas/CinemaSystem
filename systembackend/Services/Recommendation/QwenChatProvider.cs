using System.Diagnostics;
using System.Text;
using LLama;
using LLama.Common;
using LLama.Sampling;
using Microsoft.Extensions.Options;

namespace systembackend.Services.Recommendation
{
    public sealed class QwenChatProvider : IChatProvider, IDisposable
    {
        private readonly RecommendationOptions _options;
        private readonly string _modelPath;
        private readonly ILogger<QwenChatProvider> _logger;
        private readonly SemaphoreSlim _gate = new(1, 1);
        private readonly System.Threading.Timer _idleTimer;

        private LLamaWeights? _weights;
        private ModelParams? _parameters;
        private LLamaContext? _context;
        private DateTime _lastUsedUtc = DateTime.UtcNow;

        public QwenChatProvider(IOptions<RecommendationOptions> options, IHostEnvironment env, ILogger<QwenChatProvider> logger)
        {
            _options = options.Value;
            _logger = logger;
            _modelPath = Path.IsPathRooted(_options.ChatModelPath)
                ? _options.ChatModelPath
                : Path.Combine(env.ContentRootPath, _options.ChatModelPath);

            _idleTimer = new System.Threading.Timer(_ => UnloadIfIdle(), null, TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(1));
        }

        public string ModelName => Path.GetFileName(_modelPath);

        public async Task<string> CompleteAsync(string system, string user, CancellationToken ct = default)
        {
            await _gate.WaitAsync(ct);
            try
            {
                EnsureLoaded();

                var prompt =
                    $"<|im_start|>system\n{system}<|im_end|>\n" +
                    $"<|im_start|>user\n{user}<|im_end|>\n" +
                    "<|im_start|>assistant\n<think>\n\n</think>\n\n";

                _context!.NativeHandle.MemoryClear();
                var executor = new InteractiveExecutor(_context);
                var inference = new InferenceParams
                {
                    MaxTokens = _options.ChatMaxTokens,
                    AntiPrompts = new[] { "<|im_end|>" },
                    SamplingPipeline = new DefaultSamplingPipeline
                    {
                        Temperature = _options.ChatTemperature,
                        TopP = _options.ChatTopP,
                        TopK = _options.ChatTopK
                    }
                };

                var sw = Stopwatch.StartNew();
                long firstTokenMs = -1;
                var output = new StringBuilder();

                await foreach (var piece in executor.InferAsync(prompt, inference, ct))
                {
                    if (firstTokenMs < 0) firstTokenMs = sw.ElapsedMilliseconds;
                    output.Append(piece);
                }

                _logger.LogInformation(
                    "Ajánló chat: prompt {Chars} karakter, első token {First} ms, összesen {Total} ms.",
                    prompt.Length, firstTokenMs, sw.ElapsedMilliseconds);

                return output.ToString().Replace("<|im_end|>", "").Trim();
            }
            finally
            {
                _lastUsedUtc = DateTime.UtcNow;
                _gate.Release();
            }
        }

        public void Unload()
        {
            _gate.Wait();
            try
            {
                UnloadInternal();
            }
            finally
            {
                _gate.Release();
            }
        }

        public void Dispose()
        {
            _idleTimer.Dispose();
            Unload();
        }

        private void UnloadIfIdle()
        {
            if (!_gate.Wait(0)) return;
            try
            {
                if (_weights != null
                    && DateTime.UtcNow - _lastUsedUtc > TimeSpan.FromMinutes(Math.Max(1, _options.ChatIdleUnloadMinutes)))
                {
                    UnloadInternal();
                }
            }
            finally
            {
                _gate.Release();
            }
        }

        private void UnloadInternal()
        {
            if (_weights == null) return;

            _context?.Dispose();
            _context = null;
            _weights.Dispose();
            _weights = null;
            _parameters = null;
            _logger.LogInformation("Ajánló chat modell felszabadítva.");
        }

        private void EnsureLoaded()
        {
            if (_weights != null && _context != null) return;

            if (!File.Exists(_modelPath))
                throw new FileNotFoundException($"Az ajánló chat modell nem található: {_modelPath}");

            _logger.LogInformation("Ajánló chat modell betöltése: {Model}", ModelName);

            _parameters = new ModelParams(_modelPath)
            {
                GpuLayerCount = _options.ChatGpuLayerCount,
                ContextSize = (uint)_options.ChatContextSize
            };

            _weights = LLamaWeights.LoadFromFile(_parameters);
            _context = _weights.CreateContext(_parameters);
        }
    }
}