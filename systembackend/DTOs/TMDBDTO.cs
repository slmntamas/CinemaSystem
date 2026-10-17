using System.Text.Json.Serialization;
using System.Collections.Generic;

namespace systembackend.DTOs
{
    public class TmdbSearchResponse
    {
        [JsonPropertyName("results")]
        public List<TmdbSearchResult> Results { get; set; } = new();
    }

    public class TmdbSearchResult
    {
        [JsonPropertyName("id")]
        public int Id { get; set; }

        [JsonPropertyName("title")]
        public string Title { get; set; }

        [JsonPropertyName("release_date")]
        public string ReleaseDate { get; set; }

        [JsonPropertyName("poster_path")]
        public string PosterPath { get; set; }

        [JsonPropertyName("overview")]
        public string Overview { get; set; }
    }

    public class TmdbMovieDetails
    {
        [JsonPropertyName("id")]
        public int Id { get; set; }

        [JsonPropertyName("title")]
        public string Title { get; set; }

        [JsonPropertyName("original_title")]
        public string OriginalTitle { get; set; }

        [JsonPropertyName("overview")]
        public string Overview { get; set; } // MovieDescription

        [JsonPropertyName("release_date")]
        public string ReleaseDate { get; set; }

        [JsonPropertyName("runtime")]
        public int Runtime { get; set; } // DurationMinutes

        [JsonPropertyName("poster_path")]
        public string PosterPath { get; set; } // PosterUrl

        [JsonPropertyName("backdrop_path")]
        public string BackdropPath { get; set; } // BackdropUrl

        [JsonPropertyName("vote_average")]
        public double VoteAverage { get; set; }

        [JsonPropertyName("vote_count")]
        public int VoteCount { get; set; }

        [JsonPropertyName("popularity")]
        public double Popularity { get; set; }

        [JsonPropertyName("original_language")]
        public string OriginalLanguage { get; set; } // IsoCode a Languages táblában

        [JsonPropertyName("genres")]
        public List<TmdbGenreDto> Genres { get; set; } = new();

        [JsonPropertyName("production_companies")]
        public List<TmdbCompanyDto> ProductionCompanies { get; set; } = new();
    }

    public class TmdbGenreDto
    {
        [JsonPropertyName("id")]
        public int Id { get; set; } // TmdbGenreID

        [JsonPropertyName("name")]
        public string Name { get; set; } // Type
    }

    public class TmdbCompanyDto
    {
        [JsonPropertyName("id")]
        public int Id { get; set; } // TmdbStudioID

        [JsonPropertyName("name")]
        public string Name { get; set; } // Name
    }
}