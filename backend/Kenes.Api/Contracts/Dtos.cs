using Kenes.Api.Models;

namespace Kenes.Api.Contracts;

public record ServiceDto(string Id, ServiceCategory Category, string Name, string Description, string Term,
    decimal Price, bool PriceFrom, bool RequiresSlot);

public record SpecialistDto(Guid Id, string Name, string Title, ServiceCategory Category, int YearsExperience,
    string Languages, string Initials, string Color, string? ConsultationServiceId);

public record SlotDto(DateTime StartsAt, string Time, bool Available);
public record SlotDayDto(string Date, IReadOnlyList<SlotDto> Slots);

public record MeDto(Guid Id, string Email, string Name, string Phone, UserRole Role);

public record RegisterRequest(string Name, string Email, string Phone, string Password);
public record LoginRequest(string Email, string Password);

public record CreateOrderRequest(string ServiceId, Guid? SpecialistId, DateTime? StartsAt, CustomerType CustomerType,
    string? Bin, PaymentMethod PaymentMethod, string? Comment);

public record PayResponse(OrderDto Order, string? RedirectUrl);

public record ChangeStatusRequest(OrderStatus Status);

public record DocumentDto(Guid Id, DocumentKind Kind, string Title, DateTime CreatedAt);
public record PaymentDto(Guid Id, PaymentMethod Method, decimal Amount, PaymentStatus Status, DateTime CreatedAt, DateTime? CompletedAt);

public record OrderDto(Guid Id, int Number, string ServiceId, string ServiceName, Guid? SpecialistId, string? SpecialistName,
    DateTime? StartsAt, decimal Amount, CustomerType CustomerType, string? Bin, PaymentMethod PaymentMethod,
    OrderStatus Status, DateTime CreatedAt, DateTime? PaidAt, DateTime? CompletedAt,
    string ClientName, string ClientEmail, string ClientPhone, string? Comment,
    IReadOnlyList<DocumentDto> Documents, IReadOnlyList<PaymentDto> Payments);

public static class Mapping
{
    public static ServiceDto ToDto(this Service s) =>
        new(s.Id, s.Category, s.Name, s.Description, s.Term, s.Price, s.PriceFrom, s.RequiresSlot);

    public static SpecialistDto ToDto(this Specialist s, string? consultationServiceId) =>
        new(s.Id, s.Name, s.Title, s.Category, s.YearsExperience, s.Languages, s.Initials, s.Color, consultationServiceId);

    public static MeDto ToMe(this User u) => new(u.Id, u.Email, u.Name, u.Phone, u.Role);

    /// <summary>Заказ должен быть загружен с Service, Specialist, Client, Documents и Payments.</summary>
    public static OrderDto ToDto(this Order o) => new(
        o.Id, o.Number, o.ServiceId, o.Service.Name, o.SpecialistId, o.Specialist?.Name,
        o.StartsAt, o.Amount, o.CustomerType, o.Bin, o.PaymentMethod, o.Status, o.CreatedAt, o.PaidAt, o.CompletedAt,
        o.Client.Name, o.Client.Email, o.Client.Phone, o.Comment,
        o.Documents.OrderBy(d => d.CreatedAt).Select(d => new DocumentDto(d.Id, d.Kind, d.Title, d.CreatedAt)).ToList(),
        o.Payments.OrderBy(p => p.CreatedAt).Select(p => new PaymentDto(p.Id, p.Method, p.Amount, p.Status, p.CreatedAt, p.CompletedAt)).ToList());
}
