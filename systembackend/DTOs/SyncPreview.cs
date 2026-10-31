namespace systembackend.DTOs
{
    public class SyncField
    {
        public string Key { get; set; } = "";
        public string Label { get; set; } = "";
        public string Group { get; set; } = "text";
        public string? Current { get; set; }
        public string? Tmdb { get; set; }
        public bool Differs { get; set; }
        public List<string> Added { get; set; } = new();
        public List<string> Removed { get; set; } = new();
        public string? Note { get; set; }
    }

    public class SyncPreview
    {
        public bool Success { get; set; }
        public string? Error { get; set; }
        public List<SyncField> Fields { get; set; } = new();
    }

    public class SyncApplyRequest
    {
        public List<string> Keys { get; set; } = new();
    }
}