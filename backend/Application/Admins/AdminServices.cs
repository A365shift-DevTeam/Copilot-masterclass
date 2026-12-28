using Application.Common;
using Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Application.Admins;

/* Signing in and passwords. The API holds the session cookie; these say who may have one. */
public class AuthService(IAppDbContext db, IPasswordHasher hasher, ISettingsStore settings, IEmailSender email, IMemoryCache cache, ICurrentUser me)
{
    /// <summary>No Admin: the password is right and the two-factor code is still needed. CodeSent is false when the email failed (a recovery code still works).</summary>
    public async Task<LoginResult> LoginAsync(LoginDto dto)
    {
        var address = (dto.Email ?? "").Trim().ToLowerInvariant();
        var admin = await db.Admins.FirstOrDefaultAsync(a => a.Email == address);
        // Failed logins go to the server log only: the table must not be writable by anyone unauthenticated.
        if (admin is null || !hasher.Verify(admin, dto.Password ?? ""))
            throw new AppException(401, "That email and password don't match an admin account.");

        if (admin.TwoFactorOn)
        {
            if (string.IsNullOrWhiteSpace(dto.Code)) return new(null, await SendCodeAsync(admin, "login") is null);
            CheckCode(admin, dto.Code);
        }

        admin.LastLoginAt = DateTimeOffset.UtcNow;
        db.Log(admin.Email, "auth.login", "Signed in");
        await db.SaveChangesAsync();
        return new(admin, false);
    }

    sealed record Otp(string Code, DateTimeOffset SentAt);

    // Emails a 6-digit code that works once, for 10 minutes. Null when sent, else what went wrong.
    // A second request within a minute keeps the code already on its way, so nobody can flood the inbox.
    // shortcut: codes and wrong tries live in this server's memory, move them to the database if the API ever runs on several servers.
    async Task<string?> SendCodeAsync(AdminUser admin, string purpose)
    {
        var key = $"otp-{purpose}-{admin.Id}";
        if (cache.TryGetValue(key, out Otp? last) && last!.SentAt > DateTimeOffset.UtcNow.AddMinutes(-1)) return null;
        if (await settings.SmtpAsync() is not { } account) return "Set up email sending first: Settings, Email.";
        var code = OneTimeCodes.New();
        var error = await email.SendAsync(account, admin.Email, $"{code} is your AmBot365 admin code",
            $"Your AmBot365 admin code is {code}\n\nIt works once, for 10 minutes. Never share it.\nIf this wasn't you, someone knows your password: change it under My account.");
        if (error is null) cache.Set(key, new Otp(code, DateTimeOffset.UtcNow), TimeSpan.FromMinutes(10));
        return error;
    }

    // Six digits can be guessed, so wrong codes are capped per account as well as per IP ("login" rate limit).
    int[] WrongTries(AdminUser admin)
    {
        var wrong = cache.GetOrCreate($"otp-wrong-{admin.Id}", e => { e.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(15); return new int[1]; })!;
        return Volatile.Read(ref wrong[0]) < 5 ? wrong : throw new AppException(429, "Too many wrong codes. Wait 15 minutes and try again.");
    }

    bool UseOtp(AdminUser admin, string purpose, string code)
    {
        var key = $"otp-{purpose}-{admin.Id}";
        if (!cache.TryGetValue(key, out Otp? sent) || !OneTimeCodes.Same(sent!.Code, code)) return false;
        cache.Remove(key);
        return true;
    }

    // The emailed code or an unused recovery code; uses it up (the caller saves). Throws when it's neither.
    void CheckCode(AdminUser admin, string typed)
    {
        var wrong = WrongTries(admin);
        var code = OneTimeCodes.Clean(typed);
        if (UseOtp(admin, "login", code)) return;
        var left = (admin.RecoveryCodes ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries).ToList();
        if (left.Remove(OneTimeCodes.Hash(code)))
        {
            admin.RecoveryCodes = string.Join(',', left);
            db.Log(admin.Email, "auth.2fa.recovery", $"Signed in with a recovery code ({left.Count} left)");
            return;
        }
        Interlocked.Increment(ref wrong[0]);
        throw new AppException(401, "That code is wrong, used or expired. Enter the newest code we emailed, or a recovery code.");
    }

