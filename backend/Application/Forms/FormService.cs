using System.Text;
using System.Text.Json;
using System.Security.Cryptography;
using Application.Common;
using Domain;
using Microsoft.EntityFrameworkCore;

namespace Application.Forms;

/* Standalone forms (the Forms page): feedback, surveys, enquiries, each on the website at /{slug}, a random link made when the form is created.
   Fields are checked and answers read by the same code as the registration forms (Checkout). */
public class FormService(IAppDbContext db, ICurrentUser me)
{
    public async Task<object> ListAsync()
    {
        var counts = await db.FormResponses.GroupBy(r => r.SiteFormId).Select(g => new { g.Key, Count = g.Count(), Last = g.Max(r => r.CreatedAt) })
            .ToDictionaryAsync(x => x.Key);
        var forms = await db.Forms.AsNoTracking().OrderByDescending(f => f.CreatedAt).ToListAsync();
        return forms.Select(f => new
        {
            f.Id, f.Slug, f.Title, f.IsOpen, f.CreatedAt,
            Responses = counts.TryGetValue(f.Id, out var c) ? c.Count : 0,
            LastResponse = counts.TryGetValue(f.Id, out var l) ? l.Last : (DateTimeOffset?)null,
        });
    }

    public async Task<SiteFormDto> GetAsync(int id) => ToDto(await db.Forms.AsNoTracking().FirstOrDefaultAsync(f => f.Id == id) ?? throw AppException.NotFound());

    public async Task<(int Id, string Slug)> CreateAsync(SiteFormDto dto)
    {
        var slug = NewSlug();
        while (await db.Forms.AnyAsync(x => x.Slug == slug)) slug = NewSlug(); // 32^10 links: practically never loops
        var f = new SiteForm { Slug = slug, Title = "" };
        Apply(f, dto);
        await TakeNavbarAsync(f);
        db.Forms.Add(f);
        db.Log(me.Name, "form.create", $"Form \"{f.Title}\" created at /{f.Slug}");
        await db.SaveChangesAsync();
        return (f.Id, f.Slug);
    }

    public async Task UpdateAsync(int id, SiteFormDto dto)
    {
        var f = await db.Forms.FindAsync(id) ?? throw AppException.NotFound();
        Apply(f, dto);
        await TakeNavbarAsync(f);
        db.Log(me.Name, "form.save", $"Form \"{f.Title}\" saved");
        await db.SaveChangesAsync();
    }

    // The navbar has room for one form's button: the form saved with one takes it from any other.
    async Task TakeNavbarAsync(SiteForm f)
    {
        if (f.NavLabel is null) return;
        foreach (var other in await db.Forms.Where(x => x.Id != f.Id && x.NavLabel != null).ToListAsync()) other.NavLabel = null;
    }

    public async Task DeleteAsync(int id)
    {
        var f = await db.Forms.FindAsync(id) ?? throw AppException.NotFound();
        db.Forms.Remove(f); // its responses go with it (cascade)
        db.Log(me.Name, "form.delete", $"Form \"{f.Title}\" deleted with its responses");
        await db.SaveChangesAsync();
    }

    // The link is made once, at random, and never changes, so shared links keep working. Lowercase and digits
    // without look-alikes (0/o, 1/l), exactly SlugLength long: the website and web.config match that shape.
    public const int SlugLength = 10;
    public static string NewSlug() => RandomNumberGenerator.GetString("abcdefghijkmnpqrstuvwxyz23456789", SlugLength);

    static void Apply(SiteForm f, SiteFormDto dto)
    {
        if (Validate(dto) is { } error) throw AppException.Bad(error);
        f.Title = dto.Title!.Trim();
        f.Description = Text.Clean(dto.Description);
        f.SubmitLabel = Text.Clean(dto.SubmitLabel);
        f.ThankYou = Text.Clean(dto.ThankYou);
        f.IsOpen = dto.IsOpen;
        f.Columns = dto.Columns;
        f.Banner = string.IsNullOrEmpty(dto.Banner) ? null : dto.Banner;
        f.Background = dto.Background is null or "mint" ? null : dto.Background;
        f.NavLabel = Text.Clean(dto.NavLabel);
        f.Fields = JsonSerializer.Serialize(Checkout.ToRows(0, dto.Fields!).Select(Checkout.ToDto), Checkout.Json); // trims, drops stray options
    }

