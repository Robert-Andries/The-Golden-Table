using System.Collections.Concurrent;
using GoldenTable.Modules.Orders.Domain.Dishes;
using GoldenTable.Modules.Orders.Domain.Dishes.Abstractions;
using Microsoft.Extensions.DependencyInjection;

namespace GoldenTable.Modules.Orders.Tests.IntegrationTests.Abstractions;

/// <summary>
///     Makes the dish dependencies of the inbox handlers fail for chosen dishes, like a database or cache that is
///     briefly down. Keyed by dish, so the tests that share the app don't affect each other.
/// </summary>
public sealed class FaultInjection
{
    private const int Always = int.MaxValue;

    private readonly ConcurrentDictionary<(FaultPoint Point, Guid DishId), Fault> _faults = new();

    /// <param name="point">Where to fail</param>
    /// <param name="dishId">The dish to fail for</param>
    /// <param name="times">How many times to fail, always by default</param>
    /// <param name="when">Fails only for the dish in this state, e.g. only for one of two price changes</param>
    public void Fail(FaultPoint point, Guid dishId, int times = Always, Func<Dish, bool>? when = null)
    {
        _faults[(point, dishId)] = new Fault(times, when ?? (_ => true));
    }

    internal void ThrowIfFailing(FaultPoint point, Dish dish)
    {
        (FaultPoint, Guid) key = (point, dish.Id);
        if (!_faults.TryGetValue(key, out Fault? fault) || fault.TimesLeft <= 0 || !fault.When(dish))
        {
            return;
        }

        if (fault.TimesLeft != Always)
        {
            _faults[key] = fault with { TimesLeft = fault.TimesLeft - 1 };
        }

        throw new InvalidOperationException($"Injected failure: {point} for dish '{dish.Id}'");
    }

    /// <summary>
    ///     Wraps the registered <typeparamref name="TService" /> in <typeparamref name="TDecorator" />,
    ///     keeping its lifetime
    /// </summary>
    internal static void Decorate<TService, TDecorator>(IServiceCollection services)
        where TService : class
        where TDecorator : TService
    {
        ServiceDescriptor descriptor = services.Last(d => d.ServiceType == typeof(TService));
        services.Remove(descriptor);
        services.Add(new ServiceDescriptor(
            typeof(TService),
            sp => ActivatorUtilities.CreateInstance<TDecorator>(sp, CreateInner(sp, descriptor)),
            descriptor.Lifetime));
    }

    private static object CreateInner(IServiceProvider sp, ServiceDescriptor descriptor)
    {
        return descriptor.ImplementationInstance
               ?? descriptor.ImplementationFactory?.Invoke(sp)
               ?? ActivatorUtilities.CreateInstance(sp, descriptor.ImplementationType!);
    }

    private sealed record Fault(int TimesLeft, Func<Dish, bool> When);
}

public enum FaultPoint
{
    /// <summary>Adding a dish to the repository, before the handler saves</summary>
    AddDish,

    /// <summary>Updating the cached dish, after the handler saved its changes</summary>
    CacheDish
}

internal sealed class FaultyDishRepository(IDishRepository inner, FaultInjection faults) : IDishRepository
{
    public Task AddAsync(Dish dish, CancellationToken cancellationToken = default)
    {
        faults.ThrowIfFailing(FaultPoint.AddDish, dish);
        return inner.AddAsync(dish, cancellationToken);
    }

    public Task<Dish?> GetAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return inner.GetAsync(id, cancellationToken);
    }

    public Task<List<Dish>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return inner.GetAllAsync(cancellationToken);
    }

    public Task UpdateAsync(Dish dish, CancellationToken cancellationToken = default)
    {
        return inner.UpdateAsync(dish, cancellationToken);
    }

    public void Remove(Dish dish)
    {
        inner.Remove(dish);
    }
}

internal sealed class FaultyDishCacheService(IDishCacheService inner, FaultInjection faults) : IDishCacheService
{
    public Task<Dish?> GetAsync(Guid dishId, CancellationToken cancellationToken = default)
    {
        return inner.GetAsync(dishId, cancellationToken);
    }

    public Task UpdateAsync(Dish dish, CancellationToken cancellationToken = default)
    {
        faults.ThrowIfFailing(FaultPoint.CacheDish, dish);
        return inner.UpdateAsync(dish, cancellationToken);
    }

    public Task RemoveAsync(Guid dishId, CancellationToken cancellationToken = default)
    {
        return inner.RemoveAsync(dishId, cancellationToken);
    }
}