    /// <summary>Starts two-factor setup by emailing a code. Nothing changes at sign-in until EnableTwoFactorAsync.</summary>
    public async Task SetupTwoFactorAsync(TwoFactorDto dto)
    {
        var admin = await MeWithPasswordAsync(dto.Password);
        if (admin.TwoFactorOn) throw AppException.Bad("Two-factor sign-in is already on.");
        if (await SendCodeAsync(admin, "setup") is { } error) throw AppException.Bad(error);
    }

    /// <summary>Turns it on once a code proves the emails arrive. Signs out other sessions; returns the recovery codes, shown only now.</summary>
    public async Task<(AdminUser Admin, List<string> Codes)> EnableTwoFactorAsync(TwoFactorDto dto)
    {
        var admin = await db.Admins.FindAsync(me.Id) ?? throw new AppException(401);
        if (admin.TwoFactorOn) throw AppException.Bad("Two-factor sign-in is already on.");
        var wrong = WrongTries(admin);
        if (!UseOtp(admin, "setup", OneTimeCodes.Clean(dto.Code ?? "")))
        {
            Interlocked.Increment(ref wrong[0]);
            throw AppException.Bad("That code is wrong or expired. Enter the newest code we emailed.");
        }
        var codes = OneTimeCodes.NewRecovery();
        admin.TwoFactorOn = true;
        admin.RecoveryCodes = string.Join(',', codes.Select(OneTimeCodes.Hash));
        admin.SecurityStamp = Guid.NewGuid().ToString("N");
        db.Log(admin.Email, "auth.2fa.on", "Turned on two-factor sign-in");
        await db.SaveChangesAsync();
        return (admin, codes);
    }

    public async Task DisableTwoFactorAsync(TwoFactorDto dto)
    {
        var admin = await MeWithPasswordAsync(dto.Password);
        TurnOffTwoFactor(admin);
        db.Log(admin.Email, "auth.2fa.off", "Turned off two-factor sign-in");
        await db.SaveChangesAsync();
    }

    internal static void TurnOffTwoFactor(AdminUser admin) =>
        (admin.TwoFactorOn, admin.RecoveryCodes) = (false, null);

    async Task<AdminUser> MeWithPasswordAsync(string? password)
    {
        var admin = await db.Admins.FindAsync(me.Id) ?? throw new AppException(401);
        return hasher.Verify(admin, password ?? "") ? admin : throw AppException.Bad("Your password is incorrect.");
    }

    public async Task<object> MeAsync(string? siteUrl)
    {
        var admin = await db.Admins.Where(a => a.Id == me.Id).Select(a => new { a.Id, a.Email, a.Name }).FirstAsync();
        return new { admin.Id, admin.Email, admin.Name, SiteUrl = siteUrl }; // for the "View website" link
    }

    /// <summary>Changes the signed-in admin's password and signs out every other session. Returns the admin to sign in again.</summary>
    public async Task<AdminUser> ChangePasswordAsync(PasswordDto dto)
    {
        var admin = await db.Admins.FindAsync(me.Id) ?? throw new AppException(401);
        if (!hasher.Verify(admin, dto.Current ?? ""))
            throw AppException.Bad("Your current password is incorrect.");
        if ((dto.Next ?? "").Length < 10)
            throw AppException.Bad("Use at least 10 characters for the new password.");
        admin.PasswordHash = hasher.Hash(admin, dto.Next!);
        admin.SecurityStamp = Guid.NewGuid().ToString("N"); // signs out every other session
        db.Log(admin.Email, "auth.password", "Changed their password");
        await db.SaveChangesAsync();
        return admin;
    }
}

/* Team: admin accounts. */
public class AdminService(IAppDbContext db, IPasswordHasher hasher, ICurrentUser me)
{
    public async Task<object> ListAsync() =>
        await db.Admins.AsNoTracking().OrderBy(a => a.CreatedAt).Select(a => new { a.Id, a.Email, a.Name, a.CreatedAt, a.LastLoginAt, a.TwoFactorOn }).ToListAsync();

