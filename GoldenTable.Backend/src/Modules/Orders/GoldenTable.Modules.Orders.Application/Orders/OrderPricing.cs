using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Orders.Domain.Dishes;
using GoldenTable.Modules.Orders.Domain.Dishes.Abstractions;
using GoldenTable.Modules.Orders.Domain.Dishes.ValueObjects;
using GoldenTable.Modules.Orders.Domain.Orders;

namespace GoldenTable.Modules.Orders.Application.Orders;

/// <summary>
///     Prices the items of an order from the dishes' current prices.
/// </summary>
internal static class OrderPricing
{
    /// <summary>
    ///     Sums, over every item, the dish's base price plus its size's surcharge, times the quantity.
    /// </summary>
    /// <returns>The total, or the first error met: invalid quantity, unknown dish or size, mixed currencies</returns>
    public static async Task<Result<Money>> CalculateTotalAsync(
        IReadOnlyCollection<(Guid id, string? itemSizeName, int quantity)> items,
        IDishCacheService dishCacheService,
        IDishRepository dishRepository,
        CancellationToken cancellationToken)
    {
        Money? total = null;
        foreach ((Guid id, string? itemSizeName, int quantity) in items)
        {
            Result<Money> itemPriceResult = await PriceItemAsync(
                id, itemSizeName, quantity, dishCacheService, dishRepository, cancellationToken);
            if (itemPriceResult.IsFailure)
            {
                return itemPriceResult;
            }

            // Money is immutable: Add returns the new total
            Result<Money> totalResult = total is null ? itemPriceResult : total.Add(itemPriceResult.Value);
            if (totalResult.IsFailure)
            {
                return totalResult;
            }

            total = totalResult.Value;
        }

        return total is null ? Result.Failure<Money>(OrderErrors.InvalidItems) : total;
    }

    private static async Task<Result<Money>> PriceItemAsync(
        Guid dishId,
        string? itemSizeName,
        int quantity,
        IDishCacheService dishCacheService,
        IDishRepository dishRepository,
        CancellationToken cancellationToken)
    {
        if (quantity <= 0)
        {
            return Result.Failure<Money>(OrderErrors.InvalidQuantity);
        }

        Dish? dish = await dishCacheService.GetAsync(dishId, cancellationToken) ??
                     await dishRepository.GetAsync(dishId, cancellationToken);
        if (dish is null)
        {
            return Result.Failure<Money>(DishErrors.NotFound);
        }

        decimal itemPrice = dish.BasePrice.Amount;
        if (itemSizeName is not null)
        {
            DishSize? size = dish.Sizes.FirstOrDefault(s => s.Name == itemSizeName);
            if (size is null)
            {
                return Result.Failure<Money>(DishErrors.InvalidSize);
            }

            itemPrice += size.PriceAdded;
        }

        return Money.Create(itemPrice * quantity, dish.BasePrice.Currency.Code);
    }
}
