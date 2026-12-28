using Application.Forms;

namespace Api.Tests;

public class FormTests
{
    static readonly List<FieldDto> Feedback =
    [
        new("f_rate", "How was it?", "radio", true, null, ["Great", "OK", "Poor"]),
        new("f_note", "Anything else?", "textarea"),
    ];

    static SiteFormDto Dto(List<FieldDto>? fields = null) => new("Feedback", null, null, null, null, true, fields ?? Feedback);

    [Fact]
    public void Standalone_forms_need_no_name_or_email()
    {
        Assert.Null(FormService.Validate(Dto()));
        Assert.NotNull(Checkout.ValidateForm(Feedback)); // a registration form still does
        Assert.NotNull(FormService.Validate(Dto(fields: [])));
        Assert.Null(FormService.Validate(Dto() with { Columns = 2 }));
        Assert.NotNull(FormService.Validate(Dto() with { Columns = 3 }));
    }

    [Fact]
    public void Banner_is_an_image_up_to_1_MB_and_background_a_listed_colour()
    {
        var png = "data:image/png;base64,iVBORw0KGgo=";
        Assert.Null(FormService.Validate(Dto() with { Banner = png, Background = "sky" }));
        Assert.Null(FormService.Validate(Dto() with { Banner = "data:image/png;base64," + new string('A', 200_000) })); // over the icon cap, fine for a banner
        Assert.NotNull(FormService.Validate(Dto() with { Banner = "data:image/png;base64," + new string('A', Domain.SiteForm.MaxBannerLength) }));
        Assert.NotNull(FormService.Validate(Dto() with { Banner = "https://example.com/x.png" }));
        Assert.NotNull(FormService.Validate(Dto() with { Background = "#ff0000" }));
    }

    [Theory]
    [InlineData(null, true)] // no button
    [InlineData("Enquire now", true)]
    [InlineData("  ", false)]
    [InlineData("A label too long for a navbar", false)]
    public void Navbar_button_text_is_short(string? label, bool ok) =>
        Assert.Equal(ok, FormService.Validate(Dto() with { NavLabel = label }) is null);

    [Theory]
    [InlineData("4", null)]
    [InlineData("5", null)]
    [InlineData("0", "Choose 1 to 5 stars for Stars.")]
    [InlineData("6", "Choose 1 to 5 stars for Stars.")]
    [InlineData("4.5", "Choose 1 to 5 stars for Stars.")]
    public void Ratings_are_one_to_five_stars(string value, string? error)
    {
        List<FieldDto> form = [new("f_stars", "Stars", "rating", true)];
        Assert.Null(FormService.Validate(Dto(form)));
        var input = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, System.Text.Json.JsonElement>>($"{{\"f_stars\":\"{value}\"}}");
        Assert.Equal(error, Checkout.ReadAnswers(form, input).Error);
    }

    [Theory]
    [InlineData("note", "Bring a laptop.\nLunch is included.", null, true)]
    [InlineData("note", " ", null, false)]
    [InlineData("button", "See pricing", "#pricing", true)]
    [InlineData("button", "Website", "https://ambot365.com", true)]
    [InlineData("button", "Website", null, false)]
    [InlineData("button", "Website", "javascript:alert(1)", false)]
    [InlineData("button", " ", "https://ambot365.com", false)]
    public void Notes_and_buttons_are_checked(string type, string label, string? link, bool ok) =>
        Assert.Equal(ok, FormService.Validate(Dto([.. Feedback, new("f_block", label, type, false, link)])) is null);

    [Fact]
    public void Notes_and_buttons_are_never_answered()
    {
        List<FieldDto> blocks = [new("f_n", "Read this", "note", true), new("f_b", "Go", "button", true, "https://ambot365.com")];
        Assert.NotNull(FormService.Validate(Dto(blocks))); // nothing to answer
        Assert.NotNull(Checkout.ValidateForm([.. Checkout.DefaultForm(), .. blocks])); // not on registration forms
        var input = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, System.Text.Json.JsonElement>>("{\"f_rate\":\"Great\",\"f_n\":\"x\"}");
        var r = Checkout.ReadAnswers([.. blocks, .. Feedback], input);
        Assert.Null(r.Error);
        Assert.Equal("f_rate", Assert.Single(r.Answers).Key);
        Assert.Equal(["f_rate", "f_note"], FormService.Columns([.. blocks, .. Feedback], []).Select(c => c.Key));
    }

    [Fact]
    public void Links_are_random_and_match_the_website_route()
    {
        var slugs = Enumerable.Range(0, 200).Select(_ => FormService.NewSlug()).ToList();
        // Same shape as frontend/src/main.jsx and the web.config rewrite: 10 lowercase letters or digits.
        Assert.All(slugs, s => Assert.Matches("^[a-z0-9]{10}$", s));
        Assert.Equal(slugs.Count, slugs.Distinct().Count());
    }

    [Fact]
    public void Csv_has_a_column_per_question_and_keeps_removed_ones()
    {
        var rows = new List<FormService.Row>
        {
            new(1, DateTimeOffset.Parse("2027-01-05T04:30:00Z"), [new("f_rate", "How was it?", "Great"), new("f_note", "Anything else?", "Loved it, \"really\"\nThanks")]),
            new(2, DateTimeOffset.Parse("2027-01-04T04:30:00Z"), [new("f_old", "Old question", "=cmd()")]),
        };
        var csv = FormService.ToCsv(FormService.Columns(Feedback, rows), rows);
        var lines = csv.Split('\n');
        Assert.Equal("\"Submitted (IST)\",\"How was it?\",\"Anything else?\",\"Old question\"", lines[0]);
        Assert.StartsWith("\"2027-01-05 10:00\",\"Great\",\"Loved it, \"\"really\"\"\nThanks\",\"\"", csv[(lines[0].Length + 1)..]);
        Assert.Contains("\"'=cmd()\"", csv); // formula injection blocked
    }
}
