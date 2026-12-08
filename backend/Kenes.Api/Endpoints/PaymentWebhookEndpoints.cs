using Kenes.Api.Data;
using Kenes.Api.Models;
using Kenes.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Kenes.Api.Endpoints;

public record DemoWebhook(string ExternalId, PaymentStatus Status);

/// <summary>
/// Уведомления от платёжных систем о результате оплаты.
/// Сейчас здесь только демо-обработчик (работает в Development).
/// Для Kaspi Pay или банка добавьте свой обработчик: проверьте подпись запроса
/// по документации провайдера, найдите платёж по ExternalId и вызовите ConfirmPaymentAsync.
/// </summary>
public static class PaymentWebhookEndpoints
{
    public static void MapPaymentWebhooks(this RouteGroupBuilder api)
    {
        api.MapPost("/payments/webhook/demo", async (DemoWebhook body, IWebHostEnvironment env, AppDbContext db, OrderService orders) =>
        {
            if (!env.IsDevelopment()) return Results.NotFound();
            var payment = await db.Payments.FirstOrDefaultAsync(p => p.ExternalId == body.ExternalId);
            if (payment is null) return Results.NotFound();
            var order = await orders.Full().AsSplitQuery().FirstAsync(o => o.Id == payment.OrderId);
            if (body.Status == PaymentStatus.Succeeded) await orders.ConfirmPaymentAsync(order);
            return Results.Ok();
        });
    }
}
