using System.Net;
using System.Net.Mail;
using Application.Common;
using Microsoft.Extensions.Logging;

namespace Infrastructure.Email;

/* .NET's own SMTP client, always over TLS (STARTTLS, so port 587; it can't do port 465). */
public class SmtpSender(ILogger<SmtpSender> log) : IEmailSender
{
    public async Task<string?> SendAsync(SmtpAccount account, string to, string subject, string text)
    {
        try
        {
            using var smtp = new SmtpClient(account.Host, account.Port) { EnableSsl = true, Credentials = new NetworkCredential(account.User, account.Password) };
            using var message = new MailMessage(new MailAddress(account.From, "AmBot365 Admin"), new MailAddress(to)) { Subject = subject, Body = text };
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(20)); // SmtpClient.Timeout doesn't cover the async call
            await smtp.SendMailAsync(message, timeout.Token);
            return null;
        }
        catch (Exception e) when (e is SmtpException or OperationCanceledException or FormatException or InvalidOperationException or IOException or System.Security.Authentication.AuthenticationException)
        {
            log.LogWarning(e, "Email through {Host}:{Port} failed", account.Host, account.Port);
            return e is OperationCanceledException ? "The email server didn't answer in time. Check the server name and port."
                : $"The email server said: {(e.InnerException ?? e).Message}";
        }
    }
}
