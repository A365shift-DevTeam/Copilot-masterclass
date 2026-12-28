using System.Security.Cryptography;
using System.Text;

namespace Application.Admins;

/* Codes for two-factor sign-in: the 6 digits emailed at sign-in, and the recovery codes for when email fails. */
public static class OneTimeCodes
{
    public static string New() => RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");

    // Lowercase and digits without look-alikes, shown as abcde-fghij.
    public static List<string> NewRecovery() => Enumerable.Range(0, 8)
        .Select(_ => RandomNumberGenerator.GetString("abcdefghijkmnpqrstuvwxyz23456789", 10).Insert(5, "-")).ToList();

    /// <summary>As typed, without the spaces and dashes people add.</summary>
    public static string Clean(string code) => code.Replace(" ", "").Replace("-", "").Trim().ToLowerInvariant();

    public static string Hash(string recoveryCode) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Clean(recoveryCode))));

    public static bool Same(string a, string b) => CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));
}
