using GoldenTable.Common.Application.Messaging;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

namespace GoldenTable.Modules.Orders.Application.Orders.UpdateAddress;

/// <param name="ExpectedVersion">
///     The order version the client read. The change is rejected with a conflict if the order has changed since.
/// </param>
public sealed record UpdateAddressCommand(Guid CustomerId, Guid OrderId, Address NewAddress, int ExpectedVersion)
    : ICommand;
