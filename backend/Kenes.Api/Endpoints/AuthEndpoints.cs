using System.Security.Claims;
using System.Text.RegularExpressions;
using Kenes.Api.Contracts;
using Kenes.Api.Data;
using Kenes.Api.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Kenes.Api.Endpoints;

public static class Policies
{
    public const string Admin = "admin";
    public const string Staff = "staff";
}

public static class ClaimsExtensions
{
    public static Guid UserId(this ClaimsPrincipal p) => Guid.Parse(p.FindFirstValue(ClaimTypes.NameIdentifier)!);
    public static bool IsAdmin(this ClaimsPrincipal p) => p.IsInRole(nameof(UserRole.Admin));
}

public static partial class AuthEndpoints
{
    [GeneratedRegex(@"^\S+@\S+\.\S+$")]
    private static partial Regex EmailRegex();

    public static void MapAuthEndpoints(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/auth");

        g.MapPost("/register", async (RegisterRequest req, AppDbContext db, IPasswordHasher<User> hasher, HttpContext http) =>
        {
            var email = (req.Email ?? "").Trim().ToLowerInvariant();
            var phoneDigits = Regex.Replace(req.Phone ?? "", @"\D", "");
            var errors = new Dictionary<string, string[]>();
            if (string.IsNullOrWhiteSpace(req.Name)) errors["name"] = ["Укажите имя"];
            if (!EmailRegex().IsMatch(email)) errors["email"] = ["Нужна почта: туда придут договор и чек"];
            if (phoneDigits.Length != 11) errors["phone"] = ["Номер в формате +7 700 000 00 00"];
            if ((req.Password ?? "").Length < 8) errors["password"] = ["Пароль — не меньше 8 символов"];
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            if (await db.Users.AnyAsync(u => u.Email == email))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Эта почта уже зарегистрирована. Войдите"] });

            var user = new User { Email = email, Name = req.Name.Trim(), Phone = "+" + phoneDigits, Role = UserRole.Client };
            user.PasswordHash = hasher.HashPassword(user, req.Password!);
            db.Users.Add(user);
            await db.SaveChangesAsync();
            await SignInAsync(http, user);
            return Results.Ok(user.ToMe());
        });

        g.MapPost("/login", async (LoginRequest req, AppDbContext db, IPasswordHasher<User> hasher, HttpContext http) =>
        {
            var email = (req.Email ?? "").Trim().ToLowerInvariant();
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null || hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password ?? "") == PasswordVerificationResult.Failed)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["password"] = ["Неверная почта или пароль"] });
            await SignInAsync(http, user);
            return Results.Ok(user.ToMe());
        });

        g.MapPost("/logout", async (HttpContext http) =>
        {
            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.NoContent();
        });

        g.MapGet("/me", async (ClaimsPrincipal user, AppDbContext db) =>
        {
            if (user.Identity?.IsAuthenticated != true) return Results.Unauthorized();
            var u = await db.Users.FindAsync(user.UserId());
            return u is null ? Results.Unauthorized() : Results.Ok(u.ToMe());
        });
    }

    private static Task SignInAsync(HttpContext http, User user)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Name),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Role, user.Role.ToString()),
        };
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        return http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity),
            new AuthenticationProperties { IsPersistent = true });
    }
}
