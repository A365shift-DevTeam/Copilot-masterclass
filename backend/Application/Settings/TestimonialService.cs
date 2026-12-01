using System.Text.Json;
using Application.Common;

namespace Application.Settings;

/* The website's "What participants say" strip. Kept as one JSON setting: null (never saved) means the
   site shows its built-in samples; a saved empty list hides the strip. */
public class TestimonialService(IAppDbContext db, ISettingsStore settings, ICurrentUser me)
{
    public const string Key = "testimonials";
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public Task<List<TestimonialDto>?> GetAsync() => ReadAsync(settings);

    public static async Task<List<TestimonialDto>?> ReadAsync(ISettingsStore settings) =>
        await settings.GetAsync(Key) is { } s ? JsonSerializer.Deserialize<List<TestimonialDto>>(s, Json) : null;

    public async Task SaveAsync(List<TestimonialDto> items)
    {
        if (Validate(items) is { } error) throw AppException.Bad(error);
        var clean = items.Select(t => new TestimonialDto(t.Rating, t.Quote.Trim(), t.Name.Trim(), Text.Clean(t.Role))).ToList();
        await settings.SetAsync(Key, JsonSerializer.Serialize(clean, Json));
        db.Log(me.Name, "settings.testimonials", $"Saved {clean.Count} testimonials");
        await db.SaveChangesAsync();
    }

    public static string? Validate(List<TestimonialDto>? items)
    {
        if (items is null) return "Send the list of testimonials.";
        if (items.Count > 30) return "Keep it to 30 testimonials.";
        foreach (var t in items)
        {
            if (t.Rating is < 1 or > 5) return "Each rating must be 1 to 5 stars.";
            if (string.IsNullOrWhiteSpace(t.Quote) || t.Quote.Length > 400) return "Each testimonial needs a quote of up to 400 characters.";
            if (string.IsNullOrWhiteSpace(t.Name) || t.Name.Length > 80) return "Each testimonial needs a name of up to 80 characters.";
            if (t.Role is { Length: > 80 }) return "Keep the role to 80 characters.";
        }
        return null;
    }
}

public record TestimonialDto(int Rating, string Quote, string Name, string? Role);
