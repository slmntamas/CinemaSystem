using Microsoft.Extensions.Options;

namespace systembackend.Services.Recommendation
{
    public class RecommendationRefiner : BackgroundService
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly RecommendationQueue _queue;
        private readonly RecommendationOptions _options;
        private readonly ILogger<RecommendationRefiner> _logger;

        public RecommendationRefiner(IServiceScopeFactory scopeFactory, RecommendationQueue queue,
            IOptions<RecommendationOptions> options, ILogger<RecommendationRefiner> logger)
        {
            _scopeFactory = scopeFactory;
            _queue = queue;
            _options = options.Value;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            if (!_options.Enabled || !_options.ChatEnabled) return;

            while (!stoppingToken.IsCancellationRequested)
            {
                int userId;
                try
                {
                    userId = await _queue.DequeueAsync(stoppingToken);
                }
                catch (OperationCanceledException)
                {
                    break;
                }

                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var service = scope.ServiceProvider.GetRequiredService<RecommendationService>();
                    await service.RefineAsync(userId, stoppingToken);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Az ajánló háttérfeladat hibája ({UserId}).", userId);
                }
            }
        }
    }
}