    public static string? Validate(SiteFormDto? dto)
    {
        if (dto is null) return "Send the form.";
        if (string.IsNullOrWhiteSpace(dto.Title) || dto.Title.Trim().Length > 120) return "Give the form a title of up to 120 characters.";
        if (dto.Description is { Length: > 1000 }) return "Keep the description to 1000 characters.";
        if (dto.SubmitLabel is { Length: > 40 }) return "Keep the button text to 40 characters.";
        if (dto.ThankYou is { Length: > 500 }) return "Keep the thank-you message to 500 characters.";
        if (dto.Columns is not (1 or 2)) return "The layout must be 1 or 2 columns.";
        if (!string.IsNullOrEmpty(dto.Banner) && !Cards.ImageValid(dto.Banner, SiteForm.MaxBannerLength)) return "The banner must be a PNG, JPEG, WebP or SVG image of 1 MB or less.";
        if (dto.Background is not null && !SiteForm.Backgrounds.Contains(dto.Background)) return "Pick one of the listed background colours.";
        if (dto.NavLabel is not null && dto.NavLabel.Trim().Length is 0 or > 24) return "Give the navbar button a text of up to 24 characters.";
        return Checkout.ValidateForm(dto.Fields, registration: false);
    }

    /* ── Responses ── */

    public async Task<object> ResponsesAsync(int id, int page, int size)
    {
        var (form, columns, rows) = await Find(id);
        size = Math.Clamp(size, 10, 200);
        return new
        {
            form.Title, columns, total = rows.Count,
            rows = rows.Skip((Math.Max(page, 1) - 1) * size).Take(size)
                .Select(r => new { r.Id, r.CreatedAt, Values = columns.Select(c => r.Answers.FirstOrDefault(a => a.Key == c.Key)?.Value) }),
        };
    }

