namespace Api.Tests;

public class ContactButtonTests
{
    [Theory]
    [InlineData(null, null, true)] // empty: the site's defaults
    [InlineData("Talk to us", "https://wa.me/919876543210", true)]
    [InlineData("Email us", "mailto:hello@ambot365.com", true)]
    [InlineData("Call", "tel:+919876543210", true)]
    [InlineData("Pricing", "#pricing", true)]
    [InlineData("Go", "http://insecure.example.com", false)]
    [InlineData("Go", "javascript:alert(1)", false)]
    [InlineData("Go", "/some/page", false)]
    [InlineData("A label that is far too long for a navbar", null, false)]
    public void Contact_button_links_are_safe(string? label, string? url, bool ok) =>
        Assert.Equal(ok, Application.Settings.SettingsService.ValidateContact(label, url) is null);

    [Theory]
    [InlineData(null, true)]
    [InlineData("", true)] // empty: the icon has no link
    [InlineData("https://www.linkedin.com/company/ambot365", true)]
    [InlineData("http://insecure.example.com", false)]
    [InlineData("javascript:alert(1)", false)]
    public void Social_links_are_safe(string? url, bool ok) =>
        Assert.Equal(ok, Application.Settings.SettingsService.ValidateSocial(new() { ["linkedin"] = url }) is null);

    [Theory]
    [InlineData(null, true)]
    [InlineData("", true)] // empty: no tracking
    [InlineData(" 2083794112497728 ", true)]
    [InlineData("12345", false)]
    [InlineData("2083794112497728');alert(1)//", false)]
    public void Course_pixel_id_is_only_digits(string? id, bool ok) =>
        Assert.Equal(ok, Application.Settings.SettingsService.ValidatePixelId(id) is null);
}
