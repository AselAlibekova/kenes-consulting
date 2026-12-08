using Kenes.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Kenes.Api.Data;

/// <summary>
/// Создаёт схему базы и заполняет справочники при первом запуске.
/// Для продакшена замените EnsureCreated на миграции EF Core (см. README).
/// </summary>
public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
        var log = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");

        await db.Database.EnsureCreatedAsync();

        if (!await db.Services.AnyAsync())
        {
            db.Services.AddRange(SeedServices());
            log.LogInformation("Добавлен каталог услуг");
        }

        if (!await db.Specialists.AnyAsync())
        {
            var password = config["Seed:SpecialistPassword"];
            foreach (var s in SeedSpecialists())
            {
                if (!string.IsNullOrWhiteSpace(password))
                {
                    var user = new User
                    {
                        Email = s.Email,
                        Name = s.Specialist.Name,
                        Role = UserRole.Specialist,
                    };
                    user.PasswordHash = hasher.HashPassword(user, password);
                    db.Users.Add(user);
                    s.Specialist.UserId = user.Id;
                }
                db.Specialists.Add(s.Specialist);
            }
            log.LogInformation("Добавлены специалисты");
        }

        var adminEmail = config["Seed:AdminEmail"];
        var adminPassword = config["Seed:AdminPassword"];
        if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword)
            && !await db.Users.AnyAsync(u => u.Email == adminEmail))
        {
            var admin = new User { Email = adminEmail, Name = "Администратор", Role = UserRole.Admin };
            admin.PasswordHash = hasher.HashPassword(admin, adminPassword);
            db.Users.Add(admin);
            log.LogInformation("Создан администратор {Email}", adminEmail);
        }

        await db.SaveChangesAsync();
    }

    private static IEnumerable<Service> SeedServices()
    {
        var i = 0;
        Service S(string id, ServiceCategory c, string name, string desc, string term, decimal price,
            bool from = false, bool slot = false) => new()
        {
            Id = id, Category = c, Name = name, Description = desc, Term = term,
            Price = price, PriceFrom = from, RequiresSlot = slot, Sort = i++,
        };

        yield return S("law-consult", ServiceCategory.Law, "Консультация юриста",
            "Видеозвонок 45 минут: разбор ситуации и план действий.", "в день записи", 15000, slot: true);
        yield return S("law-contract", ServiceCategory.Law, "Составление договора",
            "Договор поставки, услуг, аренды или займа под вашу сделку.", "1–2 рабочих дня", 25000);
        yield return S("law-review", ServiceCategory.Law, "Проверка договора",
            "Риски, спорные пункты и правки в режиме исправлений.", "1 рабочий день", 12000);
        yield return S("law-claim", ServiceCategory.Law, "Претензия или исковое заявление",
            "Подготовка документа и инструкция, куда его подать.", "3 рабочих дня", 35000);
        yield return S("acc-consult", ServiceCategory.Accounting, "Консультация бухгалтера",
            "Налоги, режим налогообложения, зарплата, ЭСФ. 45 минут.", "в день записи", 12000, slot: true);
        yield return S("acc-910", ServiceCategory.Accounting, "Декларация ИП по форме 910",
            "Расчёт налогов и сдача отчёта за полугодие.", "2 рабочих дня", 20000);
        yield return S("acc-llp", ServiceCategory.Accounting, "Бухгалтерия ТОО под ключ",
            "Первичка, отчётность, зарплата. Оплата помесячно.", "ежемесячно", 60000, from: true);
        yield return S("biz-ip", ServiceCategory.Business, "Регистрация ИП",
            "Подача уведомления через eGov, выбор режима налогов.", "1 рабочий день", 10000);
        yield return S("biz-llp", ServiceCategory.Business, "Регистрация ТОО",
            "Устав, решение учредителя, регистрация и открытие счёта.", "3–5 рабочих дней", 45000);
        yield return S("biz-close", ServiceCategory.Business, "Ликвидация ТОО",
            "Полное сопровождение до снятия с учёта.", "от 2 месяцев", 90000, from: true);
        yield return S("doc-poa", ServiceCategory.Documents, "Доверенность или заявление",
            "Типовой документ под вашу ситуацию.", "в течение дня", 8000);
    }

    private record SeedSpecialist(Specialist Specialist, string Email);

    private static IEnumerable<SeedSpecialist> SeedSpecialists()
    {
        yield return new(new Specialist { Name = "Айгерим Сапарова", Title = "Юрист по договорам", Category = ServiceCategory.Law,
            YearsExperience = 9, Languages = "русский, казахский", Initials = "АС", Color = "#2338c4" }, "aigerim@kenes.local");
        yield return new(new Specialist { Name = "Данияр Ахметов", Title = "Юрист по судебным спорам", Category = ServiceCategory.Law,
            YearsExperience = 12, Languages = "русский, казахский", Initials = "ДА", Color = "#0d7a74" }, "daniyar@kenes.local");
        yield return new(new Specialist { Name = "Мадина Ким", Title = "Бухгалтер ИП и ТОО", Category = ServiceCategory.Accounting,
            YearsExperience = 7, Languages = "русский", Initials = "МК", Color = "#b2457a" }, "madina@kenes.local");
        yield return new(new Specialist { Name = "Ерлан Жумабеков", Title = "Налоговый консультант", Category = ServiceCategory.Accounting,
            YearsExperience = 15, Languages = "русский, казахский, английский", Initials = "ЕЖ", Color = "#6a4fc9" }, "erlan@kenes.local");
    }
}
