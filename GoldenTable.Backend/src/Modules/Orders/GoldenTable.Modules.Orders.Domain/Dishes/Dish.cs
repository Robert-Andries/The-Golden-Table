using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Orders.Domain.Dishes.Events;
using GoldenTable.Modules.Orders.Domain.Dishes.ValueObjects;
using Name = GoldenTable.Common.Domain.Name;

namespace GoldenTable.Modules.Orders.Domain.Dishes;

public sealed class Dish : Entity
{
    private List<DishSize> _sizes = [];

    private Dish()
    {
    }

    /// <summary> The dish name </summary>
    public Name Name { get; private set; }

    /// <summary> The dish base price </summary>
    public Money BasePrice { get; private set; }

    /// <summary>When was the dish created</summary>
    public DateTime CreatedOnUtc { get; private set; }

    /// <summary>When was the dish last modified</summary>
    public DateTime ModifiedOnUtc { get; private set; }

    /// <summary>The sizes of a dish (e.g. small, medium, large)</summary>
    public IReadOnlyCollection<DishSize> Sizes => _sizes.AsReadOnly();

    /// <summary>When the Catalog made the name change this copy last applied</summary>
    public DateTime? NameChangedOnUtc { get; private set; }

    /// <summary>When the Catalog made the price change this copy last applied</summary>
    public DateTime? PriceChangedOnUtc { get; private set; }

    /// <summary>When the Catalog made the sizes change this copy last applied</summary>
    public DateTime? SizesChangedOnUtc { get; private set; }

    /// <summary>
    ///     Factory method to create a dish
    /// </summary>
    public static Result<Dish> Create(Name name, Money basePrice, DateTime nowUtc, List<DishSize> sizes)
    {
        return Create(Guid.NewGuid(), name, basePrice, nowUtc, sizes);
    }

    /// <summary>
    ///     Factory method to create a dish with a known id (e.g. a copy of a dish owned by another module)
    /// </summary>
    public static Result<Dish> Create(Guid id, Name name, Money basePrice, DateTime nowUtc, List<DishSize> sizes)
    {
        if (!name.IsValid())
        {
            return Result.Failure<Dish>(DishErrors.InvalidName);
        }

        var dish = new Dish
        {
            Id = id,
            Name = name,
            BasePrice = basePrice,
            CreatedOnUtc = nowUtc,
            ModifiedOnUtc = nowUtc,
            _sizes = sizes
        };
        dish.Raise(new DishCreatedDomainEvent(dish.Id));
        return Result.Success(dish);
    }

    /// <summary>
    ///     Method to update the name of the dish
    /// </summary>
    /// <param name="name">The new name</param>
    /// <param name="nowUtc">When the action was performed</param>
    public Result UpdateName(Name name, DateTime nowUtc)
    {
        if (!name.IsValid())
        {
            return Result.Failure(DishErrors.InvalidName);
        }

        if (Name == name)
        {
            return Result.Failure(DishErrors.SameName);
        }

        Name = name;
        ModifiedOnUtc = nowUtc;
        Raise(new DishRenamedDomainEvent(Id, name));
        return Result.Success();
    }

    /// <summary>
    ///     Method used to update the BasePrice property
    /// </summary>
    /// <param name="newPrice">The new price</param>
    /// <param name="nowUtc">When update occurred</param>
    /// <returns>Result indicating success and the error that occurred </returns>
    public Result UpdateBasePrice(Money newPrice, DateTime nowUtc)
    {
        if (BasePrice == newPrice)
        {
            return DishErrors.SamePrice;
        }

        BasePrice = newPrice;
        ModifiedOnUtc = nowUtc;
        Raise(new DishUpdatedPriceDomainEvent(Id, newPrice.Amount, newPrice.Currency.Code));
        return Result.Success();
    }

    /// <summary>
    ///     Assigns the provided sizes to the dish, removing the previous sizes
    /// </summary>
    /// <param name="sizes">The sizes to assign</param>
    /// <param name="nowUtc">When the operation occurred</param>
    /// <returns>Result indicating success and the error that occurred</returns>
    public Result UpdateSizes(IReadOnlyList<DishSize> sizes, DateTime nowUtc)
    {
        if (sizes.Any(s => string.IsNullOrEmpty(s.Name) || s.Weight <= 0))
        {
            return DishErrors.InvalidSize;
        }

        if (sizes.DistinctBy(s => s.Name).Count() != sizes.Count)
        {
            return DishErrors.SizeAlreadyPresent;
        }

        if (_sizes.OrderBy(s => s.Name).SequenceEqual(sizes.OrderBy(s => s.Name)))
        {
            return Result.Success();
        }

        _sizes.Clear();
        _sizes.AddRange(sizes);
        ModifiedOnUtc = nowUtc;
        Raise(new DishUpdatedSizesDomainEvent(Id, _sizes.ToList()));
        return Result.Success();
    }

    /// <summary>
    ///     Applies a name change made in the Catalog, unless a newer one was already applied
    /// </summary>
    /// <param name="name">The new name</param>
    /// <param name="changedOnUtc">When the Catalog changed the name</param>
    /// <param name="nowUtc">When the change is applied to this copy</param>
    /// <returns><see cref="DishErrors.StaleChange" /> when a newer change was already applied</returns>
    public Result SyncName(Name name, DateTime changedOnUtc, DateTime nowUtc)
    {
        if (changedOnUtc < NameChangedOnUtc)
        {
            return DishErrors.StaleChange;
        }

        Result result = UpdateName(name, nowUtc);
        if (result.IsFailure && result.Error != DishErrors.SameName)
        {
            return result;
        }

        // Recorded even when the name didn't change, so an older change can't overwrite it later
        NameChangedOnUtc = changedOnUtc;
        return Result.Success();
    }

    /// <summary>
    ///     Applies a price change made in the Catalog, unless a newer one was already applied
    /// </summary>
    /// <param name="newPrice">The new price</param>
    /// <param name="changedOnUtc">When the Catalog changed the price</param>
    /// <param name="nowUtc">When the change is applied to this copy</param>
    /// <returns><see cref="DishErrors.StaleChange" /> when a newer change was already applied</returns>
    public Result SyncBasePrice(Money newPrice, DateTime changedOnUtc, DateTime nowUtc)
    {
        if (changedOnUtc < PriceChangedOnUtc)
        {
            return DishErrors.StaleChange;
        }

        Result result = UpdateBasePrice(newPrice, nowUtc);
        if (result.IsFailure && result.Error != DishErrors.SamePrice)
        {
            return result;
        }

        // Recorded even when the price didn't change, so an older change can't overwrite it later
        PriceChangedOnUtc = changedOnUtc;
        return Result.Success();
    }

    /// <summary>
    ///     Applies a sizes change made in the Catalog, unless a newer one was already applied
    /// </summary>
    /// <param name="sizes">The new sizes</param>
    /// <param name="changedOnUtc">When the Catalog changed the sizes</param>
    /// <param name="nowUtc">When the change is applied to this copy</param>
    /// <returns><see cref="DishErrors.StaleChange" /> when a newer change was already applied</returns>
    public Result SyncSizes(IReadOnlyList<DishSize> sizes, DateTime changedOnUtc, DateTime nowUtc)
    {
        if (changedOnUtc < SizesChangedOnUtc)
        {
            return DishErrors.StaleChange;
        }

        Result result = UpdateSizes(sizes, nowUtc);
        if (result.IsFailure)
        {
            return result;
        }

        SizesChangedOnUtc = changedOnUtc;
        return Result.Success();
    }
}
