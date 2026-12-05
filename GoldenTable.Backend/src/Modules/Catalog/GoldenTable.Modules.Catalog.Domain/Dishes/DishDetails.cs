using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Catalog.Domain.Dishes.Tag;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject.NutritionalValues;

namespace GoldenTable.Modules.Catalog.Domain.Dishes;

/// <summary>
///     What a new dish is made of, given to <see cref="Dish.Create" />
/// </summary>
/// <param name="Name">The dish name</param>
/// <param name="Description">The dish description</param>
/// <param name="BasePrice">The price of the dish before any size surcharge</param>
/// <param name="Sizes">The sizes the dish comes in</param>
/// <param name="NutritionalInformation">The dish nutritional values</param>
/// <param name="Category">The dish category</param>
/// <param name="Tags">The dish tags</param>
public sealed record DishDetails(
    Name Name,
    Description Description,
    Money BasePrice,
    List<DishSize> Sizes,
    NutritionalValues NutritionalInformation,
    DishCategory Category,
    List<DishTag> Tags);
