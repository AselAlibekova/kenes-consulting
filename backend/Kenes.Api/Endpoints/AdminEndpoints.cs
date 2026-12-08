using System.Security.Claims;
using Kenes.Api.Contracts;
using Kenes.Api.Models;
using Kenes.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Kenes.Api.Endpoints;

/// <summary>Работа с заказами для администратора и специалистов.</summary>
public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/admin").RequireAuthorization(Policies.Staff);

        g.MapGet("/orders", async (OrderStatus? status, ClaimsPrincipal user, OrderService orders) =>
        {
            var q = orders.Full().AsNoTracking().AsSplitQuery();
            if (!user.IsAdmin())
            {
                var uid = user.UserId();
                q = q.Where(o => o.Specialist != null && o.Specialist.UserId == uid);
            }
            if (status is not null) q = q.Where(o => o.Status == status);
            var list = await q.OrderByDescending(o => o.CreatedAt).Take(500).ToListAsync();
            return list.Select(o => o.ToDto());
        });

        g.MapPost("/orders/{id:guid}/status", async (Guid id, ChangeStatusRequest req, ClaimsPrincipal user, OrderService orders) =>
        {
            var order = await orders.Full().AsSplitQuery().FirstOrDefaultAsync(o => o.Id == id);
            if (order is null || !OrderEndpoints.CanSee(user, order)) return Results.NotFound();
            await orders.ChangeStatusAsync(order, req.Status, user.IsAdmin());
            return Results.Ok(order.ToDto());
        });

        g.MapPost("/orders/{id:guid}/confirm-payment", async (Guid id, OrderService orders) =>
        {
            var order = await orders.Full().AsSplitQuery().FirstOrDefaultAsync(o => o.Id == id);
            if (order is null) return Results.NotFound();
            await orders.ConfirmPaymentAsync(order);
            return Results.Ok(order.ToDto());
        }).RequireAuthorization(Policies.Admin);
    }
}
