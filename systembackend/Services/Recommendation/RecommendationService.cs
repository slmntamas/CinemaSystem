using System.Diagnostics;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using systembackend.DTOs;
using systembackend.Models;

namespace systembackend.Services.Recommendation
{
    public readonly record struct RecommendationResult(List<RecommendationDto> Items, bool Pending);

    public class RecommendationService
    {
        private const string ImageBaseUrl = "https://image.tmdb.org/t/p/w500";
        private const int ModelEntryMaxHours = 24;
        private const int FallbackCacheMinutes = 1;
        private const int BookedInPromptMax = 10;
        private const int MinLikedScore = 6;
        private const int AssumedLikedScore = 7;

        private sealed record ModelEntry(List<RecommendationDto> Items, DateTime CreatedUtc);
        private sealed record FallbackEntry(List<RecommendationDto> Items, bool NeedsModel);

        private readonly CinemaDbContext _context;
        private readonly MovieVectorStore _store;
        private readonly IChatProvider _chat;
        private readonly RecommendationQueue _queue;
        private readonly IMemoryCache _cache;
        private readonly RecommendationOptions _options;
        private readonly ILogger<RecommendationService> _logger;

        private sealed class Candidate
        {
            public int Id { get; set; }
            public int TmdbId { get; set; }
            public string Title { get; set; } = "";
            public string? OriginalTitle { get; set; }
            public string? Description { get; set; }
            public string? PosterUrl { get; set; }
            public DateOnly? ReleaseDate { get; set; }
            public int Duration { get; set; }
            public decimal? Vote { get; set; }
            public int AgeRating { get; set; }
            public bool IsAdultOnly { get; set; }
            public int Upcoming { get; set; }
            public List<string> Genres { get; set; } = new();
            public string Status { get; set; } = "";
        }

        private sealed record LikedFilm(string Title, float[]? Vector);

        private sealed class Prepared
        {
            public List<RecommendationDto> Fallback { get; set; } = new();
            public bool NeedsModel { get; set; }
            public int? Age { get; set; }
            public List<string> LikedGenres { get; set; } = new();
            public List<PromptBooked> Booked { get; set; } = new();
            public List<Candidate> ModelCandidates { get; set; } = new();
            public List<LikedFilm> LikedFilms { get; set; } = new();
        }

        public RecommendationService(CinemaDbContext context, MovieVectorStore store, IChatProvider chat,
            RecommendationQueue queue, IMemoryCache cache, IOptions<RecommendationOptions> options,
            ILogger<RecommendationService> logger)
        {
            _context = context;
            _store = store;
            _chat = chat;
            _queue = queue;
            _cache = cache;
            _options = options.Value;
            _logger = logger;
        }

        private static string ModelKey(int userId) => $"rec:{userId}";
        private static string FallbackKey(int userId) => $"recfb:{userId}";
        private static string FailKey(int userId) => $"recfail:{userId}";

        private bool IsFailed(int userId) => _cache.TryGetValue(FailKey(userId), out object? failed) && failed != null;

        public void Invalidate(int userId)
        {
            _queue.Bump(userId);
            _cache.Remove(ModelKey(userId));
            _cache.Remove(FallbackKey(userId));
            _cache.Remove(FailKey(userId));

            if (_options.Enabled && _options.ChatEnabled)
                _queue.Enqueue(userId);
        }

        public async Task<RecommendationResult> GetForUserAsync(int userId, int count, CancellationToken ct)
        {
            if (!_options.Enabled) return new RecommendationResult(new List<RecommendationDto>(), false);

            var take = Math.Clamp(count <= 0 ? _options.DefaultCount : count, 1, _options.MaxCount);

            if (_cache.TryGetValue(ModelKey(userId), out ModelEntry? done) && done != null)
            {
                if (DateTime.UtcNow - done.CreatedUtc > TimeSpan.FromMinutes(Math.Max(1, _options.ResultCacheMinutes)))
                    _queue.Enqueue(userId);

                return new RecommendationResult(done.Items.Take(take).ToList(), false);
            }

            if (!_cache.TryGetValue(FallbackKey(userId), out FallbackEntry? fallback) || fallback == null)
            {
                var prepared = await PrepareAsync(userId, ct);
                if (prepared == null) return new RecommendationResult(new List<RecommendationDto>(), false);

                fallback = new FallbackEntry(prepared.Fallback, prepared.NeedsModel);
                _cache.Set(FallbackKey(userId), fallback, TimeSpan.FromMinutes(FallbackCacheMinutes));
            }

            var pending = false;
            if (fallback.NeedsModel && !IsFailed(userId))
            {
                _queue.Enqueue(userId);
                pending = true;
            }

            return new RecommendationResult(fallback.Items.Take(take).ToList(), pending);
        }

