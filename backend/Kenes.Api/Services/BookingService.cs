using System.Globalization;
using Kenes.Api.Contracts;
using Kenes.Api.Data;
using Kenes.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kenes.Api.Services;

/// <summary>Расписание консультаций: свободные слоты и выбор специалиста.</summary>
public class BookingService(AppDbContext db, IOptions<BookingOptions> options, TimeProvider clock)
{
    private readonly BookingOptions _o = options.Value;

    /// <summary>Все возможные начала консультаций (UTC) на ближайшие рабочие дни.</summary>
    public IReadOnlyList<(string Date, DateTime StartUtc, string Time)> Grid()
    {
        var offset = TimeSpan.FromHours(_o.UtcOffsetHours);
        var localToday = clock.GetUtcNow().ToOffset(offset).Date;
        var result = new List<(string, DateTime, string)>();
        var day = localToday;
        var added = 0;
        while (added < _o.DaysAhead)
        {
            day = day.AddDays(1);
            if (_o.DaysOff.Contains((int)day.DayOfWeek)) continue;
            added++;
            foreach (var t in _o.Times)
            {
                var time = TimeSpan.ParseExact(t, @"hh\:mm", CultureInfo.InvariantCulture);
                var local = new DateTimeOffset(day + time, offset);
                result.Add((day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), local.UtcDateTime, t));
            }
        }
        return result;
    }

    public bool IsValidSlot(DateTime startUtc) =>
        Grid().Any(g => g.StartUtc == DateTime.SpecifyKind(startUtc, DateTimeKind.Utc));

    /// <summary>Пары (специалист, время), которые уже заняты.</summary>
    private async Task<HashSet<(Guid, DateTime)>> BusyAsync(IEnumerable<Guid> specialistIds, DateTime from, DateTime to, Guid? exceptOrderId = null)
    {
        var ids = specialistIds.ToList();
        var holdSince = clock.GetUtcNow().UtcDateTime.AddMinutes(-_o.HoldMinutes);
        var busy = await db.Orders.AsNoTracking()
            .Where(o => o.SpecialistId != null && ids.Contains(o.SpecialistId.Value)
                        && o.StartsAt != null && o.StartsAt >= from && o.StartsAt <= to
                        && o.Id != exceptOrderId
                        && (o.Status == OrderStatus.AwaitingInvoice || o.Status == OrderStatus.Paid
                            || o.Status == OrderStatus.InProgress || o.Status == OrderStatus.Completed
                            || (o.Status == OrderStatus.PendingPayment && o.CreatedAt > holdSince)))
            .Select(o => new { SpecialistId = o.SpecialistId!.Value, StartsAt = o.StartsAt!.Value })
            .ToListAsync();
        return busy.Select(b => (b.SpecialistId, DateTime.SpecifyKind(b.StartsAt, DateTimeKind.Utc))).ToHashSet();
    }

    private Task<List<Guid>> CandidatesAsync(ServiceCategory category, Guid? specialistId) =>
        db.Specialists.AsNoTracking()
            .Where(s => s.IsActive && s.Category == category && (specialistId == null || s.Id == specialistId))
            .OrderBy(s => s.Name)
            .Select(s => s.Id)
            .ToListAsync();

    public async Task<IReadOnlyList<SlotDayDto>> GetSlotsAsync(Service service, Guid? specialistId)
    {
        var grid = Grid();
        if (grid.Count == 0) return [];
        var candidates = await CandidatesAsync(service.Category, specialistId);
        var busy = await BusyAsync(candidates, grid[0].StartUtc, grid[^1].StartUtc);
        return grid
            .GroupBy(g => g.Date)
            .Select(day => new SlotDayDto(day.Key, day
                .Select(g => new SlotDto(g.StartUtc, g.Time, candidates.Any(c => !busy.Contains((c, g.StartUtc)))))
                .ToList()))
            .ToList();
    }

    /// <summary>Свободный специалист на это время: выбранный клиентом или первый свободный.</summary>
    public async Task<Guid?> PickSpecialistAsync(Service service, Guid? specialistId, DateTime startUtc)
    {
        startUtc = DateTime.SpecifyKind(startUtc, DateTimeKind.Utc);
        var candidates = await CandidatesAsync(service.Category, specialistId);
        var busy = await BusyAsync(candidates, startUtc, startUtc);
        return candidates.Cast<Guid?>().FirstOrDefault(c => !busy.Contains((c!.Value, startUtc)));
    }
}
