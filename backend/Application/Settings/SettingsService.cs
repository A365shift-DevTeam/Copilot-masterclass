using System.Text.Json;
using Application.Common;
using Application.Gateways;
using Application.Programs;
using Domain;
using Microsoft.EntityFrameworkCore;

namespace Application.Settings;

/* Settings: site links and Razorpay keys, and pulling payments from Razorpay. */
public class SettingsService(IAppDbContext db, ISettingsStore settings, IRazorpayGateway rzp, IEmailSender email, ICurrentUser me)
{
    public async Task<object> GetAsync()
    {
        var rz = await settings.RazorpayAsync();
        var lastWebhook = await db.Activity.Where(a => a.Actor == "Razorpay").OrderByDescending(a => a.At).Select(a => (DateTimeOffset?)a.At).FirstOrDefaultAsync();
        return new
        {
            whatsappUrl = await settings.GetAsync(SiteSettings.WhatsappUrl),
            contactLabel = await settings.GetAsync(SiteSettings.ContactLabel),
            contactUrl = await settings.GetAsync(SiteSettings.ContactUrl),
            socialLinks = await ReadSocialAsync(settings),
            coursePixelId = await settings.GetAsync(SiteSettings.CoursePixelId),
            email = new
            {
                host = await settings.GetAsync(ISettingsStore.SmtpHost),
                port = await settings.GetAsync(ISettingsStore.SmtpPort),
                user = await settings.GetAsync(ISettingsStore.SmtpUser),
                from = await settings.GetAsync(ISettingsStore.SmtpFrom),
                ready = await settings.SmtpAsync() is not null,
            },
            // Secrets never leave the server; the admin only sees whether one is set and where from.
            razorpay = new
            {
                keyId = rz.KeyId,
                keyIdSource = rz.KeyIdSource,
                keySecretSet = rz.KeySecret is not null,
                keySecretSource = rz.KeySecretSource,
                webhookSecretSet = rz.WebhookSecret is not null,
                webhookSecretSource = rz.WebhookSecretSource,
                webhookPath = "/api/webhooks/razorpay",
                lastWebhookAt = lastWebhook,
            },
        };
    }

    public async Task SaveSiteAsync(SiteSettingsDto dto)
    {
        var url = dto.WhatsappUrl?.Trim();
        if (!string.IsNullOrEmpty(url) && !CourseService.Https(url))
            throw AppException.Bad("The WhatsApp link must be a full https:// address.");
        if (ValidateContact(dto.ContactLabel, dto.ContactUrl) is { } error) throw AppException.Bad(error);
        if (ValidateSocial(dto.SocialLinks) is { } socialError) throw AppException.Bad(socialError);
        if (ValidatePixelId(dto.CoursePixelId) is { } pixelError) throw AppException.Bad(pixelError);
        await settings.SetAsync(SiteSettings.WhatsappUrl, url);
        await settings.SetAsync(SiteSettings.ContactLabel, Text.Clean(dto.ContactLabel));
        await settings.SetAsync(SiteSettings.ContactUrl, Text.Clean(dto.ContactUrl));
        // null: an admin page from before these links existed; keep what is saved.
        if (dto.SocialLinks is { } social)
            await settings.SetAsync(SiteSettings.SocialLinks, JsonSerializer.Serialize(SocialNetworks.ToDictionary(n => n, n => Text.Clean(social.GetValueOrDefault(n)))));
        // null here too: an older admin page.
        if (dto.CoursePixelId is { } pixel)
            await settings.SetAsync(SiteSettings.CoursePixelId, pixel.Trim());
        db.Log(me.Name, "settings.site", "Saved the site links (WhatsApp community, Contact button, social icons, course site pixel)");
        await db.SaveChangesAsync();
    }

    static readonly string[] SocialNetworks = ["linkedin", "whatsapp", "youtube", "instagram", "facebook"];

    public static async Task<Dictionary<string, string?>?> ReadSocialAsync(ISettingsStore settings) =>
        await settings.GetAsync(SiteSettings.SocialLinks) is { } s ? JsonSerializer.Deserialize<Dictionary<string, string?>>(s) : null;

    /// <summary>The footer's social icons: each an https:// address or empty.</summary>
    public static string? ValidateSocial(Dictionary<string, string?>? links) =>
        links is null || links.Values.All(u => string.IsNullOrWhiteSpace(u) || (u.Length <= 500 && CourseService.Https(u)))
            ? null : "Each social link must be a full https:// address of up to 500 characters.";

