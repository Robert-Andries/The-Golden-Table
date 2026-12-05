using FluentAssertions;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Orders.Application.Orders.Create;
using GoldenTable.Modules.Orders.Domain.Dishes;
using GoldenTable.Modules.Orders.Domain.Dishes.ValueObjects;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;
using GoldenTable.Modules.Orders.Infrastructure.Database;
using GoldenTable.Modules.Orders.Tests.IntegrationTests.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GoldenTable.Modules.Orders.Tests.IntegrationTests.Orders;

/// <summary>
///     The client sends the same idempotency key on every try at placing a cart, so a try repeated after a lost
///     response finds the order the first one placed instead of placing a second one
/// </summary>
public sealed class CreateOrderIdempotency(IntegrationTestWebAppFactory factory) : BaseIntegrationTest(factory)
{
    [Fact]
    public async Task Should_StoreTheKeyAndRequestHash_WithTheOrder()
    {
        // Arrange
        Dish dish = await PutDishInDbAsync();
        var key = Guid.NewGuid();

        // Act
        Result<Order> result = await SendAsync(new CreateOrderCommand(Guid.NewGuid(), [(dish.Id, null, 1)], NewAddress(), key));

        // Assert
        Order dbOrder = await GetOrderFromDbAsync(result.Value.Id);
        dbOrder.IdempotencyKey.Should().Be(key);
        dbOrder.RequestHash.Should().MatchRegex("^[0-9A-F]{64}$");
    }

    [Fact]
    public async Task Should_ReturnThePlacedOrder_WhenTheSameRequestIsRepeated()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Dish dish = await PutDishInDbAsync();
        var command = new CreateOrderCommand(customerId, [(dish.Id, null, 2)], NewAddress(), Guid.NewGuid());
        Result<Order> first = await SendAsync(command);

        // Act
        Result<Order> repeat = await SendAsync(command);

