using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace GoldenTable.Modules.Catalog.Application.Dishes.CreateDish;

/// <summary>
///     Fingerprint of what a create dish request asks for. Two requests with the same fingerprint create the same
///     dish, whatever order the client listed the sizes, tags and images in.
/// </summary>
/// <remarks>
///     Stored with the dish and compared when the request is repeated, so changing the format makes a request
///     repeated across the change look different. It only matters for retries in flight during a deploy.
/// </remarks>
internal static class CreateDishRequestHash
{
    public static string Compute(CreateDishCommand request)
    {
        var canonical = new
        {
            request.Name,
            request.Description,
            request.BasePriceAmount,
            request.BasePriceCurrency,
            Sizes = (request.Sizes ?? [])
                .OrderBy(s => s?.Name, StringComparer.Ordinal)
                .ThenBy(s => s?.PriceAdded)
                .ThenBy(s => s?.Weight)
                .Select(s => s is null ? null : new object[] { s.Name, s.PriceAdded, s.Weight }),
            Nutrition = new[]
            {
                request.Kcal, request.GramsOfFat, request.GramsOfCarbohydrates, request.GramsOfSugar,
                request.GramsOfProtein, request.GramsOfSalt
            },
            request.DishCategory,
            TagIds = (request.TagIds ?? []).Order(),
            ImageIds = (request.ImageIds ?? []).Order()
        };

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(canonical)));
        return Convert.ToHexString(hash);
    }
}
