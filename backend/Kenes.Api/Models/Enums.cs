namespace Kenes.Api.Models;

public enum ServiceCategory { Law, Accounting, Business, Documents }

public enum UserRole { Client, Specialist, Admin }

public enum CustomerType { Person, Company }

public enum PaymentMethod { Kaspi, Card, Invoice }

/// <summary>Жизненный цикл заказа.</summary>
public enum OrderStatus
{
    /// <summary>Заказ создан, ждём оплату картой или Kaspi.</summary>
    PendingPayment,
    /// <summary>Компании выставлен счёт, ждём поступления денег.</summary>
    AwaitingInvoice,
    Paid,
    InProgress,
    Completed,
    Cancelled,
    Refunded
}

public enum PaymentStatus { Pending, Succeeded, Failed, Refunded }

public enum DocumentKind { Offer, Invoice, Receipt, Act }
