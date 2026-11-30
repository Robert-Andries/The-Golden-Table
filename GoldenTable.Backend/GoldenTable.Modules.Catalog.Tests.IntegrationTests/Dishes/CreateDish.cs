using FluentAssertions;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Tests.IntegrationTests.Abstractions;

namespace GoldenTable.Modules.Catalog.Tests.IntegrationTests.Dishes;

public sealed class CreateDish : DishesBaseTest
{
    public CreateDish(IntegrationTestWebAppFactory factory) : base(factory)
    {
    }

    [Fact]
    public async Task Should_CreateDish_Successfully()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);

        // Act
        Result<Guid> result = await Sender.Send(ToCreateDishCommand(dish));

        // Assert
        result.IsSuccess.Should().BeTrue();
        result.Value.Should().NotBe(Guid.Empty);
        context.Dishes.First(x => result.Value == x.Id).Should().BeEquivalentTo(dish, opts =>
            opts.Excluding(d => d.Id)
                .Excluding(d => d.CreatedOnUtc)
                .Excluding(d => d.IdempotencyKey)
                .Excluding(d => d.RequestHash));
    }

    [Fact]
    public async Task Should_NotCreateDish_DishAlreadyExists()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutDishInDb(dish);

        // Act
        Result<Guid> result = await Sender.Send(ToCreateDishCommand(dish));

        // Assert
        result.Error.Should().Be(DishErrors.DishAlreadyExists);
        context.Dishes.Count().Should().Be(1);
    }

    [Fact]
    public async Task Should_NotCreateDish_DishDomainError()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);

        // Act
        Result<Guid> result = await Sender.Send(ToCreateDishCommand(dish) with { Name = "" });

        // Assert
        result.Error.Should().Be(DishErrors.InvalidName);
        context.Dishes.Count().Should().Be(0);
    }
}
