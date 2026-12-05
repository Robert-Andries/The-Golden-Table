using GoldenTable.Common.Domain;
using GoldenTable.Modules.Orders.Domain.Orders;

namespace GoldenTable.Modules.Orders.Application.Orders.Create;

/// <summary>
///     The idempotency key already placed an order, but from a different request: the first response was lost and
///     the client changed the items or the address before trying again. Carries that order, so the client can apply
///     its changes to it instead of placing a second order.
/// </summary>
public sealed record OrderAlreadyPlacedError : Error
{
    public OrderAlreadyPlacedError(Order order)
        : base(
            "OrderErrors.AlreadyPlaced",
            "An order was already placed with this idempotency key, with different items or address.",
            ErrorType.Conflict)
    {
        Order = order;
    }

    public Order Order { get; }
}
