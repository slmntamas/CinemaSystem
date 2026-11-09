using System.Collections.Concurrent;
using System.Threading.Channels;

namespace systembackend.Services.Recommendation
{
    public class RecommendationQueue
    {
        private readonly Channel<int> _channel = Channel.CreateUnbounded<int>();
        private readonly ConcurrentDictionary<int, byte> _queued = new();
        private readonly ConcurrentDictionary<int, int> _versions = new();

        public bool Enqueue(int userId)
        {
            if (!_queued.TryAdd(userId, 0)) return false;
            _channel.Writer.TryWrite(userId);
            return true;
        }

        public async Task<int> DequeueAsync(CancellationToken ct)
        {
            var userId = await _channel.Reader.ReadAsync(ct);
            _queued.TryRemove(userId, out _);
            return userId;
        }

        public int Version(int userId) => _versions.TryGetValue(userId, out var v) ? v : 0;

        public void Bump(int userId) => _versions.AddOrUpdate(userId, 1, (_, v) => v + 1);
    }
}