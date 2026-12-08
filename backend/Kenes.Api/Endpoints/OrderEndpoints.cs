using System.Security.Claims;
using Kenes.Api.Contracts;
using Kenes.Api.Models;
using Kenes.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Kenes.Api.Endpoints;

public static class OrderEndpoints
{
    public static void MapOrderEndpoints(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/orders").RequireAuthorization();

        g.MapGet("/", async (ClaimsPrincipal user, OrderService orders) =>
        {
            var id = user.UserId();
            var list = await orders.Full().AsNoTracking().AsSplitQuery()
                .Where(o => o.ClientId == id)
                .OrderByDescending(o => o.CreatedAt)
                .ToListAsync();
            return list.Select(o => o.ToDto());
        });

        g.MapGet("/{id:guid}", async (Guid id, ClaimsPrincipal user, OrderService orders) =>
        {
            var order = await orders.Full().AsNoTracking().AsSplitQuery().FirstOrDefaultAsync(o => o.Id == id);
            return order is null || !CanSee(user, order) ? Results.NotFound() : Results.Ok(order.ToDto());
        });

        g.MapPost("/", async (CreateOrderRequest req, ClaimsPrincipal user, OrderService orders) =>
        {
            var order = await orders.CreateAsync(user.UserId(), req);
            return Results.Created($"/api/orders/{order.Id}", order.ToDto());
        });

        g.MapPost("/{id:guid}/pay", async (Guid id, ClaimsPrincipal user, OrderService orders) =>
        {
            var order = await orders.Full().AsSplitQuery().FirstOrDefaultAsync(o => o.Id == id);
            if (order is null || order.ClientId != user.UserId()) return Results.NotFound();
            var (paid, redirect) = await orders.PayAsync(order);
            return Results.Ok(new PayResponse(paid.ToDto(), redirect));
        });

        g.MapGet("/{id:guid}/documents/{docId:guid}", async (Guid id, Guid docId, ClaimsPrincipal user, OrderService orders, DocumentRenderer renderer) =>
        {
            var order = await orders.Full().AsNoTracking().AsSplitQuery().FirstOrDefaultAsync(o => o.Id == id);
            if (order is null || !CanSee(user, order)) return Results.NotFound();
            var doc = order.Documents.FirstOrDefault(d => d.Id == docId);
            return doc is null ? Results.NotFound() : Results.Content(renderer.Render(order, doc), "text/html; charset=utf-8");
        });
    }

    /// <summary>Клиент видит свои заказы, специалист — назначенные ему, администратор — все.</summary>
    public static bool CanSee(ClaimsPrincipal user, Order order) =>
        order.ClientId == user.UserId()
        || user.IsAdmin()
        || (user.IsInRole(nameof(UserRole.Specialist)) && order.Specialist?.UserId == user.UserId());
}
