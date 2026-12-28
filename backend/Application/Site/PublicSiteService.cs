using System.Security.Cryptography;
using System.Text;
using Application.Common;
using Application.Forms;
using Application.Programs;
using Application.Settings;
using Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Application.Site;

/* What the landing site reads on every load: programs, prices, dates, offers and forms.
   Every visit asks for it, so one answer is shared for up to 10 seconds: an admin change shows within
   that, and an offer starting or ending, or a date passing, ends the shared answer at that moment. */
public class PublicSiteService(IAppDbContext db, ISettingsStore settings, IMemoryCache cache)
{
    static readonly TimeSpan Shared = TimeSpan.FromSeconds(10);

    public async Task<object> GetAsync() => (await cache.GetOrCreateAsync("public-site", async entry =>
    {
        var (site, nextChange) = await BuildAsync(DateTimeOffset.UtcNow);
        entry.AbsoluteExpiration = nextChange < DateTimeOffset.UtcNow + Shared ? nextChange : DateTimeOffset.UtcNow + Shared;
        return site;
    }))!;

    async Task<(object Site, DateTimeOffset NextChange)> BuildAsync(DateTimeOffset now)
    {
        var courses = await db.Courses.AsNoTracking().Include(c => c.Sessions).OrderBy(c => c.SortOrder).ToListAsync();
        var offers = await Catalog.LiveOffers(db, now);
        var rz = await settings.RazorpayAsync();
        var canCheckout = rz.KeyId is not null && rz.KeySecret is not null;
        var forms = (await db.FormFields.AsNoTracking().OrderBy(f => f.SortOrder).ToListAsync()).ToLookup(f => f.CourseId);
        // When this answer stops being right: a live offer ends, an offer starts, or a date ends.
        var nextChange = offers.Select(o => o.EndsAt)
            .Concat(await db.Offers.Where(o => !o.IsPaused && o.StartsAt > now).Select(o => o.StartsAt).ToListAsync())
            .Concat(courses.SelectMany(c => c.Sessions).Select(x => x.Ends).Where(t => t > now))
            .DefaultIfEmpty(DateTimeOffset.MaxValue).Min();
        return (new
        {
            courses = courses.Select(c =>
            {
                var best = OfferPricing.Best(c, offers, now);
                return new
                {
                    c.Key, c.Name, c.ListPrice, c.ShowListPrice, c.IsVisible, c.Description, c.Duration,
                    // The next date (what the site shows today) and every date still to come.
                    StartsAt = CourseSession.Upcoming(c.Sessions, now).FirstOrDefault()?.StartsAt,
                    EndsAt = CourseSession.Upcoming(c.Sessions, now).FirstOrDefault()?.EndsAt,
                    Language = CourseSession.Upcoming(c.Sessions, now).FirstOrDefault()?.Language,
                    Upcoming = CourseSession.Upcoming(c.Sessions, now).Take(8).Select(x => new { x.Id, x.StartsAt, x.EndsAt, x.Language, x.PaymentUrl, x.IsFull, x.ButtonText, x.Price, x.IsFeatured }),
                    c.Category, c.CardTitle, c.Cta, Icon = IconUrl(c.Key, "icon", c.Icon), IconAfter = IconUrl(c.Key, "after", c.IconAfter), c.IsFeatured, c.PreviewUrl,
                    Price = best?.Price ?? c.Price,
                    OriginalPrice = best is null ? (decimal?)null : c.Price,
                    PaymentUrl = best?.Item.SalePaymentUrl ?? c.PaymentUrl,
                    Offer = best is null ? null : new { best.Value.Offer.Badge, best.Value.Offer.EndsAt },
                    // Register opens this form, then pays on the site (no payment link) or goes on to the link (FormFirst).
                    // The webinar always can: the hero's Register sells it even with its card hidden or out of Pricing.
                    Checkout = (c.Key == "webinar" || c.IsVisible && c.Category != null) && (string.IsNullOrEmpty(c.PaymentUrl) ? canCheckout : c.FormFirst),
                    Form = string.IsNullOrEmpty(c.PaymentUrl) || c.FormFirst ? forms[c.Id].Select(Checkout.ToDto) : null,
                    // The program's own link, not PaymentUrl above: a sale link doesn't move an on-site card off Razorpay.
                    PaysByLink = !string.IsNullOrEmpty(c.PaymentUrl),
                };
            }).ToList(),
            whatsappUrl = await settings.GetAsync(SiteSettings.WhatsappUrl),
            contactLabel = await settings.GetAsync(SiteSettings.ContactLabel),
            contactUrl = await settings.GetAsync(SiteSettings.ContactUrl),
            socialLinks = await SettingsService.ReadSocialAsync(settings),
            coursePixelId = await settings.GetAsync(SiteSettings.CoursePixelId),
            // The form with a button in the navbar; a closed form's button is hidden.
            navForm = await db.Forms.Where(f => f.IsOpen && f.NavLabel != null).Select(f => new { f.Slug, Label = f.NavLabel }).FirstOrDefaultAsync(),
            pricingTabs = await Catalog.PricingTabs(db),
            // null: never saved, so the site keeps its own; [] hides the strip.
            testimonials = await TestimonialService.ReadAsync(settings),
        }, nextChange);
    }

    // An uploaded image goes out as a link, not inline: inline they were most of this answer's bytes.
    // ?v= changes with the image, so the browser can keep it for good.
    static string? IconUrl(string key, string slot, string? icon) => icon?.StartsWith("data:image/") == true
        ? $"/api/public/card-icon/{Uri.EscapeDataString(key)}/{slot}?v={Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(icon)))[..12]}"
        : icon;

    public async Task<(byte[] Data, string Type)?> IconAsync(string key, string slot) =>
        Cards.Image(await db.Courses.Where(c => c.Key == key).Select(c => slot == "after" ? c.IconAfter : c.Icon).FirstOrDefaultAsync());
}
