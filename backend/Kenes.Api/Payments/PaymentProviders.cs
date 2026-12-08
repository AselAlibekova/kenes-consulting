using Kenes.Api.Models;

namespace Kenes.Api.Payments;

/// <summary>Результат запуска оплаты.</summary>
/// <param name="Status">Succeeded — деньги уже списаны; Pending — ждём провайдера или поступления по счёту.</param>
/// <param name="ExternalId">Идентификатор платежа у провайдера.</param>
/// <param name="RedirectUrl">Куда отправить клиента для оплаты (страница банка, Kaspi). Null — переход не нужен.</param>
public record PaymentStartResult(PaymentStatus Status, string? ExternalId, string? RedirectUrl);

/// <summary>
/// Точка подключения реальных платёжных систем.
/// Для Kaspi Pay или эквайринга банка напишите свою реализацию:
/// StartAsync создаёт платёж у провайдера и возвращает ссылку на оплату,
/// а провайдер затем сообщает результат на /api/payments/webhook/{provider}.
/// </summary>
public interface IPaymentProvider
{
    string Name { get; }
    Task<PaymentStartResult> StartAsync(Order order, Payment payment, CancellationToken ct = default);
    Task<bool> RefundAsync(Order order, Payment payment, CancellationToken ct = default);
}

/// <summary>
/// Демо-провайдер: оплата Kaspi и картой проходит сразу без списания денег,
/// оплата по счёту ждёт подтверждения администратором.
/// Не используйте в продакшене.
/// </summary>
public class DemoPaymentProvider : IPaymentProvider
{
    public string Name => "demo";

    public Task<PaymentStartResult> StartAsync(Order order, Payment payment, CancellationToken ct = default)
    {
        var externalId = $"demo-{payment.Id:N}";
        var status = payment.Method == PaymentMethod.Invoice ? PaymentStatus.Pending : PaymentStatus.Succeeded;
        return Task.FromResult(new PaymentStartResult(status, externalId, null));
    }

    public Task<bool> RefundAsync(Order order, Payment payment, CancellationToken ct = default) => Task.FromResult(true);
}
