using GoldenTable.Common.Application.Messaging;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

namespace GoldenTable.Modules.Orders.Application.Orders.Create;

/// <param name="IdempotencyKey">
///     The client's key for this checkout attempt. Sending the same request again with the same key returns the
///     order it already placed instead of placing a second one.
/// </param>
public sealed record CreateOrderCommand(
    Guid CustomerId,
    IReadOnlyCollection<(Guid id, string? itemSizeName, int quantity)> Items,
    Address Address,
    Guid IdempotencyKey) : ICommand<Order>;
