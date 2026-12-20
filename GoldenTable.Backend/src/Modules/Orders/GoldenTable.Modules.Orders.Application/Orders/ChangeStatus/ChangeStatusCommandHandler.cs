using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Orders.Application.Abstractions.Data;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Abstractions;

namespace GoldenTable.Modules.Orders.Application.Orders.ChangeStatus;

internal sealed class ChangeStatusCommandHandler(
    IOrderRepository orderRepository,
    IOrderCacheService orderCacheService,
    IUnitOfWork unitOfWork,
    IDateTimeProvider dateTimeProvider)
    : ICommandHandler<ChangeStatusCommand>
{
    public async Task<Result> Handle(ChangeStatusCommand request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        
        Order? order = await orderRepository.GetAsync(request.OrderId, cancellationToken);

        if (order is null)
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

        Result changeStatusResult = order.UpdateStatus(request.NewStatus, dateTimeProvider.UtcNow);
        if (changeStatusResult.IsFailure)
        {
            return Result.Failure(changeStatusResult.Error);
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
