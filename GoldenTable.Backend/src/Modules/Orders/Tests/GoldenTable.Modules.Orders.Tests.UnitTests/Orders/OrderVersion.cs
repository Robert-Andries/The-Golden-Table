using Bogus;
using FluentAssertions;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

namespace GoldenTable.Modules.Orders.Tests.UnitTests.Orders;

public sealed class OrderVersion : OrderBaseTest
{
    [Fact]
    public void Should_StartAtZero_WhenOrderIsCreated()
    {
        // Act
        Order order = OrderFaker.Generate();

        // Assert
        order.Version.Should().Be(0);
    }

    [Fact]
    public void Should_IncreaseByOne_WithEveryChange()
    {
        // Arrange
        Order order = OrderFaker.Generate();
        var faker = new Faker();

        // Act
        order.UpdateStatus(OrderStatus.Confirmed, SometimeUtc);
        order.UpdateAddress(CreateAddress(faker), SometimeUtc);
        order.ModifyItems(CreateDishItems(faker, 2), Money.Create(20m, "RON").Value, SometimeUtc);
        order.RequestCancel(SometimeUtc);

        // Assert
        order.Version.Should().Be(4);
    }

    [Fact]
    public void Should_NotChange_WhenChangeFails()
    {
        // Arrange
        Order order = MoveToStatus(OrderFaker.Generate(), OrderStatus.Sent);
        int version = order.Version;

        // Act
        order.RequestCancel(SometimeUtc);
        order.UpdateStatus(OrderStatus.Confirmed, SometimeUtc);

        // Assert
        order.Version.Should().Be(version);
    }

    [Fact]
    public void Should_NotChange_WhenStatusIsTheSame()
    {
        // Arrange
        Order order = OrderFaker.Generate();

        // Act
        order.UpdateStatus(OrderStatus.Placed, SometimeUtc);

        // Assert
        order.Version.Should().Be(0);
    }
}
