namespace Domain;

/* What a Pricing section card can be: its tab, and the icons the website can draw. */
public static class Cards
{
    public static readonly string[] Categories = ["once", "single", "bundle", "master"];
    public static readonly string[] Icons = ["monitor-play", "circle-play", "image", "calendar-check", "bot", "layers", "gem", "stack"]; // stack: the stacked app logos (AppStack on the site)
    public static readonly string[] Apps = ["excel", "word", "powerpoint", "outlook", "teams", "sharepoint", "onenote", "onedrive", "forms", "planner"];
    // An uploaded icon is kept as a data URL in the Icon column, so it is capped to keep the site's JSON small.
    public const int MaxImageLength = 140_000; // ~100 KB file once base64-encoded
    static readonly string[] ImageTypes = ["png", "jpeg", "webp", "svg+xml"];
    public static bool IconValid(string icon) => Icons.Contains(icon)
        || (icon.StartsWith("app:") && icon[4..].Split(',').All(a => Apps.Contains(a)))
        || ImageValid(icon);
    public static bool IconAfterValid(string icon) => icon == "none" || (icon != "stack" && IconValid(icon));
    // An uploaded image's bytes and media type; null for a named icon or app logos. A form's banner passes its bigger cap.
    public static (byte[] Data, string Type)? Image(string? icon, int max = MaxImageLength)
    {
        if (icon is null || !ImageValid(icon, max)) return null;
        var comma = icon.IndexOf(";base64,", StringComparison.Ordinal);
        return (Convert.FromBase64String(icon[(comma + 8)..]), icon[5..comma]);
    }
    public static bool ImageValid(string icon, int max = MaxImageLength)
    {
        if (icon.Length > max || !icon.StartsWith("data:image/")) return false;
        var comma = icon.IndexOf(";base64,", StringComparison.Ordinal);
        if (comma < 0 || !ImageTypes.Contains(icon[11..comma])) return false;
        var data = icon[(comma + 8)..];
        return Convert.TryFromBase64String(data, new byte[data.Length], out _);
    }
}
