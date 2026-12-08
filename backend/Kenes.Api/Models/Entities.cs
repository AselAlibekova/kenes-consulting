namespace Kenes.Api.Models;

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public UserRole Role { get; set; } = UserRole.Client;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Service
{
    /// <summary>Короткий код услуги, например "law-consult".</summary>
    public string Id { get; set; } = "";
    public ServiceCategory Category { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Term { get; set; } = "";
    public decimal Price { get; set; }
    /// <summary>Цена «от»: итоговая сумма уточняется после оценки.</summary>
    public bool PriceFrom { get; set; }
    /// <summary>Услуга с записью на время (консультации).</summary>
    public bool RequiresSlot { get; set; }
    public int DurationMinutes { get; set; } = 45;
    public bool IsActive { get; set; } = true;
    public int Sort { get; set; }
}

public class Specialist
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? UserId { get; set; }
    public User? User { get; set; }
    public string Name { get; set; } = "";
    public string Title { get; set; } = "";
    public ServiceCategory Category { get; set; }
    public int YearsExperience { get; set; }
    public string Languages { get; set; } = "";
    public string Initials { get; set; } = "";
    public string Color { get; set; } = "#2338c4";
    public bool IsActive { get; set; } = true;
}

public class Order
{
    public Guid Id { get; set; } = Guid.NewGuid();
    /// <summary>Номер для клиента: №1001, №1002…</summary>
    public int Number { get; set; }
    public Guid ClientId { get; set; }
    public User Client { get; set; } = null!;
    public string ServiceId { get; set; } = "";
    public Service Service { get; set; } = null!;
    public Guid? SpecialistId { get; set; }
    public Specialist? Specialist { get; set; }
    /// <summary>Время консультации в UTC.</summary>
    public DateTime? StartsAt { get; set; }
    public decimal Amount { get; set; }
    public CustomerType CustomerType { get; set; }
    public string? Bin { get; set; }
    public string? Comment { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.PendingPayment;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public List<Payment> Payments { get; set; } = new();
    public List<OrderDocument> Documents { get; set; } = new();
}

public class Payment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public Order Order { get; set; } = null!;
    public PaymentMethod Method { get; set; }
    public decimal Amount { get; set; }
    /// <summary>Название платёжного провайдера: demo, kaspi, halyk…</summary>
    public string Provider { get; set; } = "";
    /// <summary>Идентификатор платежа у провайдера.</summary>
    public string? ExternalId { get; set; }
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
}

public class OrderDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public Order Order { get; set; } = null!;
    public DocumentKind Kind { get; set; }
    public string Title { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
