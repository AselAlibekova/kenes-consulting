using Kenes.Api.Contracts;
using Kenes.Api.Data;
using Kenes.Api.Models;
using Kenes.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Kenes.Api.Endpoints;

public static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/services", async (ServiceCategory? category, AppDbContext db) =>
        {
            var list = await db.Services.AsNoTracking()
                .Where(s => s.IsActive && (category == null || s.Category == category))
                .OrderBy(s => s.Sort)
                .ToListAsync();
            return list.Select(s => s.ToDto());
        });

        api.MapGet("/specialists", async (ServiceCategory? category, AppDbContext db) =>
        {
            var consultations = await db.Services.AsNoTracking()
                .Where(s => s.IsActive && s.RequiresSlot)
                .OrderBy(s => s.Sort)
                .ToListAsync();
            var list = await db.Specialists.AsNoTracking()
                .Where(s => s.IsActive && (category == null || s.Category == category))
                .OrderBy(s => s.Category).ThenBy(s => s.Name)
                .ToListAsync();
            return list.Select(s => s.ToDto(consultations.FirstOrDefault(c => c.Category == s.Category)?.Id));
        });

        api.MapGet("/slots", async (string serviceId, Guid? specialistId, AppDbContext db, BookingService booking) =>
        {
            var service = await db.Services.AsNoTracking().FirstOrDefaultAsync(s => s.Id == serviceId && s.IsActive);
            if (service is null) return Results.NotFound();
            if (!service.RequiresSlot) return Results.Ok(Array.Empty<SlotDayDto>());
            return Results.Ok(await booking.GetSlotsAsync(service, specialistId));
        });
    }
}
