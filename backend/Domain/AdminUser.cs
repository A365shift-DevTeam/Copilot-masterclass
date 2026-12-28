namespace Domain;

public class AdminUser
{
    public int Id { get; set; }
    public required string Email { get; set; }
    public string? Name { get; set; }
    public string PasswordHash { get; set; } = "";
    // Rotated on a password, email or two-factor change; sessions carrying an old stamp are signed out.
    public string SecurityStamp { get; set; } = Guid.NewGuid().ToString("N");
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? LastLoginAt { get; set; }

    public bool TwoFactorOn { get; set; } // sign-in also asks for a one-time code sent to Email
    public string? RecoveryCodes { get; set; } // hashes of the unused one-time codes, comma separated
}
