using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Orders.Domain.Dishes;
using GoldenTable.Modules.Orders.Domain.Dishes.Abstractions;
using GoldenTable.Modules.Orders.Domain.Dishes.ValueObjects;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

namespace GoldenTable.Modules.Orders.Application.Orders;

/// <summary>
///     Prices the items of an order from the dishes' current prices.
/// </summary>
internal static class OrderPricing
{
    private sealed record PricedItem(DishItem Item, Money LineTotal);
    internal sealed record PricedOrder(Money Total, List<DishItem> Items);

    /// <summary>
    ///     Sums, over every item, the dish's base price plus its size's surcharge, times the quantity.
    /// </summary>
    /// <returns>The total, or the first error met: invalid quantity, unknown dish or size, mixed currencies</returns>
    public static async Task<Result<PricedOrder>> CalculateAsync(
        IReadOnlyCollection<(Guid id, string? itemSizeName, int quantity)> items,
        IDishCacheService dishCacheService,
        IDishRepository dishRepository,
        CancellationToken cancellationToken)
    {
        List<DishItem> pricedItems = [];
        Money? total = null;
        foreach ((Guid id, string? itemSizeName, int quantity) in items)
        {
            Result<PricedItem> itemPriceResult = await PriceItemAsync(
                id, itemSizeName, quantity, dishCacheService, dishRepository, cancellationToken);
            if (itemPriceResult.IsFailure)
            {
                return Result.Failure<PricedOrder>(itemPriceResult.Error);
            }

            pricedItems.Add(itemPriceResult.Value.Item);
            Money line = itemPriceResult.Value.LineTotal;
            Result<Money> totalResult = total is null ? line : total.Add(line);
            if (totalResult.IsFailure)
            {
                return Result.Failure<PricedOrder>(totalResult.Error);
            }

            total = totalResult.Value;
        }

        return total is null ? Result.Failure<PricedOrder>(OrderErrors.InvalidItems) : new PricedOrder(total, pricedItems);
    }

    private static async Task<Result<PricedItem>> PriceItemAsync(
        Guid dishId,
        string? itemSizeName,
        int quantity,
        IDishCacheService dishCacheService,
        IDishRepository dishRepository,
        CancellationToken cancellationToken)
    {
        if (quantity <= 0)
        {
            return Result.Failure<PricedItem>(OrderErrors.InvalidQuantity);
        }

        Dish? dish = await dishCacheService.GetAsync(dishId, cancellationToken);
        if (dish is null)
        {
            dish = await dishRepository.GetAsync(dishId, cancellationToken);
            if (dish is not null)
            {
                await dishCacheService.UpdateAsync(dish, cancellationToken);
            }
        }

        if (dish is null)
        {
            return Result.Failure<PricedItem>(DishErrors.NotFound);
        }

        decimal itemPrice = dish.BasePrice.Amount;
        if (itemSizeName is not null)
        {
            DishSize? size = dish.Sizes.FirstOrDefault(s => s.Name == itemSizeName);
            if (size is null)
            {
                return Result.Failure<PricedItem>(DishErrors.InvalidSize);
            }

            itemPrice += size.PriceAdded;
        }

        Result<Money> line = Money.Create(itemPrice * quantity, dish.BasePrice.Currency.Code);
        return line.IsFailure
            ? Result.Failure<PricedItem>(line.Error)
            : new PricedItem(new DishItem(dishId, itemSizeName, quantity, dish.Name.Value, itemPrice), line.Value);
    }
}