        public async Task RefineAsync(int userId, CancellationToken ct)
        {
            if (!_options.Enabled || !_options.ChatEnabled) return;

            if (_cache.TryGetValue(ModelKey(userId), out ModelEntry? existing) && existing != null
                && DateTime.UtcNow - existing.CreatedUtc < TimeSpan.FromMinutes(Math.Max(1, _options.ResultCacheMinutes)))
                return;

            var version = _queue.Version(userId);

            try
            {
                var prepared = await PrepareAsync(userId, ct);
                if (prepared == null || !prepared.NeedsModel) return;

                var maxChars = Math.Max(2000, (_options.ChatContextSize - _options.ChatMaxTokens - 150) * 2);
                var prompt = RecommendationPrompt.Build(
                    prepared.Age,
                    prepared.LikedGenres,
                    prepared.Booked,
                    prepared.ModelCandidates
                        .Select(c => new PromptMovie(c.Id, c.Title, c.ReleaseDate?.Year, c.Genres, c.Description, c.Vote, c.Status))
                        .ToList(),
                    _options.PickCount,
                    _options.DescriptionLength,
                    maxChars);

                var sw = Stopwatch.StartNew();
                _logger.LogDebug("Ajánló ({UserId}) prompt:\n{System}\n---\n{User}", userId, prompt.System, prompt.User);
                var raw = await _chat.CompleteAsync(prompt.System, prompt.User, ct);
                _logger.LogDebug("Ajánló ({UserId}) nyers válasz: {Raw}", userId, raw);

                var picks = RecommendationPrompt.Parse(raw, prompt.OfferedIds, _options.PickCount);
                if (picks.Count == 0)
                    throw new InvalidOperationException("A modell válasza nem tartalmaz érvényes ajánlást.");

                if (_queue.Version(userId) != version)
                {
                    _logger.LogInformation("Ajánló ({UserId}): az eredmény elavult, eldobva.", userId);
                    return;
                }

                var byId = prepared.ModelCandidates.ToDictionary(c => c.Id);
                var likedSet = new HashSet<string>(prepared.LikedGenres, StringComparer.OrdinalIgnoreCase);

                var items = new List<RecommendationDto>();
                foreach (var p in picks)
                {
                    var candidate = byId[p.Id];
                    var otherTitles = prepared.ModelCandidates.Where(x => x.Id != candidate.Id).Select(x => x.Title);
                    var reason = await GenerateReasonAsync(userId, candidate, prepared, likedSet, ct);

                    if (reason != null)
                    {
                        var problem = RecommendationPrompt.CheckReason(reason, candidate.Title, prepared.Booked, otherTitles);
                        if (problem != null)
                        {
                            _logger.LogInformation(
                                "Ajánló ({UserId}): a(z) {MovieId} indoklása elutasítva ({Problem}), a tartalék indoklás kerül a helyére. Eredeti: {Reason}",
                                userId, candidate.Id, problem, reason);
                            reason = null;
                        }
                    }

                    items.Add(ToDto(candidate, reason != null
                        ? RecommendationPrompt.FixArticles(reason)
                        : FallbackReason(candidate, likedSet, prepared.LikedFilms)));
                }

                if (_queue.Version(userId) != version)
                {
                    _logger.LogInformation("Ajánló ({UserId}): az eredmény elavult, eldobva.", userId);
                    return;
                }

                if (items.Count < _options.PickCount)
                {
                    var used = picks.Select(p => p.Id).ToHashSet();

                    foreach (var c in prepared.ModelCandidates)
                    {
                        if (items.Count >= _options.PickCount) break;
                        if (used.Add(c.Id))
                            items.Add(ToDto(c, FallbackReason(c, likedSet, prepared.LikedFilms)));
                    }
                }

                _cache.Set(ModelKey(userId), new ModelEntry(items, DateTime.UtcNow), TimeSpan.FromHours(ModelEntryMaxHours));

                _logger.LogInformation(
                    "Ajánló ({UserId}): {Count} film kiválasztva {Candidates} jelöltből, {Ms} ms.",
                    userId, items.Count, prompt.OfferedIds.Count, sw.ElapsedMilliseconds);
            }
            catch (OperationCanceledException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Ajánló ({UserId}): a modell ajánlás sikertelen, a gyors lista marad.", userId);
                _cache.Set(FailKey(userId), true, TimeSpan.FromMinutes(Math.Max(1, _options.ChatRetryMinutes)));
            }
        }

