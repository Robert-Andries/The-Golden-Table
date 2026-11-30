using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Orders.Application.Abstractions.Data;
using GoldenTable.Modules.Orders.Domain.Dishes.Abstractions;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Abstractions;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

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
            return Result.Failure(OrderErrors.ConcurrencyConflict);
        }
        
        Result<Money> totalPriceResult = await OrderPricing.CalculateTotalAsync(
            request.Items, dishCacheService, dishRepository, cancellationToken);
        if (totalPriceResult.IsFailure)
        {
            return Result.Failure(totalPriceResult.Error);
        }

        var items = request.Items
            .Select(item => new DishItem(item.id, item.itemSizeName, item.quantity))
            .ToList();

        Result modifyItemsResult = order.ModifyItems(items, totalPriceResult.Value, dateTimeProvider.UtcNow);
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
            return Result.Failure(OrderErrors.ConcurrencyConflict);
        }

        await orderCacheService.UpdateAsync(order, cancellationToken);

        return Result.Success();
    }
}
