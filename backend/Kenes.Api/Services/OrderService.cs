using System.Text.RegularExpressions;
using Kenes.Api.Contracts;
using Kenes.Api.Data;
using Kenes.Api.Models;
using Kenes.Api.Payments;
using Microsoft.EntityFrameworkCore;

namespace Kenes.Api.Services;

/// <summary>Ошибка бизнес-правила: превращается в ответ 400/409 с понятным текстом.</summary>
public class OrderRuleException(string field, string message, int statusCode = StatusCodes.Status400BadRequest)
    : Exception(message)
{
    public string Field { get; } = field;
    public int StatusCode { get; } = statusCode;
}

public partial class OrderService(AppDbContext db, BookingService booking, IPaymentProvider payments, TimeProvider clock)
{
    [GeneratedRegex(@"^\d{12}$")]
    private static partial Regex BinRegex();

    public IQueryable<Order> Full() => db.Orders
        .Include(o => o.Service)
        .Include(o => o.Specialist)
        .Include(o => o.Client)
        .Include(o => o.Documents)
        .Include(o => o.Payments);

    public async Task<Order> CreateAsync(Guid clientId, CreateOrderRequest req, CancellationToken ct = default)
    {
        var service = await db.Services.FirstOrDefaultAsync(s => s.Id == req.ServiceId && s.IsActive, ct)
            ?? throw new OrderRuleException("serviceId", "Услуга не найдена");

        if (req.CustomerType == CustomerType.Company && (req.Bin is null || !BinRegex().IsMatch(req.Bin)))
            throw new OrderRuleException("bin", "БИН или ИИН — 12 цифр");
        if (req.PaymentMethod == PaymentMethod.Invoice && req.CustomerType != CustomerType.Company)
            throw new OrderRuleException("paymentMethod", "Оплата по счёту доступна только ИП и компаниям");

        Guid? specialistId = req.SpecialistId;
        DateTime? startsAt = null;

        if (specialistId is not null)
        {
            var ok = await db.Specialists.AnyAsync(s => s.Id == specialistId && s.IsActive && s.Category == service.Category, ct);
            if (!ok) throw new OrderRuleException("specialistId", "Этот специалист не оказывает выбранную услугу");
        }

        if (service.RequiresSlot)
        {
            if (req.StartsAt is null || !booking.IsValidSlot(req.StartsAt.Value.ToUniversalTime()))
                throw new OrderRuleException("startsAt", "Выберите день и время из расписания");
            startsAt = DateTime.SpecifyKind(req.StartsAt.Value.ToUniversalTime(), DateTimeKind.Utc);
            specialistId = await booking.PickSpecialistAsync(service, specialistId, startsAt.Value)
                ?? throw new OrderRuleException("startsAt", "Это время уже заняли. Выберите другое", StatusCodes.Status409Conflict);
        }

        var order = new Order
        {
            ClientId = clientId,
            ServiceId = service.Id,
            SpecialistId = specialistId,
            StartsAt = startsAt,
            Amount = service.Price,
            CustomerType = req.CustomerType,
            Bin = req.CustomerType == CustomerType.Company ? req.Bin : null,
            PaymentMethod = req.PaymentMethod,
            Comment = string.IsNullOrWhiteSpace(req.Comment) ? null : req.Comment.Trim(),
            CreatedAt = clock.GetUtcNow().UtcDateTime,
        };
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct);
        return await Full().FirstAsync(o => o.Id == order.Id, ct);
    }

    /// <summary>Запускает оплату заказа через платёжного провайдера.</summary>
    public async Task<(Order Order, string? RedirectUrl)> PayAsync(Order order, CancellationToken ct = default)
    {
        if (order.Status != OrderStatus.PendingPayment)
            throw new OrderRuleException("status", "Этот заказ уже оплачен или отменён", StatusCodes.Status409Conflict);

        var payment = new Payment
        {
            OrderId = order.Id,
            Method = order.PaymentMethod,
            Amount = order.Amount,
            Provider = payments.Name,
            CreatedAt = clock.GetUtcNow().UtcDateTime,
        };
        db.Payments.Add(payment);

        var result = await payments.StartAsync(order, payment, ct);
        payment.ExternalId = result.ExternalId;

        AddDocument(order, DocumentKind.Offer, "Договор-оферта");
        if (order.PaymentMethod == PaymentMethod.Invoice)
        {
            order.Status = OrderStatus.AwaitingInvoice;
            AddDocument(order, DocumentKind.Invoice, "Счёт на оплату");
        }

        if (result.Status == PaymentStatus.Succeeded) MarkPaid(order, payment);
        else if (result.Status == PaymentStatus.Failed) payment.Status = PaymentStatus.Failed;

        await db.SaveChangesAsync(ct);
        return (order, result.RedirectUrl);
    }

    /// <summary>Подтверждение оплаты: из вебхука провайдера или вручную администратором (счёт).</summary>
    public async Task ConfirmPaymentAsync(Order order, CancellationToken ct = default)
    {
        if (order.Status is not (OrderStatus.PendingPayment or OrderStatus.AwaitingInvoice))
            throw new OrderRuleException("status", "Заказ не ожидает оплаты", StatusCodes.Status409Conflict);
        var payment = order.Payments.Where(p => p.Status == PaymentStatus.Pending).OrderByDescending(p => p.CreatedAt).FirstOrDefault()
            ?? throw new OrderRuleException("payment", "Нет ожидающего платежа", StatusCodes.Status409Conflict);
        MarkPaid(order, payment);
        await db.SaveChangesAsync(ct);
    }

    public async Task ChangeStatusAsync(Order order, OrderStatus to, bool isAdmin, CancellationToken ct = default)
    {
        var from = order.Status;
        var allowed = (from, to) switch
        {
            (OrderStatus.Paid, OrderStatus.InProgress) => true,
            (OrderStatus.Paid or OrderStatus.InProgress, OrderStatus.Completed) => true,
            (OrderStatus.PendingPayment or OrderStatus.AwaitingInvoice, OrderStatus.Cancelled) => isAdmin,
            (OrderStatus.Paid or OrderStatus.InProgress, OrderStatus.Refunded) => isAdmin,
            _ => false,
        };
        if (!allowed)
            throw new OrderRuleException("status", $"Нельзя перевести заказ из «{StatusName(from)}» в «{StatusName(to)}»", StatusCodes.Status409Conflict);

        var now = clock.GetUtcNow().UtcDateTime;
        if (to == OrderStatus.Completed)
        {
            order.CompletedAt = now;
            AddDocument(order, DocumentKind.Act, "Акт выполненных работ");
        }
        if (to == OrderStatus.Refunded)
        {
            var paid = order.Payments.FirstOrDefault(p => p.Status == PaymentStatus.Succeeded);
            if (paid is not null)
            {
                if (!await payments.RefundAsync(order, paid, ct))
                    throw new OrderRuleException("payment", "Платёжная система не приняла возврат", StatusCodes.Status502BadGateway);
                paid.Status = PaymentStatus.Refunded;
            }
        }
        order.Status = to;
        await db.SaveChangesAsync(ct);
    }

    private void MarkPaid(Order order, Payment payment)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        payment.Status = PaymentStatus.Succeeded;
        payment.CompletedAt = now;
        order.Status = OrderStatus.Paid;
        order.PaidAt = now;
        AddDocument(order, DocumentKind.Receipt, "Чек об оплате");
    }

    private void AddDocument(Order order, DocumentKind kind, string title)
    {
        if (order.Documents.Any(d => d.Kind == kind)) return;
        var doc = new OrderDocument { OrderId = order.Id, Kind = kind, Title = title, CreatedAt = clock.GetUtcNow().UtcDateTime };
        order.Documents.Add(doc);
        db.Documents.Add(doc);
    }

    public static string StatusName(OrderStatus s) => s switch
    {
        OrderStatus.PendingPayment => "Ожидает оплаты",
        OrderStatus.AwaitingInvoice => "Ожидает оплаты по счёту",
        OrderStatus.Paid => "Оплачен",
        OrderStatus.InProgress => "В работе",
        OrderStatus.Completed => "Готово",
        OrderStatus.Cancelled => "Отменён",
        OrderStatus.Refunded => "Возврат",
        _ => s.ToString(),
    };
}