        private async Task<Prepared?> PrepareAsync(int userId, CancellationToken ct)
        {
            var now = DateTime.Now;
            var today = DateOnly.FromDateTime(now);

            var user = await _context.Users
                .AsNoTracking()
                .Where(u => u.Id == userId)
                .Select(u => new
                {
                    BirthDate = u.UserProfile == null ? (DateOnly?)null : u.UserProfile.BirthDate,
                    Genres = u.Genres.Select(g => new { g.Id, g.Type }).ToList()
                })
                .FirstOrDefaultAsync(ct);

            if (user == null) return null;

            var rows = await _context.Movies
                .AsNoTracking()
                .Where(m => m.IsActive == true)
                .Select(m => new Candidate
                {
                    Id = m.Id,
                    TmdbId = m.TmdbId,
                    Title = m.Title,
                    OriginalTitle = m.OriginalTitle,
                    Description = m.MovieDescription,
                    PosterUrl = m.PosterUrl,
                    ReleaseDate = m.ReleaseDate,
                    Duration = m.DurationMinutes,
                    Vote = m.VoteAverage,
                    AgeRating = m.AgeRating,
                    IsAdultOnly = m.IsAdultOnly,
                    Status = m.ShowStatus,
                    Upcoming = m.Screenings.Count(s => s.StartTime > now && s.IsPublished),
                    Genres = m.Genres.Select(g => g.Type).ToList()
                })
                .ToListAsync(ct);

            var candidates = new List<Candidate>();
            foreach (var c in rows)
            {
                var visible = c.Status == MovieShowStatus.ComingSoon
                              || (c.Status == MovieShowStatus.NowShowing && c.Upcoming > 0);
                if (visible && IsAllowed(user.BirthDate, c.AgeRating, today))
                    candidates.Add(c);
            }

            var bookings = await _context.Bookings
                .AsNoTracking()
                .Where(b => b.UserId == userId && b.BookingStatus == "Paid"
                            && b.Screening != null && b.Screening.MovieId != null)
                .Select(b => new { MovieId = b.Screening!.MovieId!.Value, b.Screening.StartTime })
                .ToListAsync(ct);

            var history = bookings
                .GroupBy(b => b.MovieId)
                .Select(g => new { MovieId = g.Key, Last = g.Max(x => x.StartTime), Watched = g.Any(x => x.StartTime <= now) })
                .OrderByDescending(h => h.Last)
                .ToList();

            var scores = await _context.Ratings
                .AsNoTracking()
                .Where(r => r.UserId == userId && r.MovieId != null)
                .Select(r => new { MovieId = r.MovieId!.Value, r.Score })
                .ToDictionaryAsync(r => r.MovieId, r => r.Score, ct);

            var historyIds = history.Select(h => h.MovieId).ToList();

            var likedHistory = history
                .Select(h => new
                {
                    h.MovieId,
                    h.Last,
                    h.Watched,
                    Score = scores.TryGetValue(h.MovieId, out var s) ? (int?)s : null
                })
                .Where(h => h.Score == null || h.Score >= MinLikedScore)
                .OrderByDescending(h => h.Score ?? AssumedLikedScore)
                .ThenByDescending(h => h.Last)
                .ToList();
            var likedHistoryIds = likedHistory.Select(h => h.MovieId).ToList();

            if (_options.ExcludeBookedMovies)
            {
                var bookedIds = historyIds.ToHashSet();
                candidates = candidates.Where(c => !bookedIds.Contains(c.Id)).ToList();
            }

            var liked = user.Genres.Select(g => g.Type).ToList();
            var likedSet = new HashSet<string>(liked, StringComparer.OrdinalIgnoreCase);

            var prepared = new Prepared
            {
                Age = user.BirthDate == null ? null : AgeOf(user.BirthDate.Value, today),
                LikedGenres = liked
            };

            if (liked.Count == 0 && likedHistoryIds.Count == 0)
            {
                var byVote = candidates
                    .OrderByDescending(c => c.Vote ?? 0m)
                    .ThenBy(c => c.Title)
                    .ToList();

                prepared.Fallback = byVote
                    .Take(_options.MaxCount)
                    .Select(c => ToDto(c, FallbackReason(c, likedSet, prepared.LikedFilms)))
                    .ToList();
                prepared.ModelCandidates = byVote.Take(Math.Max(1, _options.CandidateCount)).ToList();
                prepared.NeedsModel = _options.ChatEnabled && prepared.ModelCandidates.Count > 0;
                return prepared;
            }

            var bookedRows = await _context.Movies
                .AsNoTracking()
                .Where(m => likedHistoryIds.Contains(m.Id))
                .Select(m => new { m.Id, m.Title, m.MovieDescription, Genres = m.Genres.Select(g => g.Type).ToList() })
                .ToListAsync(ct);
            var bookedById = bookedRows.ToDictionary(m => m.Id);

            prepared.LikedFilms = likedHistory
                .Where(h => h.Watched && bookedById.ContainsKey(h.MovieId))
                .Select(h => new LikedFilm(bookedById[h.MovieId].Title, _store.Get($"movie-{h.MovieId}")))
                .ToList();

            prepared.Booked = likedHistory
                .Where(h => bookedById.ContainsKey(h.MovieId))
                .Take(BookedInPromptMax)
                .Select(h => new PromptBooked(
                    bookedById[h.MovieId].Title,
                    bookedById[h.MovieId].Genres,
                    bookedById[h.MovieId].MovieDescription,
                    h.Score,
                    h.Watched))
                .ToList();

            var sources = new List<float[]>();
            foreach (var g in user.Genres)
            {
                var v = _store.Get($"genre-{g.Id}");
                if (v != null) sources.Add(v);
            }
            foreach (var id in likedHistoryIds)
            {
                var v = _store.Get($"movie-{id}");
                if (v != null) sources.Add(v);
            }

            List<Candidate> ranked;
            if (sources.Count > 0)
            {
                var taste = new float[sources[0].Length];
                foreach (var s in sources)
                {
                    if (s.Length != taste.Length) continue;
                    for (var i = 0; i < taste.Length; i++) taste[i] += s[i];
                }
                Normalize(taste);

                ranked = candidates
                    .OrderByDescending(c =>
                    {
                        var cv = _store.Get($"movie-{c.Id}");
                        return cv != null && cv.Length == taste.Length ? Dot(taste, cv) : double.NegativeInfinity;
                    })
                    .ThenBy(c => c.Title)
                    .ToList();
            }
            else
            {
                ranked = candidates
                    .OrderByDescending(c => c.Genres.Count(likedSet.Contains))
                    .ThenByDescending(c => c.Vote ?? 0m)
                    .ThenBy(c => c.Title)
                    .ToList();
            }

            prepared.ModelCandidates = ranked.Take(Math.Max(1, _options.CandidateCount)).ToList();
            prepared.Fallback = ranked
                .Take(_options.MaxCount)
                .Select(c => ToDto(c, FallbackReason(c, likedSet, prepared.LikedFilms)))
                .ToList();
            prepared.NeedsModel = _options.ChatEnabled && prepared.ModelCandidates.Count > 0;

            return prepared;
        }

