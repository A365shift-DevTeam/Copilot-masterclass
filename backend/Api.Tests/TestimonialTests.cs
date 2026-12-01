using Application.Settings;

namespace Api.Tests;

public class TestimonialTests
{
    static TestimonialDto T(int rating = 5, string quote = "Great", string name = "Asha", string? role = null) => new(rating, quote, name, role);

    [Fact]
    public void Valid_list_and_empty_list_pass()
    {
        Assert.Null(TestimonialService.Validate([T(), T(rating: 1, role: "HR")]));
        Assert.Null(TestimonialService.Validate([]));
    }

    [Fact]
    public void Bad_entries_are_refused()
    {
        Assert.NotNull(TestimonialService.Validate(null));
        Assert.NotNull(TestimonialService.Validate([T(rating: 0)]));
        Assert.NotNull(TestimonialService.Validate([T(rating: 6)]));
        Assert.NotNull(TestimonialService.Validate([T(quote: " ")]));
        Assert.NotNull(TestimonialService.Validate([T(name: "")]));
        Assert.NotNull(TestimonialService.Validate([T(quote: new string('a', 401))]));
        Assert.NotNull(TestimonialService.Validate(Enumerable.Repeat(T(), 31).ToList()));
    }
}
