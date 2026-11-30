using GoldenTable.Common.Domain;
using GoldenTable.Modules.Catalog.Domain.Dishes;

namespace GoldenTable.Modules.Catalog.Application.Dishes.CreateDish;

/// <summary>
///     The idempotency key already created a dish, but from a different request: the first response was lost and
///     the client changed the form before trying again. Carries that dish, so the client can apply its changes to it
///     instead of creating a second dish.
/// </summary>
public sealed record DishAlreadyCreatedError : Error
{
    public DishAlreadyCreatedError(Dish dish)
        : base(
            "DishErrors.AlreadyCreated",
            "A dish was already created with this idempotency key, from a different request.",
            ErrorType.Conflict)
    {
        Dish = dish;
    }

    public Dish Dish { get; }
}
