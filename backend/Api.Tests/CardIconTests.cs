using Domain;

namespace Api.Tests;

public class CardIconTests
{
    [Theory]
    [InlineData("bot", true)]
    [InlineData("stack", true)]
    [InlineData("app:excel,word", true)]
    [InlineData("data:image/png;base64,iVBORw0KGgo=", true)]
    [InlineData("data:image/svg+xml;base64,PHN2Zy8+", true)]
    [InlineData("data:image/gif;base64,R0lGOD==", false)]   // type not allowed
    [InlineData("data:image/png;base64,not base64!", false)]
    [InlineData("data:text/html;base64,PGh0bWw+", false)]
    [InlineData("https://example.com/x.png", false)]
    public void Icon_is_a_listed_icon_app_logos_or_a_small_image(string icon, bool ok) =>
        Assert.Equal(ok, Cards.IconValid(icon));

    [Theory]
    [InlineData("none", true)]
    [InlineData("app:word", true)]
    [InlineData("stack", false)]
    [InlineData("copilot", false)]
    public void Icon_after_the_plus_is_none_or_any_icon_but_the_stack(string icon, bool ok) =>
        Assert.Equal(ok, Cards.IconAfterValid(icon));

    [Fact]
    public void Image_over_the_cap_is_refused() =>
        Assert.False(Cards.IconValid("data:image/png;base64," + new string('A', Cards.MaxImageLength)));

    [Fact]
    public void Uploaded_icon_decodes_to_its_bytes_and_type()
    {
        var img = Cards.Image("data:image/svg+xml;base64,PHN2Zy8+")!.Value;
        Assert.Equal("image/svg+xml", img.Type);
        Assert.Equal("<svg/>", System.Text.Encoding.UTF8.GetString(img.Data));
        Assert.Null(Cards.Image("bot"));
        Assert.Null(Cards.Image(null));
    }
}
