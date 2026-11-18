using systembackend.DTOs;
using systembackend.Models;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using System.Globalization;

namespace systembackend.Services
{
    public class TmdbService
    {
        private const string PosterBase = "https://image.tmdb.org/t/p/w500";
        private const string BackdropBase = "https://image.tmdb.org/t/p/original";
        private const string AdultOnlyCertification = "X";

        private static bool IsAdultOnly(string cert) =>
            string.Equals(cert, AdultOnlyCertification, StringComparison.OrdinalIgnoreCase);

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

        // Korhatár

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
        public static (int AgeRating, bool IsAdultOnly) ParseAgeRating(JsonElement root)
        {
            if (!root.TryGetProperty("release_dates", out var rd)
                || !rd.TryGetProperty("results", out var results)
                || results.ValueKind != JsonValueKind.Array) return (-1, false);

            foreach (var country in new[] { "HU", "US" })
            {
                var cert = PickCertification(results, country);
                if (cert == null) continue;

                if (IsAdultOnly(cert)) return (18, true);

                var value = MapCertification(cert);
                if (value != null) return (value.Value, false);
            }
            return (-1, false);
        }
        // Közös részek az importhoz és a szinkronhoz 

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

        // Szereplők (első 10), producerek és rendezők mentése
        private async Task AddCreditsAsync(int movieId, JsonElement credits, bool actors, bool producers, bool directors)
        {
            if (actors && HasItems(credits, "cast"))
            {
                var occ = await GetOrCreateOccupation("Színész");
                foreach (var person in credits.GetProperty("cast").EnumerateArray().DistinctBy(c => Int(c, "id")).Take(10))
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

        // Import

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
            var (ageRating, isAdultOnly) = ParseAgeRating(root);

            var newMovie = new Movie
            {
                TmdbId = Int(root, "id"),
                ImdbId = string.IsNullOrWhiteSpace(imdbId) ? null : imdbId,
                Title = Str(root, "title") ?? "",
                OriginalTitle = Str(root, "original_title") ?? "",
                MovieDescription = Str(root, "overview"),
                AgeRating = ageRating,
                IsAdultOnly = isAdultOnly,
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
                ShowStatus = MovieShowStatus.Draft,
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

        // Szinkron: előnézet és alkalmazás

        private static string? RawCertification(JsonElement root)
        {
            if (!root.TryGetProperty("release_dates", out var rd)
                || !rd.TryGetProperty("results", out var results)
                || results.ValueKind != JsonValueKind.Array) return null;

            foreach (var country in new[] { "HU", "US" })
            {
                var cert = PickCertification(results, country);
                if (cert != null && (IsAdultOnly(cert) || MapCertification(cert) != null)) return $"{country}: {cert}";
            }
            return null;
        }

        // A TMDB stáblistája csoportonként (szereplők: első 10)
        private static List<JsonElement> TheirPeople(JsonElement root, string group)
        {
            var list = new List<JsonElement>();
            if (!root.TryGetProperty("credits", out var credits)) return list;

            if (group == "actors")
            {
                if (HasItems(credits, "cast"))
                    list.AddRange(credits.GetProperty("cast").EnumerateArray().DistinctBy(c => Int(c, "id")).Take(10));
            }
            else if (HasItems(credits, "crew"))
            {
                var job = group == "directors" ? "Director" : "Producer";
                list.AddRange(credits.GetProperty("crew").EnumerateArray()
                    .Where(c => Str(c, "job") == job)
                    .DistinctBy(c => Int(c, "id")));
            }
            return list;
        }

        private static SyncField TextField(string key, string label, string group, string? current, string? tmdb)
        {
            var c = current?.Trim() ?? "";
            var t = tmdb?.Trim() ?? "";
            return new SyncField { Key = key, Label = label, Group = group, Current = c, Tmdb = t, Differs = t.Length > 0 && c != t };
        }

        private static SyncField PeopleField(string key, string label,
            List<(int? Id, string Name)> ours, List<(int Id, string Name)> theirs)
        {
            string OurKey((int? Id, string Name) p) => p.Id?.ToString() ?? "n:" + p.Name;

            var ourKeys = ours.Select(OurKey).ToHashSet();
            var theirKeys = theirs.Select(p => p.Id.ToString()).ToHashSet();

            var added = theirs.Where(p => !ourKeys.Contains(p.Id.ToString())).Select(p => p.Name).ToList();
            var removed = ours.Where(p => !theirKeys.Contains(OurKey(p))).Select(p => p.Name).ToList();

            return new SyncField
            {
                Key = key,
                Label = label,
                Group = "list",
                Current = string.Join(", ", ours.Select(p => p.Name)),
                Tmdb = string.Join(", ", theirs.Select(p => p.Name)),
                Added = added,
                Removed = removed,
                Differs = theirs.Count > 0 && (added.Count > 0 || removed.Count > 0)
            };
        }

        public async Task<SyncPreview?> GetSyncPreviewAsync(int movieId)
        {
            var movie = await _context.Movies
                .AsNoTracking()
                .Include(m => m.Genres)
                .Include(m => m.Studio)
                .Include(m => m.OriginalLanguage)
                .Include(m => m.Credits).ThenInclude(c => c.Personal)
                .Include(m => m.Credits).ThenInclude(c => c.Occupation)
                .FirstOrDefaultAsync(m => m.Id == movieId);
            if (movie == null) return null;

            var preview = new SyncPreview();

            JsonDocument? doc;
            try
            {
                doc = await FetchMovieAsync(movie.TmdbId);
            }
            catch (Exception ex)
            {
                preview.Error = $"A TMDB nem érhető el: {ex.Message}";
                return preview;
            }

            if (doc == null)
            {
                preview.Error = "A film nem kérhető le a TMDB-ről.";
                return preview;
            }

            using var _d = doc;
            var root = doc.RootElement;
            var inv = CultureInfo.InvariantCulture;

            var poster = Str(root, "poster_path");
            var backdrop = Str(root, "backdrop_path");
            var imdb = root.TryGetProperty("external_ids", out var ext) ? Str(ext, "imdb_id") : null;
            var runtime = Int(root, "runtime");

            // Szövegek
            preview.Fields.Add(TextField("title", "Magyar cím", "text", movie.Title, Str(root, "title")));
            preview.Fields.Add(TextField("originalTitle", "Eredeti cím", "text", movie.OriginalTitle, Str(root, "original_title")));
            preview.Fields.Add(TextField("overview", "Leírás", "text", movie.MovieDescription, Str(root, "overview")));

            // Megjelenés dátuma
            var tmdbDate = DateOnly.TryParse(Str(root, "release_date"), out var rdParsed) ? rdParsed : (DateOnly?)null;
            var curDate = movie.ReleaseDate?.ToString("yyyy-MM-dd", inv) ?? "";
            preview.Fields.Add(new SyncField
            {
                Key = "releaseDate",
                Label = "Megjelenés dátuma",
                Group = "text",
                Current = curDate,
                Tmdb = tmdbDate?.ToString("yyyy-MM-dd", inv) ?? "",
                Differs = tmdbDate != null && tmdbDate.Value.ToString("yyyy-MM-dd", inv) != curDate
            });

            // Hossz
            preview.Fields.Add(new SyncField
            {
                Key = "runtime",
                Label = "Hossz (perc)",
                Group = "text",
                Current = movie.DurationMinutes.ToString(inv),
                Tmdb = runtime > 0 ? runtime.ToString(inv) : "",
                Differs = runtime > 0 && runtime != movie.DurationMinutes
            });

            // Korhatár
            var (tmdbAge, tmdbAdult) = ParseAgeRating(root);
            preview.Fields.Add(new SyncField
            {
                Key = "ageRating",
                Label = "Korhatár",
                Group = "text",
                Current = movie.IsAdultOnly ? "X" : movie.AgeRating >= 0 ? movie.AgeRating.ToString(inv) : "ismeretlen",
                Tmdb = tmdbAge < 0 ? "" : tmdbAdult ? "X" : tmdbAge.ToString(inv),
                Note = RawCertification(root) is { } raw ? $"TMDB besorolás: {raw}" : null,
                Differs = tmdbAge >= 0 && (tmdbAge != movie.AgeRating || tmdbAdult != movie.IsAdultOnly)
            });

            // Nyelv
            var tmdbLang = Str(root, "original_language") ?? "";
            var curLang = movie.OriginalLanguage?.IsoCode ?? "";
            preview.Fields.Add(new SyncField
            {
                Key = "language",
                Label = "Eredeti nyelv",
                Group = "text",
                Current = curLang,
                Tmdb = tmdbLang,
                Differs = tmdbLang.Length > 0 && !string.Equals(tmdbLang, curLang, StringComparison.OrdinalIgnoreCase)
            });

            // Stúdió (az első gyártó cég)
            string? tmdbStudioName = null;
            int tmdbStudioId = 0;
            if (HasItems(root, "production_companies"))
            {
                var first = root.GetProperty("production_companies").EnumerateArray().First();
                tmdbStudioName = Str(first, "name");
                tmdbStudioId = Int(first, "id");
            }
            preview.Fields.Add(new SyncField
            {
                Key = "studio",
                Label = "Stúdió",
                Group = "text",
                Current = movie.Studio?.Name ?? "",
                Tmdb = tmdbStudioName ?? "",
                Differs = tmdbStudioName != null && movie.Studio?.TmdbStudioId != tmdbStudioId
            });

            // Műfajok
            var tmdbGenres = new List<(int Id, string Name)>();
            if (HasItems(root, "genres"))
                foreach (var g in root.GetProperty("genres").EnumerateArray())
                    tmdbGenres.Add((Int(g, "id"), Str(g, "name") ?? ""));

            var ourGenreIds = movie.Genres.Where(g => g.TmdbGenreId != null).Select(g => g.TmdbGenreId!.Value).ToHashSet();
            var tmdbGenreIds = tmdbGenres.Select(g => g.Id).ToHashSet();
            var genreAdded = tmdbGenres.Where(g => !ourGenreIds.Contains(g.Id)).Select(g => g.Name).ToList();
            var genreRemoved = movie.Genres.Where(g => g.TmdbGenreId == null || !tmdbGenreIds.Contains(g.TmdbGenreId.Value)).Select(g => g.Type).ToList();
            preview.Fields.Add(new SyncField
            {
                Key = "genres",
                Label = "Műfajok",
                Group = "list",
                Current = string.Join(", ", movie.Genres.Select(g => g.Type)),
                Tmdb = string.Join(", ", tmdbGenres.Select(g => g.Name)),
                Added = genreAdded,
                Removed = genreRemoved,
                Differs = tmdbGenres.Count > 0 && (genreAdded.Count > 0 || genreRemoved.Count > 0)
            });

            // Stáb
            List<(int? Id, string Name)> Ours(string occupation) => movie.Credits
                .Where(c => c.Occupation?.Title == occupation)
                .Select(c => (c.Personal.TmdbPersonalId, c.Personal.FullName))
                .ToList();

            List<(int Id, string Name)> Theirs(string group) => TheirPeople(root, group)
                .Select(p => (Int(p, "id"), Str(p, "name") ?? ""))
                .ToList();

            preview.Fields.Add(PeopleField("directors", "Rendező", Ours("Rendező"), Theirs("directors")));
            preview.Fields.Add(PeopleField("actors", "Szereplők (első 10)", Ours("Színész"), Theirs("actors")));
            preview.Fields.Add(PeopleField("producers", "Producerek", Ours("Producer"), Theirs("producers")));

            // Képek
            var tmdbPoster = string.IsNullOrWhiteSpace(poster) ? "" : PosterBase + poster;
            var curPoster = movie.PosterUrl == PosterBase ? "" : movie.PosterUrl ?? "";
            preview.Fields.Add(new SyncField
            {
                Key = "poster",
                Label = "Poszter",
                Group = "image",
                Current = curPoster,
                Tmdb = tmdbPoster,
                Differs = tmdbPoster.Length > 0 && tmdbPoster != curPoster
            });

            var tmdbBackdrop = string.IsNullOrWhiteSpace(backdrop) ? "" : BackdropBase + backdrop;
            var curBackdrop = movie.BackdropUrl == BackdropBase ? "" : movie.BackdropUrl ?? "";
            preview.Fields.Add(new SyncField
            {
                Key = "backdrop",
                Label = "Háttérkép",
                Group = "image",
                Current = curBackdrop,
                Tmdb = tmdbBackdrop,
                Differs = tmdbBackdrop.Length > 0 && tmdbBackdrop != curBackdrop
            });

            // IMDb azonosító
            preview.Fields.Add(TextField("imdbId", "IMDb azonosító", "text", movie.ImdbId, imdb));

            // Statisztika (értékelés, szavazat, népszerűség)
            var tAvg = Math.Round((decimal)Math.Min(Dbl(root, "vote_average"), 9.99), 2);
            var tVotes = Int(root, "vote_count");
            var tPop = Math.Round((decimal)Dbl(root, "popularity"), 3);
            var cAvg = Math.Round(movie.VoteAverage ?? 0, 2);
            var cVotes = movie.VoteCount ?? 0;
            var cPop = Math.Round(movie.Popularity ?? 0, 3);

            string Stats(decimal avg, int votes, decimal pop) =>
                $"{avg.ToString("0.0", inv)} értékelés • {votes.ToString(inv)} szavazat • {pop.ToString("0.0", inv)} népszerűség";

            preview.Fields.Add(new SyncField
            {
                Key = "stats",
                Label = "Értékelés, szavazat, népszerűség",
                Group = "text",
                Current = Stats(cAvg, cVotes, cPop),
                Tmdb = tVotes > 0 ? Stats(tAvg, tVotes, tPop) : "",
                Note = "Ezek az értékek a TMDB-n folyamatosan változnak.",
                Differs = tVotes > 0 && (cAvg != tAvg || cVotes != tVotes || cPop != tPop)
            });

            preview.Success = true;
            return preview;
        }

        public async Task<MovieSyncResult?> ApplySyncAsync(int movieId, IEnumerable<string> keys)
        {
            var movie = await _context.Movies.Include(m => m.Genres).FirstOrDefaultAsync(m => m.Id == movieId);
            if (movie == null) return null;

            var result = new MovieSyncResult();
            var set = keys.ToHashSet();
            if (set.Count == 0)
            {
                result.Success = true;
                return result;
            }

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

            using var _d = doc;
            var root = doc.RootElement;

            void Apply(string key, string label, bool available, Action apply)
            {
                if (!set.Contains(key)) return;
                if (available) { apply(); result.Filled.Add(label); }
                else result.Unavailable.Add(label);
            }

            var title = Str(root, "title");
            var originalTitle = Str(root, "original_title");
            var overview = Str(root, "overview");
            var poster = Str(root, "poster_path");
            var backdrop = Str(root, "backdrop_path");
            var imdb = root.TryGetProperty("external_ids", out var ext) ? Str(ext, "imdb_id") : null;
            var runtime = Int(root, "runtime");
            var (tmdbAge, tmdbAdult) = ParseAgeRating(root);
            var hasDate = DateOnly.TryParse(Str(root, "release_date"), out var releaseDate);

            Apply("title", "Magyar cím", !string.IsNullOrWhiteSpace(title), () => movie.Title = title!);
            Apply("originalTitle", "Eredeti cím", !string.IsNullOrWhiteSpace(originalTitle), () => movie.OriginalTitle = originalTitle);
            Apply("overview", "Leírás", !string.IsNullOrWhiteSpace(overview), () => movie.MovieDescription = overview);
            Apply("releaseDate", "Megjelenés dátuma", hasDate, () => movie.ReleaseDate = releaseDate);
            Apply("runtime", "Hossz", runtime > 0, () => movie.DurationMinutes = runtime);
            Apply("ageRating", "Korhatár", tmdbAge >= 0, () =>
            {
                movie.AgeRating = tmdbAge;
                movie.IsAdultOnly = tmdbAdult;
            });
            Apply("poster", "Poszter", !string.IsNullOrWhiteSpace(poster), () => movie.PosterUrl = PosterBase + poster);
            Apply("backdrop", "Háttérkép", !string.IsNullOrWhiteSpace(backdrop), () => movie.BackdropUrl = BackdropBase + backdrop);
            Apply("imdbId", "IMDb azonosító", !string.IsNullOrWhiteSpace(imdb), () => movie.ImdbId = imdb);
            Apply("stats", "Statisztika", Int(root, "vote_count") > 0, () =>
            {
                movie.VoteAverage = (decimal)Math.Min(Dbl(root, "vote_average"), 9.99);
                movie.VoteCount = Int(root, "vote_count");
                movie.Popularity = (decimal)Dbl(root, "popularity");
            });

            if (set.Contains("language"))
            {
                movie.OriginalLanguageId = await ResolveLanguageIdAsync(root);
                result.Filled.Add("Eredeti nyelv");
            }

            if (set.Contains("studio"))
            {
                var studioId = await ResolveStudioIdAsync(root);
                if (studioId != null) { movie.StudioId = studioId; result.Filled.Add("Stúdió"); }
                else result.Unavailable.Add("Stúdió");
            }

            if (set.Contains("genres"))
            {
                var genres = await ResolveGenresAsync(root);
                if (genres.Count > 0)
                {
                    movie.Genres.Clear();
                    foreach (var g in genres) movie.Genres.Add(g);
                    result.Filled.Add("Műfajok");
                }
                else result.Unavailable.Add("Műfajok");
            }

            movie.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            foreach (var (key, occupation, label) in new[]
            {
                ("directors", "Rendező", "Rendező"),
                ("actors", "Színész", "Szereplők"),
                ("producers", "Producer", "Producerek")
            })
            {
                if (!set.Contains(key)) continue;

                var theirs = TheirPeople(root, key);
                if (theirs.Count == 0) { result.Unavailable.Add(label); continue; }

                await ApplyPeopleAsync(movieId, occupation, theirs);
                result.Filled.Add(label);
            }

            result.Success = true;
            return result;
        }

        private async Task ApplyPeopleAsync(int movieId, string occupationTitle, List<JsonElement> theirs)
        {
            var occ = await GetOrCreateOccupation(occupationTitle);
            var theirIds = theirs.Select(p => Int(p, "id")).ToHashSet();

            var existing = await _context.Credits
                .Include(c => c.Personal)
                .Where(c => c.MovieId == movieId && c.OccupationId == occ.Id)
                .ToListAsync();

            var toRemove = existing.Where(c => c.Personal.TmdbPersonalId == null
                                            || !theirIds.Contains(c.Personal.TmdbPersonalId.Value));
            _context.Credits.RemoveRange(toRemove);

            foreach (var person in theirs)
                await AddCredit(movieId, person, occ.Id);

            await _context.SaveChangesAsync();
        }

        // Segédfüggvények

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