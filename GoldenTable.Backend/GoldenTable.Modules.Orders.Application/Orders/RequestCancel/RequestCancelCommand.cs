using GoldenTable.Common.Application.Messaging;

namespace GoldenTable.Modules.Orders.Application.Orders.RequestCancel;

/// <param name="ExpectedVersion">
///     The order version the client read. The change is rejected with a conflict if the order has changed since.
/// </param>
public sealed record RequestCancelCommand(Guid CustomerId, Guid OrderId, int ExpectedVersion) : ICommand;