    /// <summary>The courses site's Meta Pixel ID: digits only, or empty for no tracking.</summary>
    public static string? ValidatePixelId(string? id) =>
        string.IsNullOrWhiteSpace(id) || System.Text.RegularExpressions.Regex.IsMatch(id.Trim(), "^[0-9]{10,20}$")
            ? null : "The Meta Pixel ID is only digits, usually 15 or 16 of them.";

    /// <summary>The navbar's Contact button: short text, and a web, email, phone or on-page (#section) link. Empty uses the defaults.</summary>
    public static string? ValidateContact(string? label, string? url)
    {
        if (label?.Trim().Length > 30) return "Keep the Contact button text to 30 characters.";
        var u = url?.Trim() ?? "";
        if (u.Length > 500) return "The Contact button link is too long.";
        return u.Length == 0 || LinkOk(u) ? null : "The Contact button link must be an https:// address, mailto:, tel:, or a section like #pricing.";
    }

    /// <summary>A link a website button may have: https://, mailto:, tel: or a home page #section. Never javascript: or http:.</summary>
    public static bool LinkOk(string u) => CourseService.Https(u)
        || (u.StartsWith("mailto:") && u.Length > 7) || (u.StartsWith("tel:") && u.Length > 4)
        || System.Text.RegularExpressions.Regex.IsMatch(u, "^#[A-Za-z][\\w-]*$");

    // Empty fields keep what is saved; `clear` removes the saved keys (falling back to appsettings, if set there).
    public async Task SaveRazorpayAsync(RazorpayKeysDto dto)
    {
        if (dto.Clear)
        {
            foreach (var k in new[] { ISettingsStore.RazorpayKeyId, ISettingsStore.RazorpayKeySecret, ISettingsStore.RazorpayWebhookSecret })
                await settings.SetAsync(k, null);
            db.Log(me.Name, "settings.razorpay", "Removed the saved Razorpay keys");
            await db.SaveChangesAsync();
            return;
        }

        var keyId = dto.KeyId?.Trim();
        if (!string.IsNullOrEmpty(keyId) && !keyId.StartsWith("rzp_"))
            throw AppException.Bad("A Razorpay Key ID starts with rzp_live_ or rzp_test_.");
        var changed = new List<string>();
        if (!string.IsNullOrEmpty(keyId)) { await settings.SetAsync(ISettingsStore.RazorpayKeyId, keyId); changed.Add($"Key ID ({keyId})"); }
        if (!string.IsNullOrWhiteSpace(dto.KeySecret)) { await settings.SetAsync(ISettingsStore.RazorpayKeySecret, dto.KeySecret.Trim(), secret: true); changed.Add("Key Secret"); }
        if (!string.IsNullOrWhiteSpace(dto.WebhookSecret)) { await settings.SetAsync(ISettingsStore.RazorpayWebhookSecret, dto.WebhookSecret.Trim(), secret: true); changed.Add("Webhook Secret"); }
        if (changed.Count == 0) throw AppException.Bad("Enter at least one value to save.");
        db.Log(me.Name, "settings.razorpay", $"Updated Razorpay {string.Join(", ", changed)}");
        await db.SaveChangesAsync();
    }

    /// <summary>Saves the account that sends sign-in codes, but only after a test email to the signed-in admin goes out through it:
    /// a broken account would keep out everyone with two-factor sign-in on.</summary>
    public async Task SaveEmailAsync(EmailDto dto)
    {
        if (ValidateEmail(dto) is { } error) throw AppException.Bad(error);
        var saved = await settings.SmtpAsync();
        string host = dto.Host!.Trim(), user = dto.User!.Trim();
        // The saved password only goes to the server and account it was saved for.
        var password = !string.IsNullOrWhiteSpace(dto.Password) ? dto.Password.Trim()
            : saved is not null && saved.Host == host && saved.User == user ? saved.Password
            : throw AppException.Bad("Enter the password for this email account.");
        var account = new SmtpAccount(host, dto.Port, user, password, Text.Clean(dto.From) ?? user);
        var to = await db.Admins.Where(a => a.Id == me.Id).Select(a => a.Email).FirstAsync();
        if (await email.SendAsync(account, to, "AmBot365 admin: email works", "This is a test. Sign-in codes will arrive like this.") is { } failed)
            throw AppException.Bad($"Not saved, because the test email couldn't be sent. {failed}");

        await settings.SetAsync(ISettingsStore.SmtpHost, host);
        await settings.SetAsync(ISettingsStore.SmtpPort, dto.Port.ToString());
        await settings.SetAsync(ISettingsStore.SmtpUser, user);
        await settings.SetAsync(ISettingsStore.SmtpFrom, Text.Clean(dto.From));
        await settings.SetAsync(ISettingsStore.SmtpPassword, password, secret: true);
        db.Log(me.Name, "settings.email", $"Saved the email account {user} ({host})");
        await db.SaveChangesAsync();
    }

