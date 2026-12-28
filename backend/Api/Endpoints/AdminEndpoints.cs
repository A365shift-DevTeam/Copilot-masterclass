using Application.Admins;
using Application.Common;
using Microsoft.AspNetCore.Authentication;

namespace Api.Endpoints;

/* Signing in, and the Team page. */
static class AdminEndpoints
{
    public static void MapAdmins(this RouteGroupBuilder api, string? siteUrl)
    {
        api.MapPost("/auth/login", async (LoginDto dto, AuthService auth, HttpContext http) =>
        {
            var (admin, codeSent) = await auth.LoginAsync(dto);
            if (admin is null) return Results.Ok(new { NeedsCode = true, CodeSent = codeSent }); // no session yet
            await Session.SignIn(http, admin);
            return Results.Ok(new { admin.Id, admin.Email, admin.Name });
        }).AllowAnonymous().RequireRateLimiting("login");

        api.MapPost("/auth/logout", async (HttpContext http) =>
        {
            await http.SignOutAsync();
            return Results.NoContent();
        }).AllowAnonymous();

        api.MapGet("/auth/me", async (AuthService auth) => Results.Ok(await auth.MeAsync(siteUrl)));

        api.MapPost("/auth/password", async (PasswordDto dto, AuthService auth, HttpContext http) =>
        {
            await Session.SignIn(http, await auth.ChangePasswordAsync(dto)); // keep this session
            return Results.NoContent();
        });

        api.MapPost("/auth/2fa/setup", async (TwoFactorDto dto, AuthService auth) =>
        {
            await auth.SetupTwoFactorAsync(dto);
            return Results.NoContent();
        });

        api.MapPost("/auth/2fa/enable", async (TwoFactorDto dto, AuthService auth, HttpContext http) =>
        {
            var (admin, codes) = await auth.EnableTwoFactorAsync(dto);
            await Session.SignIn(http, admin); // keep this session
            http.Response.Headers.CacheControl = "no-store";
            return Results.Ok(new { RecoveryCodes = codes });
        });

        api.MapPost("/auth/2fa/disable", async (TwoFactorDto dto, AuthService auth) =>
        {
            await auth.DisableTwoFactorAsync(dto);
            return Results.NoContent();
        });

        api.MapGet("/admins", async (AdminService admins) => Results.Ok(await admins.ListAsync()));

        api.MapPost("/admins", async (AdminDto dto, AdminService admins) =>
        {
            var id = await admins.AddAsync(dto);
            return Results.Created($"/api/admins/{id}", new { Id = id });
        });

        api.MapPut("/admins/{id:int}", async (int id, AdminDto dto, AdminService admins, ICurrentUser me, HttpContext http) =>
        {
            var admin = await admins.UpdateAsync(id, dto);
            if (id == me.Id) await Session.SignIn(http, admin); // keep this session, with the new email
            return Results.NoContent();
        });

        api.MapPost("/admins/{id:int}/password", async (int id, AdminDto dto, AdminService admins) =>
        {
            await admins.ResetPasswordAsync(id, dto);
            return Results.NoContent();
        });

        api.MapDelete("/admins/{id:int}/2fa", async (int id, AdminService admins) =>
        {
            await admins.TurnOffTwoFactorAsync(id);
            return Results.NoContent();
        });

        api.MapDelete("/admins/{id:int}", async (int id, AdminService admins) =>
        {
            await admins.RemoveAsync(id);
            return Results.NoContent();
        });
    }
}