        // Assert
        repeat.IsSuccess.Should().BeTrue();
        repeat.Value.Id.Should().Be(first.Value.Id);
        repeat.Value.Version.Should().Be(first.Value.Version);
        await ShouldHaveOrderCountAsync(customerId, 1);
    }

    [Fact]
    public async Task Should_ReturnThePlacedOrder_WhenTheRepeatListsTheItemsInAnotherOrder()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Dish pizza = await PutDishInDbAsync(10m, "EUR", new DishSize("Large", 4, 500));
        Dish drink = await PutDishInDbAsync(3m);
        Address address = NewAddress();
        var key = Guid.NewGuid();
        Result<Order> first = await SendAsync(new CreateOrderCommand(
            customerId, [(pizza.Id, "Large", 1), (drink.Id, null, 2)], address, key));

        // Act
        Result<Order> repeat = await SendAsync(new CreateOrderCommand(
            customerId, [(drink.Id, null, 2), (pizza.Id, "Large", 1)], address, key));

        // Assert
        repeat.Value.Id.Should().Be(first.Value.Id);
        await ShouldHaveOrderCountAsync(customerId, 1);
    }

    [Fact]
    public async Task Should_ReportThePlacedOrder_WhenTheKeyIsReusedWithOtherItems()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Dish dish = await PutDishInDbAsync();
        Dish drink = await PutDishInDbAsync(3m);
        Address address = NewAddress();
        var key = Guid.NewGuid();
        Result<Order> first = await SendAsync(new CreateOrderCommand(customerId, [(dish.Id, null, 1)], address, key));

        // Act
        // The first response was lost and the customer added a drink before trying again
        Result<Order> changed = await SendAsync(new CreateOrderCommand(
            customerId, [(dish.Id, null, 1), (drink.Id, null, 1)], address, key));

        // Assert
        OrderAlreadyPlacedError error = changed.Error.Should().BeOfType<OrderAlreadyPlacedError>().Subject;
        error.Order.Id.Should().Be(first.Value.Id);
        error.Order.Version.Should().Be(first.Value.Version);
        await ShouldHaveOrderCountAsync(customerId, 1);
        (await GetOrderFromDbAsync(first.Value.Id)).Items.Should().BeEquivalentTo(first.Value.Items);
    }

    [Fact]
    public async Task Should_ReportThePlacedOrder_WhenTheKeyIsReusedWithAnotherAddress()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Dish dish = await PutDishInDbAsync();
        var key = Guid.NewGuid();
        Result<Order> first = await SendAsync(new CreateOrderCommand(customerId, [(dish.Id, null, 1)], NewAddress(), key));

        // Act
        Result<Order> changed = await SendAsync(new CreateOrderCommand(customerId, [(dish.Id, null, 1)], NewAddress(), key));

        // Assert
        changed.Error.Should().BeOfType<OrderAlreadyPlacedError>()
            .Which.Order.Id.Should().Be(first.Value.Id);
        await ShouldHaveOrderCountAsync(customerId, 1);
    }

    [Fact]
    public async Task Should_PlaceSeparateOrders_WhenTwoCustomersSendTheSameKey()
    {
        // Arrange
        Dish dish = await PutDishInDbAsync();
        var key = Guid.NewGuid();

        // Act
        Result<Order> first = await SendAsync(new CreateOrderCommand(Guid.NewGuid(), [(dish.Id, null, 1)], NewAddress(), key));
        Result<Order> second = await SendAsync(new CreateOrderCommand(Guid.NewGuid(), [(dish.Id, null, 1)], NewAddress(), key));

        // Assert
        first.IsSuccess.Should().BeTrue();
        second.IsSuccess.Should().BeTrue();
        second.Value.Id.Should().NotBe(first.Value.Id);
    }

    [Fact]
    public async Task Should_ReturnThePlacedOrder_WhenADishWasRemovedBeforeTheRepeat()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Dish dish = await PutDishInDbAsync();
        var command = new CreateOrderCommand(customerId, [(dish.Id, null, 1)], NewAddress(), Guid.NewGuid());
        Result<Order> first = await SendAsync(command);
        await Context.Dishes.Where(d => d.Id == dish.Id).ExecuteDeleteAsync();

        // Act
        Result<Order> repeat = await SendAsync(command);

        // Assert
        repeat.IsSuccess.Should().BeTrue();
        repeat.Value.Id.Should().Be(first.Value.Id);
    }

    [Fact]
    public async Task Should_PlaceTheOrder_WhenTheKeyIsReusedAfterARejectedTry()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Dish dish = await PutDishInDbAsync();
        Address address = NewAddress();
        var key = Guid.NewGuid();
        // A rejected try stores nothing, so the customer can fix the cart and send it with the same key
        Result<Order> rejected = await SendAsync(new CreateOrderCommand(
            customerId, [(dish.Id, null, 1), (Guid.NewGuid(), null, 1)], address, key));

        // Act
        Result<Order> fixedTry = await SendAsync(new CreateOrderCommand(customerId, [(dish.Id, null, 1)], address, key));

        // Assert
        rejected.Error.Should().Be(DishErrors.NotFound);
        fixedTry.IsSuccess.Should().BeTrue();
        await ShouldHaveOrderCountAsync(customerId, 1);
    }

    [Fact]
    public async Task Should_PlaceOneOrder_WhenTheSameRequestArrivesSeveralTimesAtOnce()
    {
        // Arrange
        var customerId = Guid.NewGuid();
        Dish dish = await PutDishInDbAsync();
        var command = new CreateOrderCommand(customerId, [(dish.Id, null, 1)], NewAddress(), Guid.NewGuid());

        // Act
        Result<Order>[] results = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => SendAsync(command)));

        // Assert
        results.Should().OnlyContain(r => r.IsSuccess);
        results.Select(r => r.Value.Id).Distinct().Should().ContainSingle();
        await ShouldHaveOrderCountAsync(customerId, 1);
    }

    [Fact]
    public async Task Should_RejectASecondOrderWithTheSameKey_AtTheDatabase()
    {
        // Arrange
        // What a request that loses the race runs into: the other copy saved between its lookup and its save
        var customerId = Guid.NewGuid();
        var key = Guid.NewGuid();
        Order first = await PutOrderWithKeyAsync(customerId, key);

        await using AsyncServiceScope scope = Factory.Services.CreateAsyncScope();
        OrdersDbContext context = scope.ServiceProvider.GetRequiredService<OrdersDbContext>();
        context.Orders.Add(Order.Create(
            customerId, first.TotalPrice, [.. first.Items], NewAddress(), DateTime.UtcNow, key, "HASH").Value);

        // Act
        Func<Task> save = () => context.SaveChangesAsync();

        // Assert
        await save.Should().ThrowAsync<UniqueConstraintException>();
        await ShouldHaveOrderCountAsync(customerId, 1);
    }

    [Fact]
    public async Task Should_ReturnError_WhenTheKeyIsMissing()
    {
        // Arrange
        Dish dish = await PutDishInDbAsync();

        // Act
        Result<Order> result = await SendAsync(new CreateOrderCommand(Guid.NewGuid(), [(dish.Id, null, 1)], NewAddress(), Guid.Empty));

        // Assert
        result.Error.Should().Be(OrderErrors.InvalidIdempotencyKey);
        (await Context.Orders.AsNoTracking().CountAsync()).Should().Be(0);
    }

    private async Task<Order> PutOrderWithKeyAsync(Guid customerId, Guid key)
    {
        Dish dish = await PutDishInDbAsync();
        Order order = Order.Create(
            customerId, dish.BasePrice, [new DishItem(dish.Id, null, 1)], NewAddress(), DateTime.UtcNow, key, "HASH").Value;
        order.ClearDomainEvents();

        Context.Orders.Add(order);
        await Context.SaveChangesAsync();
        Context.ChangeTracker.Clear();

        return order;
    }

    private async Task ShouldHaveOrderCountAsync(Guid customerId, int count)
    {
        (await Context.Orders.AsNoTracking().CountAsync(o => o.CustomerId == customerId)).Should().Be(count);
    }
}
