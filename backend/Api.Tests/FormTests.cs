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
