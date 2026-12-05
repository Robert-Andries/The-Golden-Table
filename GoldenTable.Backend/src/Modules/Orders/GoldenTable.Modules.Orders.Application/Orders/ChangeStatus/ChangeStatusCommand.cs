using GoldenTable.Common.Application.Messaging;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

namespace GoldenTable.Modules.Orders.Application.Orders.ChangeStatus;

/// <param name="ExpectedVersion">
///     The order version the client read. The change is rejected with a conflict if the order has changed since.
/// </param>
public sealed record ChangeStatusCommand(Guid OrderId, OrderStatus NewStatus, int ExpectedVersion) : ICommand;