    public async Task<FileDownload> ExportAsync(int id)
    {
        var (form, columns, rows) = await Find(id);
        return Csv.File(ToCsv(columns, rows), $"form-{form.Slug}-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    public async Task DeleteResponseAsync(int formId, int id)
    {
        var r = await db.FormResponses.FirstOrDefaultAsync(x => x.Id == id && x.SiteFormId == formId) ?? throw AppException.NotFound();
        db.FormResponses.Remove(r);
        db.Log(me.Name, "form.response.delete", $"Form response #{id} deleted");
        await db.SaveChangesAsync();
    }

    public record Column(string Key, string Label, string? Type = null); // Type: null for a question since removed
    public record Row(int Id, DateTimeOffset CreatedAt, List<AnswerDto> Answers);

    public static string ToCsv(List<Column> columns, List<Row> rows)
    {
        var csv = new StringBuilder(string.Join(",", new[] { "Submitted (IST)" }.Concat(columns.Select(c => c.Label)).Select(Csv.Cell)) + "\n");
        foreach (var r in rows)
            csv.AppendJoin(',', new[] { r.CreatedAt.ToOffset(Ist.Offset).ToString("yyyy-MM-dd HH:mm") }
                .Concat(columns.Select(c => r.Answers.FirstOrDefault(a => a.Key == c.Key)?.Value)).Select(Csv.Cell)).Append('\n');
        return csv.ToString();
    }

    // Today's questions first, in order; then questions since removed that still have answers, under their last label.
    public static List<Column> Columns(List<FieldDto> fields, List<Row> rows)
    {
        var columns = fields.Where(f => !Checkout.Blocks.Contains(f.Type)).Select(f => new Column(f.Key, f.Label, f.Type)).ToList();
        foreach (var a in rows.SelectMany(r => r.Answers))
            if (!columns.Any(c => c.Key == a.Key)) columns.Add(new(a.Key, a.Label));
        return columns;
    }

    async Task<(SiteForm, List<Column>, List<Row>)> Find(int id)
    {
        var form = await db.Forms.AsNoTracking().FirstOrDefaultAsync(f => f.Id == id) ?? throw AppException.NotFound();
        // shortcut: loads every response into memory for paging and export; fine to tens of thousands, page in SQL beyond that.
        var rows = (await db.FormResponses.AsNoTracking().Where(r => r.SiteFormId == id).OrderByDescending(r => r.CreatedAt).ToListAsync())
            .Select(r => new Row(r.Id, r.CreatedAt, JsonSerializer.Deserialize<List<AnswerDto>>(r.Answers, Checkout.Json) ?? [])).ToList();
        return (form, Columns(Fields(form), rows), rows);
    }

    /* ── The website ── */

    public async Task<object> PublicAsync(string slug)
    {
        var f = await db.Forms.AsNoTracking().FirstOrDefaultAsync(x => x.Slug == slug.ToLowerInvariant()) ?? throw AppException.NotFound();
        return f.IsOpen
            ? new { f.Title, f.Description, f.SubmitLabel, f.IsOpen, f.Columns, f.Background, Banner = BannerUrl(f), Fields = Fields(f) }
            : new { f.Title, f.Description, f.SubmitLabel, f.IsOpen, f.Columns, f.Background, Banner = BannerUrl(f), Fields = new List<FieldDto>() };
    }

    // The banner goes out as a link, like card icons: ?v= changes with the image, so the browser keeps it for good.
    static string? BannerUrl(SiteForm f) => f.Banner is null ? null
        : $"/api/public/forms/{f.Slug}/banner?v={Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(f.Banner)))[..12]}";

    public async Task<(byte[] Data, string Type)?> BannerAsync(string slug) =>
        Cards.Image(await db.Forms.Where(x => x.Slug == slug.ToLowerInvariant()).Select(x => x.Banner).FirstOrDefaultAsync(), SiteForm.MaxBannerLength);

    public async Task<object> SubmitAsync(string slug, FormSubmission? body)
    {
        var f = await db.Forms.AsNoTracking().FirstOrDefaultAsync(x => x.Slug == slug.ToLowerInvariant()) ?? throw AppException.NotFound();
        if (!f.IsOpen) throw AppException.Bad("This form is no longer accepting responses.");
        // Honeypot: a hidden box only bots fill. Answer as if saved, so they don't learn to skip it.
        if (!string.IsNullOrEmpty(body?.Website)) return new { f.ThankYou };
        var result = Checkout.ReadAnswers(Fields(f), body?.Answers);
        if (result.Error is not null) throw AppException.Bad(result.Error);
        if (result.Answers.Count == 0) throw AppException.Bad("Please answer at least one question.");
        db.FormResponses.Add(new FormResponse { SiteFormId = f.Id, Answers = JsonSerializer.Serialize(result.Answers, Checkout.Json) });
        await db.SaveChangesAsync();
        return new { f.ThankYou };
    }

    static List<FieldDto> Fields(SiteForm f) => JsonSerializer.Deserialize<List<FieldDto>>(f.Fields, Checkout.Json) ?? [];

    static SiteFormDto ToDto(SiteForm f) => new(f.Title, f.Slug, f.Description, f.SubmitLabel, f.ThankYou, f.IsOpen, Fields(f), f.Columns, f.Banner, f.Background ?? "mint", f.NavLabel);
}

public record SiteFormDto(string? Title, string? Slug, string? Description, string? SubmitLabel, string? ThankYou, bool IsOpen, List<FieldDto>? Fields, int Columns = 1, string? Banner = null, string? Background = null, string? NavLabel = null);
public record FormSubmission(Dictionary<string, JsonElement>? Answers, string? Website = null);
