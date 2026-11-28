using System.Text.Json;
using Application.Common;
using Application.Forms;
using Application.Ledger;
using Application.Site;
using Domain;
using Infrastructure.Persistence;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Microsoft.Extensions.Logging.Abstractions;

namespace Api.Tests;

/* The money path against a real (in-memory SQLite) database: starting a checkout in each of its
   modes, and how Registrations merges payments with unpaid form fills. */
public sealed class CheckoutServiceTests : IDisposable
{
    // SQLite can't compare DateTimeOffset values; stored as numbers here they sort and compare like Postgres.
    sealed class TestDb(DbContextOptions<AppDb> o) : AppDb(o)
    {
        protected override void ConfigureConventions(ModelConfigurationBuilder b) =>
            b.Properties<DateTimeOffset>().HaveConversion<DateTimeOffsetToBinaryConverter>();
    }

    sealed class Settings(bool keys) : ISettingsStore
    {
        public Task<string?> GetAsync(string key) => Task.FromResult<string?>(null);
        public Task SetAsync(string key, string? value, bool secret = false) => Task.CompletedTask;
        public Task<RazorpayCreds> RazorpayAsync() => Task.FromResult(keys
            ? new RazorpayCreds("rzp_test_x", "secret", null, "admin", "admin", null)
            : new RazorpayCreds(null, null, null, null, null, null));
    }

    sealed class Gateway : IRazorpayGateway
    {
        public List<long> Orders { get; } = [];
        public Task<RazorpayReply> CreateOrderAsync(string keyId, string keySecret, long paise, string receipt, Dictionary<string, string> notes)
        {
            Orders.Add(paise);
            return Task.FromResult(new RazorpayReply(JsonDocument.Parse($$"""{"id":"order_{{Orders.Count}}"}""").RootElement.Clone(), 200, null));
        }
        public Task<RazorpayPage> PaymentsAsync(string keyId, string keySecret, DateTimeOffset from, DateTimeOffset to, int skip, int count = 100) => throw new NotSupportedException();
        public Task<RazorpayReply> PaymentAsync(string keyId, string keySecret, string paymentId) => throw new NotSupportedException();
    }

    sealed class Me : ICurrentUser { public int Id => 1; public string Name => "test@example.com"; }

    readonly SqliteConnection connection = new("DataSource=:memory:");
    readonly AppDb db;
    readonly Gateway gateway = new();
    static readonly DateTimeOffset Now = DateTimeOffset.UtcNow;

    public CheckoutServiceTests()
    {
        connection.Open();
        db = new TestDb(new DbContextOptionsBuilder<AppDb>().UseSqlite(connection).Options);
        db.Database.EnsureCreated();
        Card("on-site", price: 999);
        Card("form-first", price: 1499, link: "https://pay.example/normal", formFirst: true);
        Card("link-only", price: 1499, link: "https://pay.example/only");
        Card("free", price: 0);
        // A 20% sale on the two that take registrations, with its own payment link.
        var on = db.Courses.Single(c => c.Key == "on-site").Id;
        var ff = db.Courses.Single(c => c.Key == "form-first").Id;
        db.Offers.Add(new Offer
        {
            Name = "Sale", Badge = "Sale", DiscountType = OfferPricing.Percent, DiscountValue = 20, StartsAt = Now.AddDays(-1), EndsAt = Now.AddDays(1),
            Items = [new OfferItem { CourseId = on }, new OfferItem { CourseId = ff, SalePaymentUrl = "https://pay.example/sale" }],
        });
        db.SaveChanges();
    }

    void Card(string key, decimal price, string? link = null, bool formFirst = false)
    {
        var c = new Course
        {
            Key = key, Kind = "ladder", Name = key, Price = price, Category = "single", IsVisible = true, PaymentUrl = link, FormFirst = formFirst,
            Sessions = [new CourseSession { StartsAt = Now.AddDays(3), EndsAt = Now.AddDays(3).AddHours(4), Language = "Tamil" }],
        };
        c.FormFields.AddRange(Checkout.DefaultFields(0));
        db.Courses.Add(c);
        db.SaveChanges();
    }

    public void Dispose() { db.Dispose(); connection.Dispose(); }

    CheckoutService Service(bool keys = true) => new(db, new Settings(keys), gateway, NullLogger<CheckoutService>.Instance);

    static CheckoutRequest Answers(string name = "Priya K", string email = "priya@example.com") => new(new()
    {
        ["name"] = JsonSerializer.SerializeToElement(name),
        ["email"] = JsonSerializer.SerializeToElement(email),
        ["phone"] = JsonSerializer.SerializeToElement("+91 98400 12345"),
    });

