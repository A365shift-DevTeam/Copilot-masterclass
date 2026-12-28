namespace Domain;

/* A standalone form (feedback, survey, enquiry) the admin builds, served on the website at /{Slug} (random, made on create).
   Fields are stored as JSON (the same FieldDto list the registration form builder edits). */
public class SiteForm
{
    public static readonly string[] Backgrounds = ["mint", "sky", "lavender", "peach", "rose", "sand", "slate"]; // the website styles each as .pf--{name}
    public const int MaxBannerLength = 1_400_000; // ~1 MB file once base64-encoded

    public int Id { get; set; }
    public required string Slug { get; set; }
    public required string Title { get; set; }
    public string? Description { get; set; }
    public string? SubmitLabel { get; set; }
    public string? ThankYou { get; set; }
    public bool IsOpen { get; set; } = true;
    public int Columns { get; set; } = 1; // the website lays the questions out in 1 or 2 columns
    public string Fields { get; set; } = "[]"; // jsonb
    public string? Banner { get; set; } // an uploaded image (data URL) across the top of the card; null = none
    public string? Background { get; set; } // one of Backgrounds, the page behind the card; null = the default
    public string? NavLabel { get; set; } // text of its button in the website's navbar; null = no button. One form at a time.
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/* One submission. Answers keep the label as the visitor saw it (JSON AnswerDto list),
   so editing the form later never changes what was answered. */
public class FormResponse
{
    public int Id { get; set; }
    public int SiteFormId { get; set; }
    public string Answers { get; set; } = "[]"; // jsonb
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
