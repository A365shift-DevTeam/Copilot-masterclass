using Application.Admins;
using Application.Common;
using Application.Settings;
using Domain;
using Infrastructure.Persistence;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Api.Tests;

/* Two-factor sign-in and the Team page's actions, against an in-memory SQLite database. */
public sealed class AdminTests : IDisposable
{
    sealed class Me : ICurrentUser { public int Id => 1; public string Name => "me@example.com"; }
    sealed class Hasher : IPasswordHasher
    {
        public string Hash(AdminUser admin, string password) => "h:" + password;
        public bool Verify(AdminUser admin, string password) => admin.PasswordHash == "h:" + password;
    }
    sealed class Settings : ISettingsStore
    {
        public Dictionary<string, string?> Saved { get; } = [];
        public SmtpAccount? Smtp { get; set; } = new("smtp.example.com", 587, "from@example.com", "pw", "from@example.com");
        public Task<string?> GetAsync(string key) => Task.FromResult(Saved.GetValueOrDefault(key));
        public Task SetAsync(string key, string? value, bool secret = false) { Saved[key] = value; return Task.CompletedTask; }
        public Task<RazorpayCreds> RazorpayAsync() => throw new NotSupportedException();
        public Task<SmtpAccount?> SmtpAsync() => Task.FromResult(Smtp);
    }
    sealed class Mail : IEmailSender
    {
        public string? Error { get; set; }
        public List<(SmtpAccount Account, string To, string Subject)> Sent { get; } = [];
        public string LastCode => Sent[^1].Subject[..6];
        public Task<string?> SendAsync(SmtpAccount account, string to, string subject, string text)
        {
            if (Error is null) Sent.Add((account, to, subject));
            return Task.FromResult(Error);
        }
    }

    readonly Settings settings = new();
    readonly Mail mail = new();
    readonly SqliteConnection connection = new("DataSource=:memory:");
    readonly AppDb db;
    readonly MemoryCache cache = new(new MemoryCacheOptions());
    readonly AuthService auth;
    readonly AdminService admins;

    public AdminTests()
    {
        connection.Open();
        db = new AppDb(new DbContextOptionsBuilder<AppDb>().UseSqlite(connection).Options);
        db.Database.EnsureCreated();
        db.Admins.AddRange(new AdminUser { Id = 1, Email = "me@example.com", PasswordHash = "h:password-1" }, new AdminUser { Id = 2, Email = "other@example.com", PasswordHash = "h:password-2" });
        db.SaveChanges();
        auth = new(db, new Hasher(), settings, mail, cache, new Me());
        admins = new(db, new Hasher(), new Me());
    }

    public void Dispose() { cache.Dispose(); db.Dispose(); connection.Dispose(); }

    AdminUser Admin(int id) => db.Admins.Find(id)!;
    Task<LoginResult> Login(string? code = null) => auth.LoginAsync(new("me@example.com", "password-1", code));
    async Task<List<string>> TurnOn()
    {
        await auth.SetupTwoFactorAsync(new(Password: "password-1"));
        Assert.NotNull((await Login()).Admin); // not asked for until a code has proved the emails arrive
        return (await auth.EnableTwoFactorAsync(new(Code: mail.LastCode))).Codes;
    }

    [Fact]
    public async Task Sign_in_emails_a_code_that_works_once()
    {
        var stamp = Admin(1).SecurityStamp;
        await TurnOn();
        Assert.NotEqual(stamp, Admin(1).SecurityStamp); // other sessions are signed out
        Admin(1).LastLoginAt = null;
        var setupCode = mail.LastCode;
        Assert.Equal(new LoginResult(null, true), await Login());
        Assert.Null(Admin(1).LastLoginAt);
        Assert.Equal((2, "me@example.com"), (mail.Sent.Count, mail.Sent[^1].To));
        await Login(); // again within a minute: the same code, no second email
        Assert.Equal(2, mail.Sent.Count);
        var code = mail.LastCode;
        if (setupCode != code) await Assert.ThrowsAsync<AppException>(() => Login(setupCode));
        Assert.NotNull((await Login(code)).Admin);
        Assert.Equal(401, (await Assert.ThrowsAsync<AppException>(() => Login(code))).Status); // used
    }

    [Fact]
    public async Task A_wrong_password_never_sends_a_code()
    {
        await TurnOn();
        await Assert.ThrowsAsync<AppException>(() => auth.LoginAsync(new("me@example.com", "wrong")));
        Assert.Single(mail.Sent); // only the setup one
    }

    [Fact]
    public async Task Recovery_codes_work_once_and_when_email_is_down()
    {
        var recovery = await TurnOn();
        Assert.DoesNotContain(OneTimeCodes.Clean(recovery[0]), Admin(1).RecoveryCodes);
        mail.Error = "down";
        Assert.Equal(new LoginResult(null, false), await Login());
        Assert.NotNull((await Login(recovery[0].ToUpperInvariant())).Admin);
        await Assert.ThrowsAsync<AppException>(() => Login(recovery[0]));
        Assert.NotNull((await Login(recovery[1])).Admin);
    }