        private async Task<string?> GenerateReasonAsync(int userId, Candidate c, Prepared prepared,
            HashSet<string> likedSet, CancellationToken ct)
        {
            var sharedGenre = c.Genres.FirstOrDefault(likedSet.Contains);
            var (similar, similarity) = MostSimilarLiked(c, prepared.LikedFilms);

            var prompt = RecommendationPrompt.BuildReason(
                prepared.LikedGenres,
                prepared.Booked,
                new PromptMovie(c.Id, c.Title, c.ReleaseDate?.Year, c.Genres, c.Description, c.Vote, c.Status),
                sharedGenre,
                similar?.Title,
                _options.DescriptionLength);

            try
            {
                _logger.LogDebug("Ajánló ({UserId}) indoklás prompt a(z) {MovieId} filmhez (hasonlóság: {Similarity:0.000}):\n{User}",
                    userId, c.Id, similarity, prompt.User);
                var raw = await _chat.CompleteAsync(prompt.System, prompt.User, ct);
                _logger.LogDebug("Ajánló ({UserId}) indoklás a(z) {MovieId} filmhez: {Raw}", userId, c.Id, raw);
                return RecommendationPrompt.CleanReason(raw);
            }
            catch (OperationCanceledException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Ajánló ({UserId}): a(z) {MovieId} indoklása nem készült el, a tartalék indoklás kerül a helyére.",
                    userId, c.Id);
                return null;
            }
        }

