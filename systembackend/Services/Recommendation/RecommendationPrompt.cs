using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Globalization;

namespace systembackend.Services.Recommendation
{
    internal sealed record PromptMovie(int Id, string Title, int? Year, IReadOnlyList<string> Genres, string? Description,
        decimal? Vote, string Status);
    internal sealed record PromptBooked(string Title, IReadOnlyList<string> Genres, string? Description, int? Score, bool Watched);
    internal sealed record PromptResult(string System, string User, HashSet<int> OfferedIds);
    internal sealed record ReasonPrompt(string System, string User);

    internal static class RecommendationPrompt
    {
        private const int ReasonBookedMax = 3;
        private const int ReasonMinWords = 4;
        private const int ReasonMaxLength = 180;

        public static PromptResult Build(int? age, IReadOnlyList<string> likedGenres, IReadOnlyList<PromptBooked> booked,
            IReadOnlyList<PromptMovie> candidates, int pickCount, int descriptionLength, int maxChars)
        {
            var system =
                "Te egy mozi ajánlórendszere vagy. A felhasználó adatai alapján válaszd ki a megadott JELÖLTEK közül azt a " + pickCount + " filmet, amelyet a legszívesebben megnézne, és rangsorold őket (az első a legjobb).\n" +
                "Az adatok jelentése:\n" +
                "- Kedvelt műfajok: a felhasználó a profiljában maga jelölte meg őket.\n" +
                "- Korábbi filmjei: amelyekre jegyet vett és tetszettek neki, a legjobbra értékelt elöl. Az „értékelése” a felhasználó saját pontszáma 1-től 10-ig. A „nem értékelte” azt jelenti, hogy látta, nem adott pontot, de feltehetően tetszett neki. A „még nem látta” azt jelenti, hogy egy későbbi vetítésre van jegye, tehát érdekli.\n" +
                "- TMDB: a film közönségértékelése 0-tól 10-ig.\n" +
                "- Állapot: „Most műsoron” = jelenleg vannak vetítései, „Hamarosan” = később kerül műsorra.\n" +
                "Hogy ezekből mire következtetsz, és melyik adatot mennyire veszed figyelembe, azt te döntöd el.\n" +
                "Szabályok:\n" +
                "1) Csak a jelöltek azonosítói használhatók, mindegyik legfeljebb egyszer.\n" +
                "2) Pontosan " + pickCount + " filmet adj. Ha nincs ennyi nagyon jó találat, válaszd a legközelebb állókat.\n" +
                "3) Kizárólag érvényes JSON-t adj vissza, más szöveget ne: {\"ajanlasok\":[{\"id\":<szám>}]}";

            var sb = new StringBuilder();
            sb.AppendLine("FELHASZNÁLÓ:");
            sb.AppendLine(age != null ? $"- Kor: {age} év" : "- Kor: ismeretlen");
            sb.AppendLine(likedGenres.Count > 0
                ? $"- Kedvelt műfajok: {string.Join(", ", likedGenres)}"
                : "- Kedvelt műfajok: nincs megadva");

            if (booked.Count > 0)
            {
                sb.AppendLine("- Korábbi filmjei (a legjobbra értékelt elöl):");
                foreach (var b in booked)
                {
                    var desc = Short(b.Description, 120);
                    sb.AppendLine($"  * {b.Title} ({Genres(b.Genres)}) | {Opinion(b)}{(desc.Length > 0 ? " | " + desc : "")}");
                }
            }
            else
            {
                sb.AppendLine("- Korábbi filmjei: nincs");
            }

            sb.AppendLine();
            sb.AppendLine("JELÖLTEK:");

            var offered = new HashSet<int>();
            foreach (var c in candidates)
            {
                var year = c.Year != null ? $" ({c.Year})" : "";
                var vote = c.Vote is > 0 ? c.Vote.Value.ToString("0.0", CultureInfo.InvariantCulture) : "nincs";
                var line = $"[{c.Id}] {c.Title}{year} | {Genres(c.Genres)} | TMDB: {vote} | {StatusLabel(c.Status)} | {Short(c.Description, descriptionLength)}";

                if (system.Length + sb.Length + line.Length > maxChars) break;

                sb.AppendLine(line);
                offered.Add(c.Id);
            }

            return new PromptResult(system, sb.ToString(), offered);
        }