    public async Task<int> AddAsync(AdminDto dto)
    {
        var email = (dto.Email ?? "").Trim().ToLowerInvariant();
        CheckEmail(email);
        if ((dto.Password ?? "").Length < 10) throw AppException.Bad("Give them a starting password of at least 10 characters.");
        if (await db.Admins.AnyAsync(a => a.Email == email)) throw new AppException(409, $"{email} is already an admin.");

        var admin = new AdminUser { Email = email, Name = Text.Clean(dto.Name) };
        admin.PasswordHash = hasher.Hash(admin, dto.Password!);
        db.Admins.Add(admin);
        db.Log(me.Name, "admin.added", $"Added {email} as an admin");
        await db.SaveChangesAsync();
        return admin.Id;
    }

    static void CheckEmail(string email)
    {
        if (!email.Contains('@') || email.Length > 200) throw AppException.Bad("Enter the person's email address.");
    }

    /// <summary>Changes an admin's name and email. Returns them, so an admin who edits their own email stays signed in.</summary>
    public async Task<AdminUser> UpdateAsync(int id, AdminDto dto)
    {
        var email = (dto.Email ?? "").Trim().ToLowerInvariant();
        CheckEmail(email);
        var admin = await db.Admins.FindAsync(id) ?? throw AppException.NotFound();
        if (await db.Admins.AnyAsync(a => a.Email == email && a.Id != id)) throw new AppException(409, $"{email} is already an admin.");
        var was = admin.Email;
        admin.Name = Text.Clean(dto.Name);
        if (email != was)
        {
            admin.Email = email;
            admin.SecurityStamp = Guid.NewGuid().ToString("N"); // the session holds the old email, which the activity log shows
        }
        db.Log(me.Name, "admin.saved", email == was ? $"Edited {email}" : $"Changed {was} to {email}");
        await db.SaveChangesAsync();
        return admin;
    }

    /// <summary>Sets a new password for another admin and signs them out. Their two-factor sign-in stays on.</summary>
    public async Task ResetPasswordAsync(int id, AdminDto dto)
    {
        if (id == me.Id) throw AppException.Bad("Change your own password under My account.");
        if ((dto.Password ?? "").Length < 10) throw AppException.Bad("Use at least 10 characters for the new password.");
        var admin = await db.Admins.FindAsync(id) ?? throw AppException.NotFound();
        admin.PasswordHash = hasher.Hash(admin, dto.Password!);
        admin.SecurityStamp = Guid.NewGuid().ToString("N");
        db.Log(me.Name, "admin.password", $"Reset the password of {admin.Email}");
        await db.SaveChangesAsync();
    }

    /// <summary>For an admin who can't get at their email or recovery codes: they sign in with the password alone and set it up again.</summary>
    public async Task TurnOffTwoFactorAsync(int id)
    {
        if (id == me.Id) throw AppException.Bad("Turn off your own two-factor sign-in with your password.");
        var admin = await db.Admins.FindAsync(id) ?? throw AppException.NotFound();
        AuthService.TurnOffTwoFactor(admin);
        db.Log(me.Name, "admin.2fa.off", $"Turned off two-factor sign-in for {admin.Email}");
        await db.SaveChangesAsync();
    }

    public async Task RemoveAsync(int id)
    {
        if (id == me.Id) throw AppException.Bad("You can't remove yourself. Ask another admin to do it.");
        var admin = await db.Admins.FindAsync(id) ?? throw AppException.NotFound();
        if (await db.Admins.CountAsync() <= 1) throw AppException.Bad("There must be at least one admin.");
        db.Admins.Remove(admin);
        db.Log(me.Name, "admin.removed", $"Removed {admin.Email}");
        await db.SaveChangesAsync();
    }
}

public record LoginDto(string? Email, string? Password, string? Code = null);
public record LoginResult(AdminUser? Admin, bool CodeSent);
public record TwoFactorDto(string? Password = null, string? Code = null);
public record PasswordDto(string? Current, string? Next);
public record AdminDto(string? Email, string? Name, string? Password);
