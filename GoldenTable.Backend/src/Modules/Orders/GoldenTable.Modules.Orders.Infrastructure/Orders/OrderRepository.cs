using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Abstractions;
using GoldenTable.Modules.Orders.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace GoldenTable.Modules.Orders.Infrastructure.Orders;

internal sealed class OrderRepository(OrdersDbContext context) : IOrderRepository
{
    public async Task AddAsync(Order order, CancellationToken cancellationToken = default)
    {
        await context.Orders.AddAsync(order, cancellationToken);
    }

    // Tracked on purpose: the caller changes the order and saves, and EF writes only the changed columns,
    // guarded by the version it loaded
    public Task<Order?> GetAsync(Guid orderId, CancellationToken cancellationToken = default)
    {
        return context.Orders.FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken);
    }

    public Task<Order?> GetByIdempotencyKeyAsync(
        Guid customerId,
        Guid idempotencyKey,
        CancellationToken cancellationToken = default)
    {
        return context.Orders
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.CustomerId == customerId && o.IdempotencyKey == idempotencyKey,
                cancellationToken);
    }

    public Task<List<Order>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return context.Orders
            .AsNoTracking()
            .OrderByDescending(o => o.CreatedOnUtc)
            .ToListAsync(cancellationToken);
    }

    public Task<List<Order>> GetByCustomerAsync(Guid customerId, CancellationToken cancellationToken = default)
    {
        return context.Orders
            .AsNoTracking()
            .Where(o => o.CustomerId == customerId)
            .OrderByDescending(o => o.CreatedOnUtc)
            .ToListAsync(cancellationToken);
    }

    public void Remove(Order order)
    {
        context.Orders.Remove(order);
    }
}
