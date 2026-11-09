using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace systembackend.Services.Recommendation
{
    public class MovieVectorStore
    {
        private sealed class Entry
        {
            public string Hash { get; set; } = "";
            public float[] Vector { get; set; } = Array.Empty<float>();
        }

        private readonly ConcurrentDictionary<string, Entry> _items = new();
        private readonly string _directory;
        private readonly ILogger<MovieVectorStore> _logger;

        public MovieVectorStore(IOptions<RecommendationOptions> options, IHostEnvironment env, ILogger<MovieVectorStore> logger)
        {
            _logger = logger;
            var dir = options.Value.CacheDirectory;
            _directory = Path.IsPathRooted(dir) ? dir : Path.Combine(env.ContentRootPath, dir);
            Directory.CreateDirectory(_directory);
            Load();
        }

        public static string ComputeHash(string modelName, string text)
        {
            var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(modelName + "\n" + text));
            return Convert.ToHexString(bytes);
        }

        public float[]? Get(string key) =>
            _items.TryGetValue(key, out var e) ? e.Vector : null;

        public bool IsCurrent(string key, string hash) =>
            _items.TryGetValue(key, out var e) && e.Hash == hash;

        public async Task SetAsync(string key, string hash, float[] vector, CancellationToken ct = default)
        {
            var entry = new Entry { Hash = hash, Vector = vector };

            var path = Path.Combine(_directory, key + ".json");
            var tmp = path + ".tmp";
            await File.WriteAllTextAsync(tmp, JsonSerializer.Serialize(entry), ct);
            File.Move(tmp, path, overwrite: true);

            _items[key] = entry;
        }

        private void Load()
        {
            foreach (var file in Directory.EnumerateFiles(_directory, "*.json"))
            {
                try
                {
                    var entry = JsonSerializer.Deserialize<Entry>(File.ReadAllText(file));
                    if (entry != null && entry.Vector.Length > 0)
                        _items[Path.GetFileNameWithoutExtension(file)] = entry;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Sérült vektorfájl kihagyva: {File}", file);
                }
            }

            _logger.LogInformation("Ajánló vektorok betöltve: {Count}", _items.Count);
        }
    }
}