    public static string? ValidateEmail(EmailDto dto)
    {
        if (Uri.CheckHostName(dto.Host?.Trim() ?? "") == UriHostNameType.Unknown) return "Enter the email server's name, like smtp.gmail.com.";
        if (dto.Port == 465) return "Use port 587. Port 465 isn't supported.";
        if (dto.Port is < 1 or > 65535) return "Enter the port, usually 587.";
        if (string.IsNullOrWhiteSpace(dto.User)) return "Enter the username, usually the full email address.";
        return System.Net.Mail.MailAddress.TryCreate(Text.Clean(dto.From) ?? dto.User.Trim(), out _) ? null : "Enter the address emails come from.";
    }

    public async Task<object> TestRazorpayAsync()
    {
        var rz = await Keys();
        var now = DateTimeOffset.UtcNow;
        var res = await rzp.PaymentsAsync(rz.KeyId!, rz.KeySecret!, now.AddDays(-1), now, 0, 1);
        if (res.Error is not null) throw AppException.Bad(res.Status == 401 ? "Razorpay rejected these keys. Check the Key ID and Key Secret." : res.Error);
        return new { ok = true, mode = rz.KeyId!.StartsWith("rzp_live_") ? "live" : "test" };
    }

    // Pulls payments the webhook may have missed (server down, webhook not set up yet). Safe to run repeatedly.
    public async Task<object> SyncAsync(SyncDto dto)
    {
        var rz = await Keys();
        var days = Math.Clamp(dto.Days, 1, 90);
        var to = DateTimeOffset.UtcNow;
        var from = to.AddDays(-days);
        int created = 0, updated = 0, seen = 0;
        for (var skip = 0; skip < 2000; skip += 100) // shortcut: stops at 2,000 payments per run; narrow the days for more
        {
            var page = await rzp.PaymentsAsync(rz.KeyId!, rz.KeySecret!, from, to, skip);
            if (page.Error is not null)
                throw AppException.Bad(page.Status == 401 ? "Razorpay rejected these keys. Check the Key ID and Key Secret." : page.Error);
            foreach (var e in page.Items)
            {
                seen++;
                // Abandoned checkouts (created/authorized) would sit as Pending forever; record what the webhook records.
                if (e.TryGetProperty("status", out var st) && st.GetString() is not ("captured" or "failed" or "refunded")) continue;
                var outcome = await Razorpay.RecordAsync(db, Razorpay.FromPaymentEntity(e), e.GetRawText(), "Razorpay sync");
                if (outcome == Razorpay.Outcome.Created) created++;
                if (outcome == Razorpay.Outcome.Updated) updated++;
            }
            if (page.Items.Count < 100) break;
        }
        db.Log(me.Name, "razorpay.sync", $"Synced {days} days: {seen} payments read, {created} new, {updated} updated");
        await db.SaveChangesAsync();
        return new { seen, created, updated };
    }

    async Task<RazorpayCreds> Keys()
    {
        var rz = await settings.RazorpayAsync();
        if (rz.KeyId is null || rz.KeySecret is null) throw AppException.Bad("Save the Key ID and Key Secret first.");
        return rz;
    }
}

public record SiteSettingsDto(string? WhatsappUrl, string? ContactLabel = null, string? ContactUrl = null, Dictionary<string, string?>? SocialLinks = null, string? CoursePixelId = null);
public record RazorpayKeysDto(string? KeyId, string? KeySecret, string? WebhookSecret, bool Clear);
public record EmailDto(string? Host, int Port, string? User, string? Password, string? From = null);
public record SyncDto(int Days);
