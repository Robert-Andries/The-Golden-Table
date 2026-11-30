using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

namespace GoldenTable.Modules.Orders.Application.Orders.Create;

/// <summary>
///     Fingerprint of what a create order request asks for: its items and address. Two requests with the same
///     fingerprint place the same order, whatever order the client listed the items in.
/// </summary>
/// <remarks>
///     Stored with the order and compared when the request is repeated, so changing the format makes a request
///     repeated across the change look different. It only matters for retries in flight during a deploy.
/// </remarks>
internal static class CreateOrderRequestHash
{
    public static string Compute(
        IReadOnlyCollection<(Guid id, string? itemSizeName, int quantity)> items,
        Address? address)
    {
        var canonical = new
        {
            Items = items
                .OrderBy(i => i.id)
                .ThenBy(i => i.itemSizeName, StringComparer.Ordinal)
                .ThenBy(i => i.quantity)
                .Select(i => new object?[] { i.id, i.itemSizeName, i.quantity }),
            Address = address is null
                ? null
                : new[] { address.County, address.City, address.Street, address.StreetNumber, address.ZipCode }
        };

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(canonical)));
        return Convert.ToHexString(hash);
    }
}