        public static ReasonPrompt BuildReason(IReadOnlyList<string> likedGenres, IReadOnlyList<PromptBooked> booked,
            PromptMovie movie, string? sharedGenre, string? similarTitle, int descriptionLength)
        {
            var system =
                "Egy mozi weboldalán az ajánlott filmek mellé írsz rövid, személyes indoklást a felhasználónak.\n" +
                "Írj pontosan egy természetes magyar mondatot, tegezve, 10-20 szóban, amely elmondja, miért érdemes neki megnéznie ezt a filmet.\n" +
                "A mondat kösse össze a film témáját vagy hangulatát (a leírás alapján) a megadott kapcsolódással.\n" +
                "Csak a megadott adatokra támaszkodj, ne találj ki semmit, és ne meséld el a cselekményt.\n" +
                "A film címét ne írd le. Korábbi filmet csak akkor nevezz meg, ha a kapcsolódásban szerepel.\n" +
                "Csak magát a mondatot add vissza, idézőjelek és magyarázat nélkül.";

            var sb = new StringBuilder();
            sb.AppendLine("A FELHASZNÁLÓ:");
            sb.AppendLine(likedGenres.Count > 0
                ? $"- Kedvelt műfajai: {string.Join(", ", likedGenres)}"
                : "- Kedvelt műfajai: nincs megadva");

            var favourites = booked.Take(ReasonBookedMax).Select(b => $"{b.Title} ({Opinion(b)})").ToList();
            sb.AppendLine(favourites.Count > 0
                ? $"- Korábbi filmjei: {string.Join(", ", favourites)}"
                : "- Korábbi filmjei: nincs");

            sb.AppendLine();
            sb.AppendLine("AZ AJÁNLOTT FILM:");
            sb.AppendLine($"- Műfajai: {Genres(movie.Genres)}");
            if (movie.Vote is > 0)
                sb.AppendLine($"- Közönségértékelés: {movie.Vote.Value.ToString("0.0", CultureInfo.InvariantCulture)}/10");
            sb.AppendLine($"- Állapot: {StatusLabel(movie.Status)}");
            var desc = Short(movie.Description, descriptionLength);
            if (desc.Length > 0) sb.AppendLine($"- Leírás: {desc}");

            sb.AppendLine();
            sb.AppendLine("KAPCSOLÓDÁS A FELHASZNÁLÓHOZ:");
            if (sharedGenre != null) sb.AppendLine($"- Közös kedvelt műfaj: {sharedGenre}");
            if (similarTitle != null) sb.AppendLine($"- Leginkább ehhez a korábbi filmjéhez hasonlít: {similarTitle}");
            if (sharedGenre == null && similarTitle == null)
                sb.AppendLine("- Nincs közvetlen kapcsolódás, a film saját erősségét emeld ki.");

            return new ReasonPrompt(system, sb.ToString());
        }

        public static string? CleanReason(string raw)
        {
            var text = raw.Replace("<think>", " ").Replace("</think>", " ");
            text = string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
            text = Regex.Replace(text, @"^indokl[aá]s\s*:\s*", "", RegexOptions.IgnoreCase);
            text = TrimQuotes(text);
            if (text.Length == 0) return null;

            var first = Regex.Match(text, @"^.+?[.!?][""”]?(?=\s|$)");
            if (first.Success) text = TrimQuotes(first.Value);

            if (text.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length < ReasonMinWords) return null;
            if (text.Length > ReasonMaxLength) text = text[..ReasonMaxLength].TrimEnd() + "…";

            return text;
        }

