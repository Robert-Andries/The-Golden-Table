using GoldenTable.Common.Application.Messaging;

namespace GoldenTable.Modules.Orders.Application.Orders.ModifyItems;

/// <param name="ExpectedVersion">
///     The order version the client read. The change is rejected with a conflict if the order has changed since.
/// </param>
public sealed record ModifyItemsCommand(
    Guid CustomerId,
    Guid OrderId,
    IReadOnlyCollection<(Guid id, string? itemSizeName, int quantity)> Items,
    int ExpectedVersion) : ICommand;
