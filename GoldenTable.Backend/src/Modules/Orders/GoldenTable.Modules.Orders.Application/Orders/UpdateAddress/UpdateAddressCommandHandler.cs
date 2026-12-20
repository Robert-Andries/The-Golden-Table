using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Orders.Application.Abstractions.Data;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Abstractions;

namespace GoldenTable.Modules.Orders.Application.Orders.UpdateAddress;

internal sealed class UpdateAddressCommandHandler(
    IOrderRepository orderRepository,
    IOrderCacheService orderCacheService,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider)
    : ICommandHandler<UpdateAddressCommand>
{
    public async Task<Result> Handle(UpdateAddressCommand request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        // Changes start from the database, never the cache: a cached copy may be stale, and EF cannot
        // save a detached order whose items it has never tracked
        Order? order = await orderRepository.GetAsync(request.OrderId, cancellationToken);
        
        // Someone else's order is reported as missing so its existence isn't revealed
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

        Result orderResult = order.UpdateAddress(request.NewAddress, dateTimeProvider.UtcNow);
        if (orderResult.IsFailure)
        {
            return Result.Failure(orderResult.Error);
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
