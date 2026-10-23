using systembackend.DTOs;
using systembackend.Models;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace systembackend.Services
{
    public class TmdbService
    {
        private const string PosterBase = "https://image.tmdb.org/t/p/w500";
        private const string BackdropBase = "https://image.tmdb.org/t/p/original";

        private static readonly Dictionary<string, int> CertificationMap = new(StringComparer.OrdinalIgnoreCase)
        {
            ["KN"] = 0,
            ["G"] = 0,
            ["U"] = 0,
            ["TP"] = 0,
            ["ALL"] = 0,
            ["PG"] = 6,
            ["PG-13"] = 12,
            ["12A"] = 12,
            ["R"] = 16,
            ["NC-17"] = 18
        };

        private readonly CinemaDbContext _context;
        private readonly IConfiguration _config;
        private readonly HttpClient _httpClient;

        public TmdbService(CinemaDbContext context, IConfiguration config, HttpClient httpClient)
        {
            _context = context;
            _config = config;
            _httpClient = httpClient;
        }

        // ---------- JSON segédek (hiányzó mezőnél nem dobnak kivételt) ----------

        private static string? Str(JsonElement e, string name) =>
            e.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String ? p.GetString() : null;

        private static int Int(JsonElement e, string name) =>
            e.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Number && p.TryGetInt32(out var v) ? v : 0;

        private static double Dbl(JsonElement e, string name) =>
            e.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Number ? p.GetDouble() : 0;

        private static bool HasItems(JsonElement e, string name) =>
            e.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Array && p.GetArrayLength() > 0;

        private static bool HasJob(JsonElement crew, string job) =>
            crew.EnumerateArray().Any(c => Str(c, "job") == job);

        // ---------- Korhatár ----------

        private static string? PickCertification(JsonElement results, string country)
        {
            foreach (var r in results.EnumerateArray())
            {
                if (Str(r, "iso_3166_1") != country) continue;
                if (!r.TryGetProperty("release_dates", out var dates) || dates.ValueKind != JsonValueKind.Array) continue;

                foreach (var d in dates.EnumerateArray())
                {
                    var cert = Str(d, "certification");
                    if (!string.IsNullOrWhiteSpace(cert)) return cert.Trim();
                }
            }
            return null;
        }

        private static int? MapCertification(string cert)
        {
            if (CertificationMap.TryGetValue(cert, out var mapped)) return mapped;

            var digits = new string(cert.Where(char.IsDigit).ToArray());
            if (!int.TryParse(digits, out var n)) return null;

            // Magyar kategóriára felfelé kerekítve
            if (n <= 0) return 0;
            if (n <= 6) return 6;
            if (n <= 12) return 12;
            if (n <= 16) return 16;
            return 18;
        }

        // HU, ennek hiányában US; ha nincs értelmezhető adat: -1 (ismeretlen)
        public static int ParseAgeRating(JsonElement root)
        {
            if (!root.TryGetProperty("release_dates", out var rd)
                || !rd.TryGetProperty("results", out var results)
                || results.ValueKind != JsonValueKind.Array) return -1;

            foreach (var country in new[] { "HU", "US" })
            {
                var cert = PickCertification(results, country);
                if (cert == null) continue;

                var value = MapCertification(cert);
                if (value != null) return value.Value;
            }
            return -1;
        }

        // ---------- Közös részek az importhoz és a szinkronhoz ----------

        private async Task<JsonDocument?> FetchMovieAsync(int tmdbId)
        {
            var url = $"{_config["TmdbSettings:BaseUrl"]}movie/{tmdbId}?api_key={_config["TmdbSettings:ApiKey"]}&language=hu-HU&append_to_response=credits,release_dates,external_ids";
            var response = await _httpClient.GetAsync(url);
            if (!response.IsSuccessStatusCode) return null;

            return JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        }

        private async Task<int> ResolveLanguageIdAsync(JsonElement root)
        {
            var isoCode = Str(root, "original_language") ?? "en";
            var dbLang = await _context.Languages.FirstOrDefaultAsync(l => l.IsoCode == isoCode)
                         ?? new Language { IsoCode = isoCode, Name = isoCode.ToUpper() };

            if (dbLang.Id == 0)
            {
                _context.Languages.Add(dbLang);
                await _context.SaveChangesAsync();
            }
            return dbLang.Id;
        }

        private async Task<int?> ResolveStudioIdAsync(JsonElement root)
        {
            if (!HasItems(root, "production_companies")) return null;

            var first = root.GetProperty("production_companies").EnumerateArray().First();
            var tmdbStudioId = Int(first, "id");
            var dbStudio = await _context.Studios.FirstOrDefaultAsync(s => s.TmdbStudioId == tmdbStudioId)
                           ?? new Studio { TmdbStudioId = tmdbStudioId, Name = Str(first, "name") ?? "N/A" };

            if (dbStudio.Id == 0)
            {
                _context.Studios.Add(dbStudio);
                await _context.SaveChangesAsync();
            }
            return dbStudio.Id;
        }

        private async Task<List<Genre>> ResolveGenresAsync(JsonElement root)
        {
            var genres = new List<Genre>();
            if (!HasItems(root, "genres")) return genres;

            foreach (var g in root.GetProperty("genres").EnumerateArray())
            {
                var gId = Int(g, "id");
                var dbGenre = await _context.Genres.FirstOrDefaultAsync(x => x.TmdbGenreId == gId);

                if (dbGenre == null)
                {
                    dbGenre = new Genre { TmdbGenreId = gId, Type = Str(g, "name") ?? "" };
                    _context.Genres.Add(dbGenre);
                    await _context.SaveChangesAsync();
                }
                genres.Add(dbGenre);
            }
            return genres;
        }

        // Szereplők (első 10), producerek és rendezők mentése, csak a kért csoportokra
        private async Task AddCreditsAsync(int movieId, JsonElement credits, bool actors, bool producers, bool directors)
        {
            if (actors && HasItems(credits, "cast"))
            {
                var occ = await GetOrCreateOccupation("Színész");
                foreach (var person in credits.GetProperty("cast").EnumerateArray().Take(10))
                    await AddCredit(movieId, person, occ.Id);
            }

            if ((producers || directors) && HasItems(credits, "crew"))
            {
                var crew = credits.GetProperty("crew");

                if (producers)
                {
                    var occ = await GetOrCreateOccupation("Producer");
                    foreach (var p in crew.EnumerateArray().Where(c => Str(c, "job") == "Producer").DistinctBy(c => Int(c, "id")))
                        await AddCredit(movieId, p, occ.Id);
                }

                if (directors)
                {
                    var occ = await GetOrCreateOccupation("Rendező");
                    foreach (var d in crew.EnumerateArray().Where(c => Str(c, "job") == "Director").DistinctBy(c => Int(c, "id")))
                        await AddCredit(movieId, d, occ.Id);
                }
            }

            await _context.SaveChangesAsync();
        }

        // ---------- Import ----------

        public async Task<Movie?> ImportMovieAsync(int tmdbId)
        {
            var existingMovie = await _context.Movies
                .Include(m => m.Genres)
                .FirstOrDefaultAsync(m => m.TmdbId == tmdbId);

            if (existingMovie != null) return existingMovie;

            using var doc = await FetchMovieAsync(tmdbId);
            if (doc == null) return null;
            var root = doc.RootElement;

            string? imdbId = root.TryGetProperty("external_ids", out var ext) ? Str(ext, "imdb_id") : null;
            var poster = Str(root, "poster_path");
            var backdrop = Str(root, "backdrop_path");

            var newMovie = new Movie
            {
                TmdbId = Int(root, "id"),
                ImdbId = string.IsNullOrWhiteSpace(imdbId) ? null : imdbId,
                Title = Str(root, "title") ?? "",
                OriginalTitle = Str(root, "original_title") ?? "",
                MovieDescription = Str(root, "overview"),
                AgeRating = ParseAgeRating(root),
                ReleaseDate = DateOnly.TryParse(Str(root, "release_date"), out var rd) ? rd : DateOnly.FromDateTime(DateTime.Now),
                DurationMinutes = Int(root, "runtime"),
                PosterUrl = string.IsNullOrWhiteSpace(poster) ? null : PosterBase + poster,
                BackdropUrl = string.IsNullOrWhiteSpace(backdrop) ? null : BackdropBase + backdrop,
                VoteAverage = (decimal)Math.Min(Dbl(root, "vote_average"), 9.99),
                VoteCount = Int(root, "vote_count"),
                Popularity = (decimal)Dbl(root, "popularity"),
                OriginalLanguageId = await ResolveLanguageIdAsync(root),
                StudioId = await ResolveStudioIdAsync(root),
                IsActive = false,
                InternalNote = MovieShowStatus.Draft,
                Genres = await ResolveGenresAsync(root),
                CreatedAt = DateTime.Now,
                UpdatedAt = DateTime.Now
            };

            _context.Movies.Add(newMovie);
            await _context.SaveChangesAsync();

            if (root.TryGetProperty("credits", out var credits))
                await AddCreditsAsync(newMovie.Id, credits, true, true, true);

            return newMovie;
        }

        // ---------- Szinkron: csak a hiányzó adatokat pótolja ----------

        public async Task<MovieSyncResult?> SyncMovieAsync(int movieId)
        {
            var movie = await _context.Movies.Include(m => m.Genres).FirstOrDefaultAsync(m => m.Id == movieId);
            if (movie == null) return null;

            var result = new MovieSyncResult();

            JsonDocument? doc;
            try
            {
                doc = await FetchMovieAsync(movie.TmdbId);
            }
            catch (Exception ex)
            {
                result.Error = $"A TMDB nem érhető el: {ex.Message}";
                return result;
            }

            if (doc == null)
            {
                result.Error = "A film nem kérhető le a TMDB-ről.";
                return result;
            }

            using var _ = doc;
            var root = doc.RootElement;

            void Fill(string label, bool needed, bool available, Action apply)
            {
                if (!needed) return;
                if (available) { apply(); result.Filled.Add(label); }
                else result.Unavailable.Add(label);
            }

            string? imdb = root.TryGetProperty("external_ids", out var ext) ? Str(ext, "imdb_id") : null;
            var title = Str(root, "title");
            var originalTitle = Str(root, "original_title");
            var overview = Str(root, "overview");
            var poster = Str(root, "poster_path");
            var backdrop = Str(root, "backdrop_path");
            var runtime = Int(root, "runtime");

            Fill("IMDb azonosító", string.IsNullOrWhiteSpace(movie.ImdbId), !string.IsNullOrWhiteSpace(imdb),
                () => movie.ImdbId = imdb);
            Fill("Cím", string.IsNullOrWhiteSpace(movie.Title), !string.IsNullOrWhiteSpace(title),
                () => movie.Title = title!);
            Fill("Eredeti cím", string.IsNullOrWhiteSpace(movie.OriginalTitle), !string.IsNullOrWhiteSpace(originalTitle),
                () => movie.OriginalTitle = originalTitle);
            Fill("Leírás", string.IsNullOrWhiteSpace(movie.MovieDescription), !string.IsNullOrWhiteSpace(overview),
                () => movie.MovieDescription = overview);
            Fill("Poszter", string.IsNullOrWhiteSpace(movie.PosterUrl) || movie.PosterUrl == PosterBase, !string.IsNullOrWhiteSpace(poster),
                () => movie.PosterUrl = PosterBase + poster);
            Fill("Háttérkép", string.IsNullOrWhiteSpace(movie.BackdropUrl) || movie.BackdropUrl == BackdropBase, !string.IsNullOrWhiteSpace(backdrop),
                () => movie.BackdropUrl = BackdropBase + backdrop);
            Fill("Hossz", movie.DurationMinutes <= 0, runtime > 0,
                () => movie.DurationMinutes = runtime);
            Fill("Értékelés", (movie.VoteCount ?? 0) <= 0, Int(root, "vote_count") > 0, () =>
            {
                movie.VoteAverage = (decimal)Math.Min(Dbl(root, "vote_average"), 9.99);
                movie.VoteCount = Int(root, "vote_count");
                movie.Popularity = (decimal)Dbl(root, "popularity");
            });

            if (movie.OriginalLanguageId == null)
            {
                movie.OriginalLanguageId = await ResolveLanguageIdAsync(root);
                result.Filled.Add("Nyelv");
            }

            if (movie.StudioId == null)
            {
                var studioId = await ResolveStudioIdAsync(root);
                if (studioId != null) { movie.StudioId = studioId; result.Filled.Add("Stúdió"); }
                else result.Unavailable.Add("Stúdió");
            }

            if (movie.Genres.Count == 0)
            {
                var genres = await ResolveGenresAsync(root);
                if (genres.Count > 0)
                {
                    foreach (var g in genres) movie.Genres.Add(g);
                    result.Filled.Add("Műfaj");
                }
                else result.Unavailable.Add("Műfaj");
            }

            if (movie.AgeRating <= 0)
            {
                var parsed = ParseAgeRating(root);
                if (parsed >= 0)
                {
                    if (parsed != movie.AgeRating) result.Filled.Add("Korhatár");
                    movie.AgeRating = parsed;
                }
                else
                {
                    movie.AgeRating = -1;
                    result.Unavailable.Add("Korhatár (a TMDB-n nincs besorolás)");
                }
            }

            await _context.SaveChangesAsync();

            // Stáb
            var titles = await _context.Credits
                .Where(c => c.MovieId == movieId)
                .Select(c => c.Occupation.Title)
                .ToListAsync();

            var hasCredits = root.TryGetProperty("credits", out var credits);
            var hasCast = hasCredits && HasItems(credits, "cast");
            var crew = hasCredits && HasItems(credits, "crew") ? credits.GetProperty("crew") : default;
            var hasCrew = crew.ValueKind == JsonValueKind.Array;

            var needActors = !titles.Contains("Színész");
            var needProducers = !titles.Contains("Producer");
            var needDirectors = !titles.Contains("Rendező");

            var canActors = needActors && hasCast;
            var canProducers = needProducers && hasCrew && HasJob(crew, "Producer");
            var canDirectors = needDirectors && hasCrew && HasJob(crew, "Director");

            if (needActors) (canActors ? result.Filled : result.Unavailable).Add("Szereplők");
            if (needProducers) (canProducers ? result.Filled : result.Unavailable).Add("Producerek");
            if (needDirectors) (canDirectors ? result.Filled : result.Unavailable).Add("Rendező");

            if (canActors || canProducers || canDirectors)
                await AddCreditsAsync(movieId, credits, canActors, canProducers, canDirectors);

            result.Success = true;
            return result;
        }

        // ---------- Segédfüggvények ----------

        private async Task<Occupation> GetOrCreateOccupation(string title)
        {
            var occ = await _context.Occupations.FirstOrDefaultAsync(o => o.Title == title);
            if (occ == null)
            {
                occ = new Occupation { Title = title };
                _context.Occupations.Add(occ);
                await _context.SaveChangesAsync();
            }
            return occ;
        }

        private async Task AddCredit(int movieId, JsonElement personJson, int occupationId)
        {
            int tmdbPersonId = Int(personJson, "id");
            string name = Str(personJson, "name") ?? "";

            var dbPerson = await _context.Personals.FirstOrDefaultAsync(p => p.TmdbPersonalId == tmdbPersonId);
            if (dbPerson == null)
            {
                dbPerson = new Personal { FullName = name, TmdbPersonalId = tmdbPersonId };
                _context.Personals.Add(dbPerson);
                await _context.SaveChangesAsync();
            }

            var existingCredit = await _context.Credits.AnyAsync(c => c.MovieId == movieId && c.PersonalId == dbPerson.Id && c.OccupationId == occupationId);
            if (!existingCredit)
            {
                _context.Credits.Add(new Credit { MovieId = movieId, PersonalId = dbPerson.Id, OccupationId = occupationId });
            }
        }

        public async Task<object?> SearchMoviesAsync(string query)
        {
            var apiKey = _config["TmdbSettings:ApiKey"];
            var baseUrl = _config["TmdbSettings:BaseUrl"];
            var url = $"{baseUrl}search/movie?api_key={apiKey}&query={Uri.EscapeDataString(query)}&language=hu-HU";

            var response = await _httpClient.GetAsync(url);
            if (!response.IsSuccessStatusCode) return null;

            var json = await response.Content.ReadAsStringAsync();
            return JsonSerializer.Deserialize<object>(json);
        }

        public async Task<JsonElement?> GetMovieDetailsAsync(int tmdbId)
        {
            try
            {
                var apiKey = _config["TmdbSettings:ApiKey"];
                var baseUrl = _config["TmdbSettings:BaseUrl"];
                var url = $"{baseUrl}movie/{tmdbId}?api_key={apiKey}&language=hu-HU&append_to_response=credits,release_dates,external_ids";

                var response = await _httpClient.GetAsync(url);
                if (!response.IsSuccessStatusCode) return null;

                var json = await response.Content.ReadAsStringAsync();
                return JsonSerializer.Deserialize<JsonElement>(json);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Hiba a részletek lekérésekor: {ex.Message}");
                return null;
            }
        }
    }
}