using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using systembackend.Models;

namespace systembackend.Services.Recommendation
{
    public class RecommendationWarmupService : BackgroundService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly IEmbeddingProvider _provider;
        private readonly MovieVectorStore _store;
        private readonly RecommendationOptions _options;
        private readonly ILogger<RecommendationWarmupService> _logger;

        public RecommendationWarmupService(IServiceScopeFactory scopeFactory, IEmbeddingProvider provider,
            MovieVectorStore store, IOptions<RecommendationOptions> options, ILogger<RecommendationWarmupService> logger)
        {
            _scopeFactory = scopeFactory;
            _provider = provider;
            _store = store;
            _options = options.Value;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            if (!_options.Enabled) return;

            try { await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken); }
            catch (OperationCanceledException) { return; }

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await RefreshAsync(stoppingToken);
                }
                catch (OperationCanceledException) { break; }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Az ajánló vektorok frissítése sikertelen.");
                }

                try { await Task.Delay(TimeSpan.FromMinutes(Math.Max(1, _options.RefreshIntervalMinutes)), stoppingToken); }
                catch (OperationCanceledException) { break; }
            }
        }

        private async Task RefreshAsync(CancellationToken ct)
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<CinemaDbContext>();

            var movies = await db.Movies
                .AsNoTracking()
                .AsSplitQuery()
                .Select(m => new
                {
                    m.Id,
                    m.Title,
                    m.OriginalTitle,
                    m.MovieDescription,
                    Genres = m.Genres.Select(g => g.Type).OrderBy(n => n).ToList(),
                    Directors = m.Credits.Where(c => c.Occupation.Title == "Rendező")
                        .Select(c => c.Personal.FullName).OrderBy(n => n).Take(2).ToList(),
                    Actors = m.Credits.Where(c => c.Occupation.Title == "Színész")
                        .Select(c => c.Personal.FullName).OrderBy(n => n).Take(5).ToList()
                })
                .ToListAsync(ct);

            var genres = await db.Genres.AsNoTracking().Select(g => new { g.Id, g.Type }).ToListAsync(ct);

            var work = new List<(string Key, string Hash, string Text)>();

            foreach (var m in movies)
            {
                var text = MovieEmbeddingText.Build(m.Title, m.OriginalTitle, m.Genres, m.MovieDescription, m.Directors, m.Actors);
                var key = $"movie-{m.Id}";
                var hash = MovieVectorStore.ComputeHash(_provider.ModelName, text);
                if (!_store.IsCurrent(key, hash)) work.Add((key, hash, text));
            }

            foreach (var g in genres)
            {
                var text = MovieEmbeddingText.ForGenre(g.Type);
                var key = $"genre-{g.Id}";
                var hash = MovieVectorStore.ComputeHash(_provider.ModelName, text);
                if (!_store.IsCurrent(key, hash)) work.Add((key, hash, text));
            }

            if (work.Count == 0) return;

            _logger.LogInformation("Ajánló: {Count} vektor számolása indul.", work.Count);

            var done = 0;
            try
            {
                foreach (var (key, hash, text) in work)
                {
                    ct.ThrowIfCancellationRequested();
                    try
                    {
                        var vector = await _provider.EmbedAsync(text, ct);
                        await _store.SetAsync(key, hash, vector, ct);
                        done++;
                    }
                    catch (OperationCanceledException) { throw; }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Vektor számolása sikertelen: {Key}", key);
                    }
                }
            }
            finally
            {
                _provider.Unload();
            }

            _logger.LogInformation("Ajánló: {Done}/{Total} vektor kész.", done, work.Count);
        }
    }
}