    [Fact]
    public async Task It_cannot_be_turned_on_without_working_email()
    {
        settings.Smtp = null;
        await Assert.ThrowsAsync<AppException>(() => auth.SetupTwoFactorAsync(new(Password: "password-1")));
        settings.Smtp = new("h", 587, "u", "p", "u");
        mail.Error = "down";
        await Assert.ThrowsAsync<AppException>(() => auth.SetupTwoFactorAsync(new(Password: "password-1")));
        await Assert.ThrowsAsync<AppException>(() => auth.EnableTwoFactorAsync(new(Code: "")));
        Assert.False(Admin(1).TwoFactorOn);
    }

    [Fact]
    public async Task An_email_account_is_saved_only_when_its_test_email_goes_out()
    {
        var service = new SettingsService(db, settings, null!, mail, new Me());
        mail.Error = "bad login";
        await Assert.ThrowsAsync<AppException>(() => service.SaveEmailAsync(new("smtp.gmail.com", 587, "a@gmail.com", "app-pw")));
        Assert.Empty(settings.Saved);
        mail.Error = null;
        // The saved password isn't sent to a different server.
        await Assert.ThrowsAsync<AppException>(() => service.SaveEmailAsync(new("smtp.evil.example", 587, "from@example.com", null)));
        Assert.Empty(mail.Sent);
        await service.SaveEmailAsync(new("smtp.example.com", 587, "from@example.com", null));
        Assert.Equal("pw", mail.Sent[^1].Account.Password);
        await service.SaveEmailAsync(new("smtp.gmail.com", 587, "a@gmail.com", "app-pw"));
        Assert.Equal("app-pw", settings.Saved[ISettingsStore.SmtpPassword]);
    }

    [Theory]
    [InlineData("smtp.gmail.com", 587, "a@gmail.com", null, true)]
    [InlineData("smtp.sendgrid.net", 587, "apikey", "hello@ambot365.in", true)]
    [InlineData("smtp.sendgrid.net", 587, "apikey", null, false)] // no address to send from
    [InlineData("smtp.gmail.com", 465, "a@gmail.com", null, false)]
    [InlineData("https://smtp.gmail.com", 587, "a@gmail.com", null, false)]
    [InlineData("", 587, "a@gmail.com", null, false)]
    public void Email_accounts_are_checked(string host, int port, string user, string? from, bool ok) =>
        Assert.Equal(ok, SettingsService.ValidateEmail(new(host, port, user, null, from)) is null);

    [Fact]
    public async Task Five_wrong_codes_lock_the_code_step()
    {
        var recovery = await TurnOn();
        for (var i = 0; i < 5; i++) Assert.Equal(401, (await Assert.ThrowsAsync<AppException>(() => Login("nope"))).Status);
        Assert.Equal(429, (await Assert.ThrowsAsync<AppException>(() => Login(recovery[0]))).Status);
    }

    [Fact]
    public async Task Turning_it_off_needs_the_password()
    {
        await TurnOn();
        await Assert.ThrowsAsync<AppException>(() => auth.SetupTwoFactorAsync(new(Password: "password-1"))); // already on
        await Assert.ThrowsAsync<AppException>(() => auth.DisableTwoFactorAsync(new(Password: "wrong")));
        await auth.DisableTwoFactorAsync(new(Password: "password-1"));
        Assert.NotNull((await Login()).Admin);
    }

    [Fact]
    public async Task Resetting_a_password_signs_them_out_and_keeps_two_factor()
    {
        var other = Admin(2);
        (other.TwoFactorOn, other.RecoveryCodes) = (true, "X");
        var stamp = other.SecurityStamp;
        await admins.ResetPasswordAsync(2, new(null, null, "a-new-password"));
        Assert.Equal("h:a-new-password", other.PasswordHash);
        Assert.NotEqual(stamp, other.SecurityStamp);
        Assert.True(other.TwoFactorOn);
        await admins.TurnOffTwoFactorAsync(2);
        Assert.False(other.TwoFactorOn);
        Assert.Null(other.RecoveryCodes);
        // Your own go through My account, with the current password.
        await Assert.ThrowsAsync<AppException>(() => admins.ResetPasswordAsync(1, new(null, null, "a-new-password")));
        await Assert.ThrowsAsync<AppException>(() => admins.TurnOffTwoFactorAsync(1));
    }

    [Fact]
    public async Task Editing_keeps_emails_unique()
    {
        Assert.Equal(409, (await Assert.ThrowsAsync<AppException>(() => admins.UpdateAsync(2, new("ME@example.com", null, null)))).Status);
        var stamp = Admin(2).SecurityStamp;
        await admins.UpdateAsync(2, new("other@example.com", "Other", null));
        Assert.Equal(stamp, Admin(2).SecurityStamp); // a new name signs nobody out
        await admins.UpdateAsync(2, new("new@example.com", "Other", null));
        Assert.Equal(("new@example.com", "Other"), (Admin(2).Email, Admin(2).Name));
        Assert.NotEqual(stamp, Admin(2).SecurityStamp);
    }
}
