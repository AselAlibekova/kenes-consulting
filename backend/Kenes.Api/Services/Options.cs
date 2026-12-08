namespace Kenes.Api.Services;

/// <summary>Настройки записи на консультации (секция "Booking" в appsettings.json).</summary>
public class BookingOptions
{
    /// <summary>Смещение часового пояса офиса от UTC. Казахстан — UTC+5.</summary>
    public int UtcOffsetHours { get; set; } = 5;
    /// <summary>Время начала консультаций по местному времени.</summary>
    public string[] Times { get; set; } = ["10:00", "11:30", "14:00", "15:30", "17:00"];
    /// <summary>На сколько рабочих дней вперёд можно записаться.</summary>
    public int DaysAhead { get; set; } = 6;
    /// <summary>Выходные дни недели (0 — воскресенье).</summary>
    public int[] DaysOff { get; set; } = [0];
    /// <summary>Сколько минут неоплаченный заказ держит время за клиентом.</summary>
    public int HoldMinutes { get; set; } = 30;
}

/// <summary>Реквизиты исполнителя для документов (секция "Company").</summary>
public class CompanyOptions
{
    public string Name { get; set; } = "ТОО «Кеңес»";
    public string Bin { get; set; } = "000000000000";
    public string Address { get; set; } = "Астана";
    public string Email { get; set; } = "hello@kenes.example";
    public string Phone { get; set; } = "+7 700 000 00 00";
}
