using System.Text;
using System.Text.Json;
using System.Globalization;

namespace systembackend.Services.Recommendation
{
    internal sealed record PromptMovie(int Id, string Title, int? Year, IReadOnlyList<string> Genres, string? Description,
        decimal? Vote, string Status);
    internal sealed record PromptBooked(string Title, IReadOnlyList<string> Genres, string? Description, int? Score, bool Watched);
    internal sealed record PromptResult(string System, string User, HashSet<int> OfferedIds);

    internal static class RecommendationPrompt
    {
        public static PromptResult Build(int? age, IReadOnlyList<string> likedGenres, IReadOnlyList<PromptBooked> booked,
            IReadOnlyList<PromptMovie> candidates, int pickCount, int descriptionLength, int maxChars)
        {
            var system =
                "Te egy mozi ajánlórendszere vagy. A feladatod: a felhasználó adatai alapján kiválasztani a megadott JELÖLTEK közül azt a " + pickCount + " filmet, amelyet a legszívesebben megnézne, és rangsorolni őket (az első a legjobb).\n" +
                "Az adatok jelentése:\n" +
                "- Kedvelt műfajok: a felhasználó a profiljában maga jelölte meg őket.\n" +
                "- Korábbi filmjei: amelyekre jegyet vett, a legutóbbi elöl. Az „értékelése” a felhasználó saját pontszáma 1-től 10-ig (1 = egyáltalán nem tetszett, 10 = nagyon tetszett). A „nem értékelte” azt jelenti, hogy látta, de nem adott pontot. A „még nem látta” azt jelenti, hogy egy későbbi vetítésre van jegye.\n" +
                "- TMDB: a film közönségértékelése 0-tól 10-ig.\n" +
                "- Állapot: „Most műsoron” = jelenleg vannak vetítései, „Hamarosan” = később kerül műsorra.\n" +
                "Hogy ezekből mire következtetsz, és melyik adatot mennyire veszed figyelembe, azt te döntöd el.\n" +
                "Szabályok:\n" +
                "1) Csak a jelöltek azonosítói használhatók, mindegyik legfeljebb egyszer.\n" +
                "2) Pontosan " + pickCount + " filmet adj. Ha nincs ennyi nagyon jó találat, válaszd a legközelebb állókat.\n" +
                "3) Az indoklás egy rövid, természetes magyar mondat (legfeljebb 15 szó, a film címét ne ismételd meg). Csak a megadott adatokra hivatkozhat, semmit ne találj ki a filmről, és ne állítsd egy filmről, hogy olyan műfajú, amit a műfajai között nem látsz.\n" +
                "4) Kizárólag érvényes JSON-t adj vissza, más szöveget ne: {\"ajanlasok\":[{\"id\":<szám>,\"indoklas\":\"...\"}]}";

            var sb = new StringBuilder();
            sb.AppendLine("FELHASZNÁLÓ:");
            sb.AppendLine(age != null ? $"- Kor: {age} év" : "- Kor: ismeretlen");
            sb.AppendLine(likedGenres.Count > 0
                ? $"- Kedvelt műfajok: {string.Join(", ", likedGenres)}"
                : "- Kedvelt műfajok: nincs megadva");

            if (booked.Count > 0)
            {
                sb.AppendLine("- Korábbi filmjei (a legutóbbi elöl):");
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