    static T Prop<T>(object o, string name) => (T)o.GetType().GetProperty(name)!.GetValue(o)!;

    [Fact]
    public async Task Form_first_saves_the_registration_and_sends_to_the_sale_link()
    {
        var reply = await Service().StartAsync("form-first", Answers());
        Assert.Equal("https://pay.example/sale", Prop<string>(reply, "redirect"));
        Assert.Empty(gateway.Orders); // no Razorpay order for a link

        var a = db.CheckoutAttempts.Include(x => x.Answers).Single();
        Assert.StartsWith("link-", a.OrderId);
        Assert.Equal(1199, a.Amount); // the sale price
        Assert.Equal(["session", "name", "email", "phone"], a.Answers.Select(x => x.FieldKey));
        Assert.Contains("Tamil", a.Answers.First().Value);
    }

    [Fact]
    public async Task On_site_card_opens_a_Razorpay_order_for_the_sale_price()
    {
        var reply = await Service().StartAsync("on-site", Answers());
        Assert.Equal([79900L], gateway.Orders); // 999 less 20%, rounded to whole rupees, in paise
        Assert.Equal(79900L, Prop<long>(reply, "amount"));
        Assert.Equal("order_1", db.CheckoutAttempts.Single().OrderId);
    }

    [Theory]
    [InlineData("link-only", 404)] // a link without the form first opens the link, never this
    [InlineData("nope", 404)]
    [InlineData("free", 400)] // nothing to pay online
    public async Task Refused_checkouts_save_nothing(string key, int status)
    {
        var e = await Assert.ThrowsAsync<AppException>(() => Service().StartAsync(key, Answers()));
        Assert.Equal(status, e.Status);
        Assert.Empty(db.CheckoutAttempts);
        Assert.Empty(gateway.Orders);
    }

    [Fact]
    public async Task On_site_card_without_Razorpay_keys_is_unavailable_but_form_first_still_works()
    {
        Assert.Equal(503, (await Assert.ThrowsAsync<AppException>(() => Service(keys: false).StartAsync("on-site", Answers()))).Status);
        await Service(keys: false).StartAsync("form-first", Answers());
        Assert.Single(db.CheckoutAttempts);
    }

    [Fact]
    public async Task A_missing_required_answer_is_refused()
    {
        var e = await Assert.ThrowsAsync<AppException>(() => Service().StartAsync("form-first", Answers(name: "")));
        Assert.Equal(400, e.Status);
        Assert.Empty(db.CheckoutAttempts);
    }

    [Fact]
    public async Task A_card_with_registrations_cannot_be_deleted()
    {
        await Service().StartAsync("form-first", Answers());
        var id = db.Courses.Single(c => c.Key == "form-first").Id;
        var courses = new Application.Programs.CourseService(db, new Settings(true), new Me());
        Assert.Equal(400, (await Assert.ThrowsAsync<AppException>(() => courses.DeleteAsync(id))).Status);
        Assert.Single(db.CheckoutAttempts); // the registration is still there

        await courses.DeleteAsync(db.Courses.Single(c => c.Key == "link-only").Id); // nobody registered: fine
        Assert.DoesNotContain(db.Courses, c => c.Key == "link-only");
    }

    [Fact]
    public async Task Registrations_show_a_payer_once_and_each_unpaid_person_once()
    {
        await Service().StartAsync("form-first", Answers("Priya", "priya@example.com"));
        await Service().StartAsync("form-first", Answers("Priya K", "PRIYA@example.com")); // tried again
        await Service().StartAsync("form-first", Answers("Arjun", "arjun@example.com"));
        var course = db.Courses.Single(c => c.Key == "form-first").Id;
        // Arjun paid through the link (recorded by the webhook against this program).
        db.Payments.Add(new Payment { CourseId = course, CustomerName = "Arjun", Email = "Arjun@Example.com", Amount = 1199, Status = PaymentStatus.Paid });
        db.SaveChanges();

        var list = await new RegistrationService(db, new Me()).ListAsync(new(course, null, null, null, null, [], new HashSet<string>()), 1, 50);
        var rows = Prop<IEnumerable<RegRow>>(list, "rows").ToList();

        Assert.Equal(2, rows.Count);
        var arjun = Assert.Single(rows, r => r.Email!.ToLower() == "arjun@example.com");
        Assert.Equal(PaymentStatus.Paid, arjun.Status); // shown as the payment, not also as unpaid
        var priya = Assert.Single(rows, r => r.Email == "priya@example.com");
        Assert.Equal(RegistrationService.Registered, priya.Status);
        Assert.Equal("Priya K", priya.CustomerName); // the latest try
    }
}
