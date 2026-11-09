using System.Text;

namespace systembackend.Services.Recommendation
{
    internal static class MovieEmbeddingText
    {
        private const int MaxDescriptionLength = 700;
        private const int MaxTotalLength = 1100;

        public static string Build(string title, string? originalTitle, IEnumerable<string> genres,
            string? description, IEnumerable<string> directors, IEnumerable<string> actors)
        {
            var sb = new StringBuilder();

            sb.Append("Cím: ").Append(title);
            if (!string.IsNullOrWhiteSpace(originalTitle) && originalTitle != title)
                sb.Append(" (").Append(originalTitle).Append(')');
            sb.AppendLine();

            var genreList = genres.ToList();
            if (genreList.Count > 0)
                sb.Append("Műfaj: ").AppendLine(string.Join(", ", genreList));

            if (!string.IsNullOrWhiteSpace(description))
            {
                var d = description.Trim();
                if (d.Length > MaxDescriptionLength) d = d[..MaxDescriptionLength];
                sb.Append("Leírás: ").AppendLine(d);
            }

            var directorList = directors.ToList();
            if (directorList.Count > 0)
                sb.Append("Rendező: ").AppendLine(string.Join(", ", directorList));

            var actorList = actors.ToList();
            if (actorList.Count > 0)
                sb.Append("Szereplők: ").AppendLine(string.Join(", ", actorList));

            var text = sb.ToString().Trim();
            return text.Length > MaxTotalLength ? text[..MaxTotalLength] : text;
        }

        public static string ForGenre(string name) => $"Filmműfaj: {name}";
    }
}