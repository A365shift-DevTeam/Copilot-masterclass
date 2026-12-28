namespace Domain;

/* Site-wide values the landing page reads, by key (see SiteSettings.Keys). */
public class SiteSetting
{
    public required string Key { get; set; }
    public string? Value { get; set; }
}

public static class SiteSettings
{
    public const string WhatsappUrl = "whatsappUrl";
    public const string ContactLabel = "contactLabel"; // the navbar's Contact button text
    public const string ContactUrl = "contactUrl"; // and where it goes (empty: a WhatsApp chat with the footer phone)
    public const string SocialLinks = "socialLinks"; // the footer's social icons: one JSON object, { linkedin: "https://…" }
    public static readonly string[] Keys = [WhatsappUrl, ContactLabel, ContactUrl, SocialLinks];
}
