using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Orders.Application.Abstractions.Data;
using GoldenTable.Modules.Orders.Domain.Dishes.Abstractions;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Abstractions;

namespace GoldenTable.Modules.Orders.Application.Orders.ModifyItems;

internal sealed class ModifyItemsCommandHandler (
    IOrderRepository orderRepository,
    IDishRepository dishRepository,
    IDishCacheService dishCacheService,
    IOrderCacheService orderCacheService,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider)
    : ICommandHandler<ModifyItemsCommand>
{
    public async Task<Result> Handle(ModifyItemsCommand request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (request.Items.Count == 0)
        {
            return Result.Failure<Order>(OrderErrors.InvalidItems);
        }
        
        // Changes start from the database, never the cache: a cached copy may be stale, and EF cannot
        // save a detached order whose items it has never tracked
        Order? order = await orderRepository.GetAsync(request.OrderId, cancellationToken);
        if (order is null || order.CustomerId != request.CustomerId)
        {
            return Result.Failure(OrderErrors.NotFound);
        }

        // The client acted on the version it read; if the order changed since, its request is based on stale data
        if (order.Version != request.ExpectedVersion)
        {
            // The client read a stale copy, possibly an outdated cache entry: refresh it from this database read so the
            // client gets the current version on its next read instead of failing until the cache entry expires
            await orderCacheService.UpdateAsync(order, cancellationToken);
            return Result.Failure(OrderErrors.ConcurrencyConflict);
        }
        
        Result<OrderPricing.PricedOrder> pricing = await OrderPricing.CalculateAsync(
            request.Items, dishCacheService, dishRepository, cancellationToken);
        if (pricing.IsFailure)
        {
            return Result.Failure(pricing.Error);
        }

        Result modifyItemsResult = order.ModifyItems(pricing.Value.Items, pricing.Value.Total, dateTimeProvider.UtcNow);
        if (modifyItemsResult.IsFailure)
        {
            return Result.Failure(modifyItemsResult.Error);
        }
        
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (ConcurrencyException)
        {
            // Someone else saved the order between loading it above and saving it here
            // The order held here is not what was saved, so drop the entry and let the next read load it from the database
            await orderCacheService.RemoveAsync(request.OrderId, cancellationToken);
            return Result.Failure(OrderErrors.ConcurrencyConflict);
        }

        await orderCacheService.UpdateAsync(order, cancellationToken);

        return Result.Success();
    }
}
