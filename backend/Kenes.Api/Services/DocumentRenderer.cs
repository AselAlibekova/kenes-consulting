using System.Globalization;
using System.Net;
using System.Text;
using Kenes.Api.Models;
using Microsoft.Extensions.Options;

namespace Kenes.Api.Services;

/// <summary>
/// Печатные формы документов в HTML (открываются в браузере, печать в PDF через браузер).
/// Тексты документов — шаблоны: перед запуском их должен утвердить юрист заказчика.
/// </summary>
public class DocumentRenderer(IOptions<CompanyOptions> company, IOptions<BookingOptions> booking)
{
    private static readonly CultureInfo Ru = CultureInfo.GetCultureInfo("ru-RU");

    private static string E(string? s) => WebUtility.HtmlEncode(s ?? "");

    private string Local(DateTime utc) =>
        new DateTimeOffset(DateTime.SpecifyKind(utc, DateTimeKind.Utc)).ToOffset(TimeSpan.FromHours(booking.Value.UtcOffsetHours))
            .ToString("d MMMM yyyy, HH:mm", Ru);

    private static string Money(decimal v) => v.ToString("#,0", Ru) + " ₸";

    public string Render(Order order, OrderDocument doc)
    {
        var c = company.Value;
        var body = new StringBuilder();
        var customer = order.CustomerType == CustomerType.Company
            ? $"{E(order.Client.Name)}, БИН/ИИН {E(order.Bin)}"
            : E(order.Client.Name);

        body.Append($"<h1>{E(doc.Title)} к заказу №{order.Number}</h1>");
        body.Append($"<p class=\"muted\">от {Local(doc.CreatedAt)}</p>");
        body.Append("<table>");
        body.Append($"<tr><th>Исполнитель</th><td>{E(c.Name)}, БИН {E(c.Bin)}, {E(c.Address)}</td></tr>");
        body.Append($"<tr><th>Заказчик</th><td>{customer}<br>{E(order.Client.Email)}, {E(order.Client.Phone)}</td></tr>");
        body.Append($"<tr><th>Услуга</th><td>{E(order.Service.Name)}</td></tr>");
        if (order.Specialist is not null) body.Append($"<tr><th>Специалист</th><td>{E(order.Specialist.Name)}</td></tr>");
        if (order.StartsAt is not null) body.Append($"<tr><th>Время</th><td>{Local(order.StartsAt.Value)}</td></tr>");
        body.Append($"<tr><th>Сумма</th><td><b>{Money(order.Amount)}</b>, без НДС</td></tr>");
        body.Append("</table>");

        body.Append(doc.Kind switch
        {
            DocumentKind.Offer => "<p>Оплачивая заказ, Заказчик принимает условия публичной оферты Исполнителя. Исполнитель оказывает услугу в указанный срок. Если услуга не оказана, деньги возвращаются тем же способом, которым была проведена оплата.</p>",
            DocumentKind.Invoice => $"<p>Оплатите счёт в течение 3 рабочих дней. В назначении платежа укажите: «Оплата по заказу №{order.Number}». Работа начнётся после поступления денег.</p>",
            DocumentKind.Receipt => $"<p>Оплата получена {(order.PaidAt is null ? "" : Local(order.PaidAt.Value))}. Способ оплаты: {E(PayName(order.PaymentMethod))}.</p><p class=\"muted\">Фискальный чек формирует онлайн-касса после подключения реального эквайринга.</p>",
            DocumentKind.Act => $"<p>Услуга оказана в полном объёме {(order.CompletedAt is null ? "" : Local(order.CompletedAt.Value))}. Заказчик претензий по объёму, качеству и срокам не имеет.</p>",
            _ => "",
        });

        return $$"""
            <!DOCTYPE html>
            <html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
            <title>{{E(doc.Title)}} №{{order.Number}}</title>
            <style>
            body{font:16px/1.55 system-ui,sans-serif;color:#14161c;max-width:760px;margin:40px auto;padding:0 20px}
            h1{font-size:26px;margin:0 0 4px}.muted{color:#596075;font-size:14px}
            table{border-collapse:collapse;width:100%;margin:24px 0}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #dde1ec;vertical-align:top}
            th{width:30%;color:#596075;font-weight:600}
            .stamp{margin-top:40px;display:flex;justify-content:space-between;align-items:end;gap:20px}
            .seal{width:110px;height:110px;border:4px solid #2338c4;border-radius:50%;display:grid;place-items:center;color:#2338c4;font-weight:800;transform:rotate(-12deg)}
            @media print{.noprint{display:none} }
            </style></head><body>
            {{body}}
            <div class="stamp"><div>{{E(c.Name)}}<br><span class="muted">Документ сформирован автоматически</span></div><div class="seal">КЕҢЕС</div></div>
            <p class="noprint"><button onclick="window.print()">Распечатать или сохранить в PDF</button></p>
            </body></html>
            """;
    }

    public static string PayName(PaymentMethod m) => m switch
    {
        PaymentMethod.Kaspi => "Kaspi",
        PaymentMethod.Card => "Банковская карта",
        PaymentMethod.Invoice => "Счёт для компании",
        _ => m.ToString(),
    };
}
