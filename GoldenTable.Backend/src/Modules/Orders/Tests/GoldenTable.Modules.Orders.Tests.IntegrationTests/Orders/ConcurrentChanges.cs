using FluentAssertions;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Orders.Application.Orders.ChangeStatus;
using GoldenTable.Modules.Orders.Application.Orders.GetOrderById;
using GoldenTable.Modules.Orders.Application.Orders.ModifyItems;
using GoldenTable.Modules.Orders.Application.Orders.RequestCancel;
using GoldenTable.Modules.Orders.Application.Orders.UpdateAddress;
using GoldenTable.Modules.Orders.Domain.Dishes;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Abstractions;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;
using GoldenTable.Modules.Orders.Infrastructure.Database;
using GoldenTable.Modules.Orders.Tests.IntegrationTests.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GoldenTable.Modules.Orders.Tests.IntegrationTests.Orders;

/// <summary>
///     Two people change the same order: the one who acts on a stale copy is rejected instead of
///     silently overwriting the other one's change
/// </summary>
public sealed class ConcurrentChanges(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    [Fact]
    public async Task Should_RejectSecondSave_WhenOrderWasSavedByAnotherContextAfterItWasLoaded()
    {
        // Arrange
        Order seeded = await PutOrderInDbAsync(Guid.NewGuid());
        Dish dish = await PutDishInDbAsync(5m);

        await using AsyncServiceScope firstScope = Factory.Services.CreateAsyncScope();
        await using AsyncServiceScope secondScope = Factory.Services.CreateAsyncScope();
        OrdersDbContext firstContext = firstScope.ServiceProvider.GetRequiredService<OrdersDbContext>();
        OrdersDbContext secondContext = secondScope.ServiceProvider.GetRequiredService<OrdersDbContext>();

        // Both load the same version of the order
        Order firstCopy = await firstContext.Orders.SingleAsync(o => o.Id == seeded.Id);
        Order secondCopy = await secondContext.Orders.SingleAsync(o => o.Id == seeded.Id);

        firstCopy.UpdateStatus(OrderStatus.Confirmed, DateTime.UtcNow).IsSuccess.Should().BeTrue();
        await firstContext.SaveChangesAsync();

        secondCopy.ModifyItems([new DishItem(dish.Id, null, 2)], Money.Create(10m, "EUR").Value, DateTime.UtcNow)
            .IsSuccess.Should().BeTrue();

        // Act
        Func<Task> secondSave = () => secondContext.SaveChangesAsync();

        // Assert
        await secondSave.Should().ThrowAsync<ConcurrencyException>();
        Order dbOrder = await GetOrderFromDbAsync(seeded.Id);
        dbOrder.Status.Should().Be(OrderStatus.Confirmed);
        dbOrder.Items.Should().BeEquivalentTo(seeded.Items);
        dbOrder.Version.Should().Be(seeded.Version + 1);
    }

    [Fact]
    public async Task Should_KeepConfirmedStatus_WhenItemsAreModifiedFromAStaleForm()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Order order = await PutOrderInDbAsync(customerId);
        Dish dish = await PutDishInDbAsync(5m);
        // Staff confirm the order while the customer still has the form opened on the version they read
        Result confirmed = await SendAsync(new ChangeStatusCommand(order.Id, OrderStatus.Confirmed, order.Version));

        // Act
        Result result = await SendAsync(new ModifyItemsCommand(
            customerId,
            order.Id,
            [(dish.Id, null, 2)],
            order.Version));

        // Assert
        confirmed.IsSuccess.Should().BeTrue();
        result.Error.Should().Be(OrderErrors.ConcurrencyConflict);
        Order dbOrder = await GetOrderFromDbAsync(order.Id);
        dbOrder.Status.Should().Be(OrderStatus.Confirmed);
        dbOrder.Items.Should().BeEquivalentTo(order.Items);
        dbOrder.TotalPrice.Should().Be(order.TotalPrice);
    }

    [Fact]
    public async Task Should_ReturnConflict_WhenStatusIsChangedFromAStaleVersion()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Order order = await PutOrderInDbAsync(customerId);
        await SendAsync(new RequestCancelCommand(customerId, order.Id, order.Version));

        // Act
        Result result = await SendAsync(new ChangeStatusCommand(order.Id, OrderStatus.Confirmed, order.Version));

        // Assert
        result.Error.Should().Be(OrderErrors.ConcurrencyConflict);
        (await GetOrderFromDbAsync(order.Id)).Status.Should().Be(OrderStatus.Placed);
    }

    [Fact]
    public async Task Should_ReturnConflict_WhenAddressIsUpdatedFromAStaleVersion()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Order order = await PutOrderInDbAsync(customerId);
        await SendAsync(new ChangeStatusCommand(order.Id, OrderStatus.Confirmed, order.Version));

        // Act
        Result result = await SendAsync(new UpdateAddressCommand(customerId, order.Id, NewAddress(), order.Version));

        // Assert
        result.Error.Should().Be(OrderErrors.ConcurrencyConflict);
        (await GetOrderFromDbAsync(order.Id)).Address.Should().Be(order.Address);
    }

    [Fact]
    public async Task Should_ReturnConflict_WhenCancelIsRequestedFromAStaleVersion()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Order order = await PutOrderInDbAsync(customerId);
        await SendAsync(new ChangeStatusCommand(order.Id, OrderStatus.Confirmed, order.Version));

        // Act
        Result result = await SendAsync(new RequestCancelCommand(customerId, order.Id, order.Version));

        // Assert
        result.Error.Should().Be(OrderErrors.ConcurrencyConflict);
        (await GetOrderFromDbAsync(order.Id)).CancelRequested.Should().BeFalse();
    }

    [Fact]
    public async Task Should_ReturnConflict_WhenExpectedVersionIsAhead()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Order order = await PutOrderInDbAsync(customerId);

        // Act
        Result result = await SendAsync(new RequestCancelCommand(customerId, order.Id, order.Version + 5));

        // Assert
        result.Error.Should().Be(OrderErrors.ConcurrencyConflict);
        (await GetOrderFromDbAsync(order.Id)).CancelRequested.Should().BeFalse();
    }

    [Fact]
    public async Task Should_ReturnNotFound_NotConflict_WhenAnotherCustomerUsesAStaleVersion()
    {
        // Arrange
        // A conflict would reveal that the order exists, so ownership is checked first
        Order order = await PutOrderInDbAsync(Guid.NewGuid());

        // Act
        Result result = await SendAsync(new RequestCancelCommand(Guid.NewGuid(), order.Id, order.Version + 1));

        // Assert
        result.Error.Should().Be(OrderErrors.NotFound);
    }

    [Fact]
    public async Task Should_RefreshStaleCacheEntry_WhenAChangeIsRejectedAsStale()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Order order = await PutOrderInDbAsync(customerId);
        await SendAsync(new ChangeStatusCommand(order.Id, OrderStatus.Confirmed, order.Version));
        // A read that loaded the order before the change wrote its copy to the cache after it
        await using (AsyncServiceScope scope = Factory.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<IOrderCacheService>().UpdateAsync(order);
        }

        Result<Order> staleRead = await SendAsync(new GetOrderByIdQuery(order.Id, customerId));

        // Act
        Result rejected = await SendAsync(new RequestCancelCommand(customerId, order.Id, staleRead.Value.Version));
        Result<Order> freshRead = await SendAsync(new GetOrderByIdQuery(order.Id, customerId));
        Result retried = await SendAsync(new RequestCancelCommand(customerId, order.Id, freshRead.Value.Version));

        // Assert
        staleRead.Value.Version.Should().Be(order.Version);
        rejected.Error.Should().Be(OrderErrors.ConcurrencyConflict);
        freshRead.Value.Version.Should().Be(order.Version + 1);
        retried.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public async Task Should_IncreaseVersionByOne_WithEverySavedChange()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Order order = await PutOrderInDbAsync(customerId);

        // Act
        await SendAsync(new ChangeStatusCommand(order.Id, OrderStatus.Confirmed, order.Version));
        await SendAsync(new UpdateAddressCommand(customerId, order.Id, NewAddress(), order.Version + 1));

        // Assert
        (await GetOrderFromDbAsync(order.Id)).Version.Should().Be(order.Version + 2);
    }
}
