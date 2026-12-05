using FluentAssertions;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Orders.Domain.Dishes;
using GoldenTable.Modules.Orders.Domain.Dishes.ValueObjects;

namespace GoldenTable.Modules.Orders.Tests.UnitTests.Dishes;

/// <summary>
///     The Catalog changes can arrive late or out of order (e.g. a retried message), so the copy
///     only applies a change that is not older than the last one it applied to the same field
/// </summary>
public sealed class SyncCatalogChanges : DishBaseTest
{
    private DateTime Earlier => SometimeUtc.AddMinutes(-1);
    private DateTime Later => SometimeUtc.AddMinutes(1);

    [Fact]
    public void Should_ApplyPrice_AndRecordWhenTheCatalogChangedIt()
    {
        // Arrange
        Dish sut = DishFaker.Generate();
        Money price = Money.Create(sut.BasePrice.Amount + 1, sut.BasePrice.Currency.Code).Value;

        // Act
        Result result = sut.SyncBasePrice(price, Earlier, SometimeUtc);

        // Assert
        result.IsSuccess.Should().BeTrue();
        sut.BasePrice.Should().Be(price);
        sut.PriceChangedOnUtc.Should().Be(Earlier);
    }

    [Fact]
    public void Should_KeepNewerPrice_WhenAnOlderChangeArrivesLater()
    {
        // Arrange
        Dish sut = DishFaker.Generate();
        Money newer = Money.Create(30m, "USD").Value;
        Money older = Money.Create(20m, "USD").Value;
        sut.SyncBasePrice(newer, Later, SometimeUtc);
        sut.ClearDomainEvents();

        // Act
        Result result = sut.SyncBasePrice(older, Earlier, SometimeUtc);

        // Assert
        result.Error.Should().Be(DishErrors.StaleChange);
        sut.BasePrice.Should().Be(newer);
        sut.PriceChangedOnUtc.Should().Be(Later);
        sut.DomainEvents.Should().BeEmpty();
    }

    [Fact]
    public void Should_RecordTheChange_WhenThePriceIsAlreadyUpToDate()
    {
        // Arrange
        Dish sut = DishFaker.Generate();
        Money original = sut.BasePrice;

        // Act
        // The newer change sets the price it already had, then an older change with another price arrives
        Result sameResult = sut.SyncBasePrice(original, Later, SometimeUtc);
        Result staleResult = sut.SyncBasePrice(Money.Create(original.Amount + 5, original.Currency.Code).Value,
            Earlier, SometimeUtc);

        // Assert
        sameResult.IsSuccess.Should().BeTrue();
        staleResult.Error.Should().Be(DishErrors.StaleChange);
        sut.BasePrice.Should().Be(original);
    }

    [Fact]
    public void Should_ApplyAChange_WithTheSameTimestamp()
    {
        // Arrange
        Dish sut = DishFaker.Generate();
        Money price = Money.Create(42m, "USD").Value;
        sut.SyncBasePrice(price, SometimeUtc, SometimeUtc);

        // Act
        // A retry of the change that was already applied
        Result result = sut.SyncBasePrice(price, SometimeUtc, SometimeUtc);

        // Assert
        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Should_KeepNewerName_WhenAnOlderChangeArrivesLater()
    {
        // Arrange
        Dish sut = DishFaker.Generate();
        sut.SyncName(new Name("Diavola"), Later, SometimeUtc);

        // Act
        Result result = sut.SyncName(new Name("Margherita"), Earlier, SometimeUtc);

        // Assert
        result.Error.Should().Be(DishErrors.StaleChange);
        sut.Name.Value.Should().Be("Diavola");
    }

    [Fact]
    public void Should_KeepNewerSizes_WhenAnOlderChangeArrivesLater()
    {
        // Arrange
        Dish sut = DishFaker.Generate();
        List<DishSize> newer = [new("Large", 5, 500)];
        sut.SyncSizes(newer, Later, SometimeUtc);

        // Act
        Result result = sut.SyncSizes([new DishSize("Small", 0, 300)], Earlier, SometimeUtc);

        // Assert
        result.Error.Should().Be(DishErrors.StaleChange);
        sut.Sizes.Should().BeEquivalentTo(newer);
    }

    [Fact]
    public void Should_TrackEachFieldSeparately()
    {
        // Arrange
        Dish sut = DishFaker.Generate();
        sut.SyncName(new Name("Diavola"), Later, SometimeUtc);
        Money price = Money.Create(42m, "USD").Value;

        // Act
        // A newer rename must not make an older, not yet applied price change look stale
        Result result = sut.SyncBasePrice(price, Earlier, SometimeUtc);

        // Assert
        result.IsSuccess.Should().BeTrue();
        sut.BasePrice.Should().Be(price);
    }

    [Fact]
    public void Should_NotRecordTheChange_WhenItIsInvalid()
    {
        // Arrange
        Dish sut = DishFaker.Generate();

        // Act
        Result result = sut.SyncName(new Name(""), Later, SometimeUtc);

        // Assert
        result.Error.Should().Be(DishErrors.InvalidName);
        sut.NameChangedOnUtc.Should().BeNull();
    }
}
