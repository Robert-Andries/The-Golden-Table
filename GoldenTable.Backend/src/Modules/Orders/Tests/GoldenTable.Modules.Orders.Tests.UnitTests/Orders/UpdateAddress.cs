using FluentAssertions;
using Force.DeepCloner;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Domain.Orders.Events;
using GoldenTable.Modules.Orders.Domain.Orders.ValueObjects;

namespace GoldenTable.Modules.Orders.Tests.UnitTests.Orders;

public sealed class UpdateAddress : OrderBaseTest
{
    [Fact]
    public void Should_UpdateAddress_Successfully()
    {
        // Arrange
        Order original = OrderFaker.Generate();
        Order sut = original.DeepClone();
        Address newAddress = new("Unique county", "Unique city", "Unique street", "1A", "000000");

        // Act
        Result result = sut.UpdateAddress(newAddress, SometimeUtc);

        // Assert
        result.IsSuccess.Should().BeTrue();
        sut.Should().BeEquivalentTo(original, options =>
        {
            return options.Excluding(o => o.Address)
                .Excluding(o => o.ModifiedOnUtc)
                .Excluding(o => o.Version)
                .Excluding(o => o.DomainEvents);
        });
        sut.Version.Should().Be(original.Version + 1);
        sut.Address.Should().Be(newAddress);
        sut.ModifiedOnUtc.Should().Be(SometimeUtc);
        sut.ModifiedOnUtc.Should().NotBe(sut.CreatedOnUtc);
        OrderAddressChangedDomainEvent domainEvent = AssertDomainEventWasPublished<OrderAddressChangedDomainEvent>(sut);
        domainEvent.OrderId.Should().Be(sut.Id);
        domainEvent.NewAddress.Should().Be(newAddress);
    }

    [Theory]
    [InlineData("", "City", "Street", "1", "000000")]
    [InlineData("County", "", "Street", "1", "000000")]
    [InlineData("County", "City", "", "1", "000000")]
    [InlineData("County", "City", "Street", "", "000000")]
    [InlineData("County", "City", "Street", "1", "")]
    [InlineData(" ", " ", " ", " ", " ")]
    public void Should_NotUpdateAddress_InvalidAddress(
        string county, string city, string street, string streetNumber, string zipCode)
    {
        // Arrange
        Order original = OrderFaker.Generate();
        Order sut = original.DeepClone();
        Address invalidAddress = new(county, city, street, streetNumber, zipCode);

        // Act
        Result result = sut.UpdateAddress(invalidAddress, SometimeUtc);

        // Assert
        result.IsFailure.Should().BeTrue();
        result.Error.Should().Be(OrderErrors.InvalidAddress);
        sut.Should().BeEquivalentTo(original);
        sut.DomainEvents.Should().BeEmpty();
    }

    [Fact]
    public void Should_NotUpdateAddress_SameAddress()
    {
        // Arrange
        Order original = OrderFaker.Generate();
        Order sut = original.DeepClone();
        Address sameAddress = sut.Address with { };

        // Act
        Result result = sut.UpdateAddress(sameAddress, SometimeUtc);

        // Assert
        result.IsFailure.Should().BeTrue();
        result.Error.Should().Be(OrderErrors.SameAddress);
        sut.Should().BeEquivalentTo(original);
        sut.DomainEvents.Should().BeEmpty();
    }

    [Theory]
    [InlineData(OrderStatus.Preparing)]
    [InlineData(OrderStatus.Sent)]
    [InlineData(OrderStatus.Cancelled)]
    [InlineData(OrderStatus.Rejected)]
    public void Should_NotUpdateAddress_OrderIsLocked(OrderStatus status)
    {
        // Arrange
        Order original = MoveToStatus(OrderFaker.Generate(), status);
        Order sut = original.DeepClone();

        // Act
        Result result = sut.UpdateAddress(CreateAddress(Faker), SometimeUtc);

        // Assert
        result.IsFailure.Should().BeTrue();
        result.Error.Should().Be(OrderErrors.CannotUpdateAddress);
        sut.Should().BeEquivalentTo(original);
        sut.DomainEvents.Should().BeEmpty();
    }
}
