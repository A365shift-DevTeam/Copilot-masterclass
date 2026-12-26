using System.Text.Json;
using Application.Forms;

namespace Api.Endpoints;

/* The Forms page (feedback, surveys) and the website's /{slug} form pages. */
static class FormEndpoints
{
    public static void MapForms(this RouteGroupBuilder api)
    {
        api.MapGet("/forms", async (FormService forms) => Results.Ok(await forms.ListAsync()));

        api.MapGet("/forms/{id:int}", async (int id, FormService forms) => Results.Ok(await forms.GetAsync(id)));

        api.MapPost("/forms", async (SiteFormDto dto, FormService forms) =>
        {
            var (id, slug) = await forms.CreateAsync(dto);
            return Results.Created($"/api/forms/{id}", new { Id = id, Slug = slug });
        });

        api.MapPut("/forms/{id:int}", async (int id, SiteFormDto dto, FormService forms) =>
        {
            await forms.UpdateAsync(id, dto);
            return Results.NoContent();
        });

        api.MapDelete("/forms/{id:int}", async (int id, FormService forms) =>
        {
            await forms.DeleteAsync(id);
            return Results.NoContent();
        });

        api.MapGet("/forms/{id:int}/responses", async (int id, FormService forms, int page = 1, int size = 25) =>
            Results.Ok(await forms.ResponsesAsync(id, page, size)));

        api.MapDelete("/forms/{id:int}/responses/{responseId:int}", async (int id, int responseId, FormService forms) =>
        {
            await forms.DeleteResponseAsync(id, responseId);
            return Results.NoContent();
        });

        api.MapGet("/forms/{id:int}/export", async (int id, FormService forms) =>
        {
            var f = await forms.ExportAsync(id);
            return Results.File(f.Content, f.ContentType, f.Name);
        });

        api.MapGet("/public/forms/{slug}", async (string slug, FormService forms, HttpContext http) =>
        {
            http.Response.Headers.CacheControl = "no-store"; // closing a form shows on the next load
            return Results.Ok(await forms.PublicAsync(slug));
        }).AllowAnonymous().RequireCors("site");

        // A form's banner (the form JSON links here). Only an <img> loads it, so no CORS.
        api.MapGet("/public/forms/{slug}/banner", async (string slug, FormService forms, HttpContext http) =>
        {
            if (await forms.BannerAsync(slug) is not { } img) return Results.NotFound();
            http.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
            // An uploaded SVG opened on its own must not run script on the admin's origin.
            http.Response.Headers.ContentSecurityPolicy = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
            http.Response.Headers.XContentTypeOptions = "nosniff";
            return Results.File(img.Data, img.Type);
        }).AllowAnonymous();

        api.MapPost("/public/forms/{slug}", async (string slug, HttpRequest req, FormService forms) =>
        {
            if (req.ContentLength is > 65_536) return Results.StatusCode(413);
            FormSubmission? body;
            try { body = await req.ReadFromJsonAsync<FormSubmission>(Checkout.Json); }
            catch (JsonException) { return Results.Problem("The form couldn't be read. Please try again.", statusCode: 400); }
            return Results.Ok(await forms.SubmitAsync(slug, body));
        }).AllowAnonymous().RequireCors("site").RequireRateLimiting("forms");
    }
}