        private static string TrimQuotes(string text) =>
            text.Trim().Trim('"', '„', '”', '“', '\'', '*').Trim();

        private static string Opinion(PromptBooked b) =>
            !b.Watched ? "még nem látta"
            : b.Score != null ? $"értékelése: {b.Score}/10"
            : "nem értékelte";

        private static string StatusLabel(string status) =>
            status == MovieShowStatus.NowShowing ? "Most műsoron" : "Hamarosan";

        public static List<(int Id, string? Reason)> Parse(string raw, ISet<int> offered, int max)
        {
            var result = new List<(int Id, string? Reason)>();

            var start = raw.IndexOf('{');
            var end = raw.LastIndexOf('}');
            if (start < 0 || end <= start) return result;

            try
            {
                using var doc = JsonDocument.Parse(raw.Substring(start, end - start + 1));
                if (!doc.RootElement.TryGetProperty("ajanlasok", out var items) || items.ValueKind != JsonValueKind.Array)
                    return result;

                var seen = new HashSet<int>();
                foreach (var item in items.EnumerateArray())
                {
                    if (result.Count >= max) break;
                    if (item.ValueKind != JsonValueKind.Object || !item.TryGetProperty("id", out var idElement)) continue;

                    int id;
                    if (idElement.ValueKind == JsonValueKind.Number && idElement.TryGetInt32(out var number)) id = number;
                    else if (idElement.ValueKind == JsonValueKind.String && int.TryParse(idElement.GetString(), out var parsed)) id = parsed;
                    else continue;

                    if (!offered.Contains(id) || !seen.Add(id)) continue;

                    string? reason = null;
                    if (item.TryGetProperty("indoklas", out var reasonElement) && reasonElement.ValueKind == JsonValueKind.String)
                    {
                        reason = reasonElement.GetString()?.Trim();
                        if (string.IsNullOrWhiteSpace(reason)) reason = null;
                        else if (reason.Length > 140) reason = reason[..140].TrimEnd() + "…";
                    }

                    result.Add((id, reason));
                }
            }
            catch (JsonException)
            {
                // érvénytelen JSON: üres lista, a hívó tartalékra vált
            }

            return result;
        }
        public static string? CheckReason(string reason, string ownTitle, IReadOnlyList<PromptBooked> liked, IEnumerable<string> otherTitles)
        {
            var text = reason.ToLowerInvariant();
            foreach (var l in liked)
                text = RemoveTitle(text, l.Title);

            if (ContainsTitle(text, ownTitle))
                return "a film saját címét említi";

            foreach (var other in otherTitles)
            {
                if (ContainsTitle(text, other))
                    return $"másik jelöltre hivatkozik: {other}";
            }

            return null;
        }

        public static string FixArticles(string reason) =>
            Regex.Replace(reason, @"\b(a|az) (A|Az) ", "$2 ");

        private static IEnumerable<string> TitleVariants(string title)
        {
            var full = title.Trim().ToLowerInvariant();
            if (full.Length >= 3) yield return full;

            var colon = full.IndexOf(':');
            if (colon > 0)
            {
                var head = full[..colon].Trim();
                if (head.Length >= 4) yield return head;
            }
        }

        private static bool ContainsTitle(string text, string title) =>
            TitleVariants(title).Any(v => Regex.IsMatch(text, @"(?<!\w)" + Regex.Escape(v)));

        private static string RemoveTitle(string text, string title)
        {
            foreach (var variant in TitleVariants(title))
                text = text.Replace(variant, " ");
            return text;
        }
        private static string Genres(IReadOnlyList<string> genres) =>
            genres.Count > 0 ? string.Join(", ", genres) : "-";

        private static string Short(string? text, int max)
        {
            if (string.IsNullOrWhiteSpace(text)) return "";
            var t = string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
            return t.Length <= max ? t : t[..max].TrimEnd() + "…";
        }
    }
}