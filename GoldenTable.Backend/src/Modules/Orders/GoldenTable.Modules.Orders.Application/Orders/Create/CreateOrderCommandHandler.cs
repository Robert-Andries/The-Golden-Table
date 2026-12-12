using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Orders.Application.Abstractions.Data;
using GoldenTable.Modules.Orders.Domain.Dishes.Abstractions;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Abstractions;

namespace GoldenTable.Modules.Orders.Application.Orders.Create;

internal sealed class CreateOrderCommandHandler(
    IDishRepository dishRepository,
    IDishCacheService dishCacheService,
    IOrderRepository orderRepository,
    IDateTimeProvider dateTimeProvider,
    IUnitOfWork unitOfWork)
    : ICommandHandler<CreateOrderCommand, Order>
{
    public async Task<Result<Order>> Handle(CreateOrderCommand request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (request.IdempotencyKey == Guid.Empty)
        {
            return Result.Failure<Order>(OrderErrors.InvalidIdempotencyKey);
        }

        string requestHash = CreateOrderRequestHash.Compute(request.Items, request.Address);

        Order? placed = await orderRepository.GetByIdempotencyKeyAsync(
            request.CustomerId, request.IdempotencyKey, cancellationToken);
        if (placed is not null)
        {
            return AnswerRepeat(placed, requestHash);
        }

        if (request.Items.Count == 0)
        {
            return Result.Failure<Order>(OrderErrors.InvalidItems);
        }

        Result<OrderPricing.PricedOrder> pricing = await OrderPricing.CalculateAsync(
            request.Items, dishCacheService, dishRepository, cancellationToken);
        if (pricing.IsFailure)
        {
            return Result.Failure<Order>(pricing.Error);
        }

        Result<Order> orderResult = Order.Create(request.CustomerId,
            pricing.Value.Total,
            pricing.Value.Items,
            request.Address,
            dateTimeProvider.UtcNow,
            request.IdempotencyKey,
            requestHash);
        if (orderResult.IsFailure)
        {
            return Result.Failure<Order>(orderResult.Error);
        }

        Order order = orderResult.Value;

        await orderRepository.AddAsync(order, cancellationToken);
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (UniqueConstraintException)
        {
            placed = await orderRepository.GetByIdempotencyKeyAsync(
                request.CustomerId, request.IdempotencyKey, cancellationToken);
            if (placed is null)
            {
                throw;
            }

            return AnswerRepeat(placed, requestHash);
        }

        return Result.Success(order);
    }

    /// <summary>
    ///     The exact same request gets the order it placed. A different request with the same key means the client
    ///     changed its mind after losing the first response: report the order so the client can update it.
    /// </summary>
    private static Result<Order> AnswerRepeat(Order placed, string requestHash)
    {
        return placed.RequestHash == requestHash
            ? Result.Success(placed)
            : Result.Failure<Order>(new OrderAlreadyPlacedError(placed));
    }
}
