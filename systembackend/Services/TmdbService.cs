using systembackend.Models;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace systembackend.Services
{
    public class TmdbService
    {
        private readonly CinemaDbContext _context;
        private readonly IConfiguration _config;
        private readonly HttpClient _httpClient;

        public TmdbService(CinemaDbContext context, IConfiguration config, HttpClient httpClient)
        {
            _context = context;
            _config = config;
            _httpClient = httpClient;
        }

        public async Task<Movie?> ImportMovieAsync(int tmdbId)
        {
            var existingMovie = await _context.Movies
                .Include(m => m.Genres)
                .FirstOrDefaultAsync(m => m.TmdbId == tmdbId);

            if (existingMovie != null) return existingMovie;

            var apiKey = _config["TmdbSettings:ApiKey"];
            var url = $"{_config["TmdbSettings:BaseUrl"]}movie/{tmdbId}?api_key={apiKey}&language=hu-HU&append_to_response=credits,release_dates,external_ids";

            var response = await _httpClient.GetAsync(url);
            if (!response.IsSuccessStatusCode) return null;

            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            // --- IMDB AZONOSÍTÓ KINYERÉSE ---
            string? imdbId = null;
            if (root.TryGetProperty("external_ids", out var externalIds))
            {
                if (externalIds.TryGetProperty("imdb_id", out var imdbProp))
                {
                    imdbId = imdbProp.GetString();
                }
            }

            // --- NYELV KEZELÉSE ---
            string isoCode = root.GetProperty("original_language").GetString() ?? "en";
            var dbLang = await _context.Languages.FirstOrDefaultAsync(l => l.IsoCode == isoCode)
                         ?? new Language { IsoCode = isoCode, Name = isoCode.ToUpper() };

            if (dbLang.Id == 0)
            {
                _context.Languages.Add(dbLang);
                await _context.SaveChangesAsync();
            }

            // --- STÚDIÓ KEZELÉSE ---
            int? studioId = null;
            if (root.TryGetProperty("production_companies", out var companies) && companies.GetArrayLength() > 0)
            {
                var firstComp = companies.EnumerateArray().First();
                int tmdbStudioId = firstComp.GetProperty("id").GetInt32();
                var dbStudio = await _context.Studios.FirstOrDefaultAsync(s => s.TmdbStudioId == tmdbStudioId)
                               ?? new Studio { TmdbStudioId = tmdbStudioId, Name = firstComp.GetProperty("name").GetString() ?? "N/A" };

                if (dbStudio.Id == 0)
                {
                    _context.Studios.Add(dbStudio);
                    await _context.SaveChangesAsync();
                }
                studioId = dbStudio.Id;
            }

            // --- KORHATÁR BESOROLÁS ---
            int ageRatingValue = 0;
            if (root.TryGetProperty("release_dates", out var releaseDatesElement))
            {
                var results = releaseDatesElement.GetProperty("results").EnumerateArray();
                var huRelease = results.FirstOrDefault(r => r.GetProperty("iso_3166_1").GetString() == "HU");

                string? rawRating = null;
                if (huRelease.ValueKind != JsonValueKind.Undefined)
                {
                    rawRating = huRelease.GetProperty("release_dates")[0].GetProperty("certification").GetString();
                }

                if (string.IsNullOrEmpty(rawRating))
                {
                    var usRelease = results.FirstOrDefault(r => r.GetProperty("iso_3166_1").GetString() == "US");
                    if (usRelease.ValueKind != JsonValueKind.Undefined)
                    {
                        rawRating = usRelease.GetProperty("release_dates")[0].GetProperty("certification").GetString();
                    }
                }

                if (!string.IsNullOrEmpty(rawRating))
                {
                    string digitsOnly = new string(rawRating.Where(char.IsDigit).ToArray());
                    int.TryParse(digitsOnly, out ageRatingValue);
                }
            }

            var newMovie = new Movie
            {
                TmdbId = root.GetProperty("id").GetInt32(),
                ImdbId = imdbId,
                Title = root.GetProperty("title").GetString() ?? "",
                OriginalTitle = root.GetProperty("original_title").GetString() ?? "",
                MovieDescription = root.GetProperty("overview").GetString(),
                AgeRating = ageRatingValue,
                ReleaseDate = DateTime.TryParse(root.GetProperty("release_date").GetString(), out var rd)
                              ? DateOnly.FromDateTime(rd) : DateOnly.FromDateTime(DateTime.Now),
                DurationMinutes = root.GetProperty("runtime").GetInt32(),
                PosterUrl = "https://image.tmdb.org/t/p/w500" + (root.GetProperty("poster_path").GetString() ?? ""),
                BackdropUrl = "https://image.tmdb.org/t/p/original" + (root.GetProperty("backdrop_path").GetString() ?? ""),
                VoteAverage = (decimal)root.GetProperty("vote_average").GetDouble(),
                VoteCount = root.GetProperty("vote_count").GetInt32(),
                Popularity = (decimal)root.GetProperty("popularity").GetDouble(),
                OriginalLanguageId = dbLang.Id,
                StudioId = studioId,
                IsActive = false,
                InternalNote = MovieShowStatus.Draft,
                Genres = new List<Genre>(),
                CreatedAt = DateTime.Now,
                UpdatedAt = DateTime.Now
            };

            // MŰFAJOK Mentése
            if (root.TryGetProperty("genres", out var genresElement))
            {
                foreach (var g in genresElement.EnumerateArray())
                {
                    int gId = g.GetProperty("id").GetInt32();
                    var dbGenre = await _context.Genres.FirstOrDefaultAsync(x => x.TmdbGenreId == gId);

                    if (dbGenre == null)
                    {
                        dbGenre = new Genre { TmdbGenreId = gId, Type = g.GetProperty("name").GetString() ?? "" };
                        _context.Genres.Add(dbGenre);
                        await _context.SaveChangesAsync();
                    }
                    newMovie.Genres.Add(dbGenre);
                }
            }


            _context.Movies.Add(newMovie);
            await _context.SaveChangesAsync();

            // --- SZEREPLŐK ÉS STÁB MENTÉSE ---
            if (root.TryGetProperty("credits", out var credits))
            {
                var actorOcc = await GetOrCreateOccupation("Színész");
                var producerOcc = await GetOrCreateOccupation("Producer");
                var directorOcc = await GetOrCreateOccupation("Rendező"); 

                // 1. SZÍNÉSZEK (Első 10)
                if (credits.TryGetProperty("cast", out var cast))
                {
                    foreach (var person in cast.EnumerateArray().Take(10))
                    {
                        await AddCredit(newMovie.Id, person, actorOcc.Id);
                    }
                }

                if (credits.TryGetProperty("crew", out var crew))
                {
                    // 2. PRODUCEREK (egy személy csak egyszer)
                    var producers = crew.EnumerateArray()
                        .Where(c => c.GetProperty("job").GetString() == "Producer")
                        .DistinctBy(c => c.GetProperty("id").GetInt32());

                    foreach (var prod in producers)
                    {
                        await AddCredit(newMovie.Id, prod, producerOcc.Id);
                    }

                    // 3. RENDEZŐK
                    var directors = crew.EnumerateArray()
                        .Where(c => c.GetProperty("job").GetString() == "Director")
                        .DistinctBy(c => c.GetProperty("id").GetInt32());

                    foreach (var dir in directors)
                    {
                        await AddCredit(newMovie.Id, dir, directorOcc.Id);
                    }
                }

                await _context.SaveChangesAsync();
            }

            return newMovie;
        }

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
            int tmdbPersonId = personJson.GetProperty("id").GetInt32();
            string name = personJson.GetProperty("name").GetString() ?? "";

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