        private (LikedFilm? Film, double Score) MostSimilarLiked(Candidate c, IReadOnlyList<LikedFilm> likedFilms)
        {
            var cv = _store.Get($"movie-{c.Id}");
            if (cv == null) return (null, double.NegativeInfinity);

            LikedFilm? best = null;
            var bestScore = double.NegativeInfinity;
            foreach (var f in likedFilms)
            {
                if (f.Vector == null || f.Vector.Length != cv.Length) continue;
                var score = Dot(cv, f.Vector);
                if (score > bestScore)
                {
                    bestScore = score;
                    best = f;
                }
            }

            return (best, bestScore);
        }

        private string FallbackReason(Candidate c, HashSet<string> likedGenres, IReadOnlyList<LikedFilm> likedFilms)
        {
            var genre = c.Genres.FirstOrDefault(likedGenres.Contains);
            if (genre != null) return $"Kedvenc műfajod: {genre}";

            var (best, _) = MostSimilarLiked(c, likedFilms);
            if (best != null) return $"Hasonló, mint: {best.Title}";

            if (c.Vote is > 0) return $"TMDB-értékelés: {c.Vote.Value.ToString("0.0", CultureInfo.InvariantCulture)}";

            return c.Status == MovieShowStatus.NowShowing ? "Most műsoron" : "Hamarosan a mozikban";
        }

        private static RecommendationDto ToDto(Candidate c, string? reason) => new()
        {
            Id = c.Id,
            TmdbId = c.TmdbId,
            Title = c.Title,
            OriginalTitle = c.OriginalTitle ?? "",
            MovieDescription = c.Description,
            PosterUrl = string.IsNullOrEmpty(c.PosterUrl)
                ? ""
                : (c.PosterUrl.StartsWith("http") ? c.PosterUrl : ImageBaseUrl + c.PosterUrl),
            ReleaseDate = c.ReleaseDate ?? DateOnly.FromDateTime(DateTime.Now),
            DurationMinutes = c.Duration,
            VoteAverage = c.Vote ?? 0m,
            AgeRating = c.AgeRating,
            IsAdultOnly = c.IsAdultOnly,
            UpcomingScreeningCount = c.Upcoming,
            IsActive = true,
            ShowStatus = c.Status,
            GenreNames = c.Genres,
            Reason = reason
        };

        private static int AgeOf(DateOnly birthDate, DateOnly day)
        {
            var age = day.Year - birthDate.Year;
            if (birthDate > day.AddYears(-age)) age--;
            return age;
        }

        private static bool IsAllowed(DateOnly? birthDate, int ageRating, DateOnly day)
        {
            if (ageRating < 0) return false;
            if (ageRating == 0 || birthDate == null) return true;
            return AgeOf(birthDate.Value, day) >= ageRating;
        }

        private static double Dot(float[] a, float[] b)
        {
            double sum = 0;
            var n = Math.Min(a.Length, b.Length);
            for (var i = 0; i < n; i++) sum += a[i] * b[i];
            return sum;
        }

        private static void Normalize(float[] v)
        {
            double sum = 0;
            foreach (var x in v) sum += x * x;
            var norm = (float)Math.Sqrt(sum);
            if (norm <= 0) return;
            for (var i = 0; i < v.Length; i++) v[i] /= norm;
        }
    }
}