using FluentAssertions;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Catalog.Application.Images.EditImage;
using GoldenTable.Modules.Catalog.Application.Images.GetImageById;
using GoldenTable.Modules.Catalog.Domain.Common.Image;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Tests.IntegrationTests.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace GoldenTable.Modules.Catalog.Tests.IntegrationTests.Dishes;

public sealed class EditDish : DishesBaseTest
{
    public EditDish(IntegrationTestWebAppFactory factory) : base(factory)
    {
    }

    [Fact]
    public async Task Should_RefreshCachedImage_WhenAssignedAndReleased()
    {
        await ClearDatabaseAsync();
        Image image = ImageBuilder.Build();
        await PutImageInDb(image);
        Dish dish = DishBuilder.Build();
        await PutDishInDb(dish);
        var query = new GetImageByIdQuery(image.Id);
        (await Sender.Send(query)).Value.DishId.Should().BeNull();

        (await Sender.Send(CreateEditDishCommand(dish) with { ImageIds = [image.Id] })).IsSuccess.Should().BeTrue();
        context.ChangeTracker.Clear();
        (await Sender.Send(query)).Value.DishId.Should().Be(dish.Id);

        (await Sender.Send(CreateEditDishCommand(dish) with { ImageIds = [] })).IsSuccess.Should().BeTrue();
        context.ChangeTracker.Clear();
        (await Sender.Send(query)).Value.DishId.Should().BeNull();
    }

    [Fact]
    public async Task Should_KeepRecentlyEditedImage_WhenAddingAnother()
    {
        await ClearDatabaseAsync();
        Image first = ImageBuilder.WithName(new Name("First")).Build();
        Image second = ImageBuilder.WithName(new Name("Second")).Build();
        Dish dish = DishBuilder.Build();
        dish.UpdateImages([first], DateTime.UtcNow).IsSuccess.Should().BeTrue();
        await PutDishInDb(dish);
        await PutImageInDb(second);
        Result edited = await Sender.Send(new EditImageCommand(
            first.Id, "Updated", "Changed", new Uri("https://example.com/new.png")));
        edited.IsSuccess.Should().BeTrue();
        context.ChangeTracker.Clear();

        Result result = await Sender.Send(CreateEditDishCommand(dish) with { ImageIds = [first.Id, second.Id] });

        result.IsSuccess.Should().BeTrue();
        (await GetDishFromDb(dish.Id)).Images.Select(i => i.Id).Should().BeEquivalentTo([first.Id, second.Id]);
    }

    [Fact]
    public async Task Should_RejectImageOwnedByAnotherDish_OnCreateAndEdit()
    {
        await ClearDatabaseAsync();
        Image image = ImageBuilder.Build();
        Dish owner = DishBuilder.WithName(new Name("Owner")).Build();
        owner.UpdateImages([image], DateTime.UtcNow).IsSuccess.Should().BeTrue();
        await PutDishInDb(owner);
        Dish other = DishBuilder.WithName(new Name("Other")).Build();
        await PutDishInDb(other);
        Dish candidate = DishBuilder.WithName(new Name("Candidate")).Build();
        await PutTagsInDb(candidate.Tags);
        context.ChangeTracker.Clear();

        Result<Guid> create = await Sender.Send(ToCreateDishCommand(candidate) with { ImageIds = [image.Id] });
        Result edit = await Sender.Send(CreateEditDishCommand(other) with { ImageIds = [image.Id] });

        create.Error.Should().Be(ImageErrors.AlreadyAssigned);
        edit.Error.Should().Be(ImageErrors.AlreadyAssigned);
        (await GetImageFromDb(image.Id)).DishId.Should().Be(owner.Id);
    }

    [Fact]
    public async Task Should_EditDish_WhenOnlyNameChanges()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.WithSizes([new DishSize("Small", 0, 200), new DishSize("Large", 5, 400)]).Build();
        await PutDishInDb(dish);
        string newName = Faker.Name.FullName() + Guid.NewGuid().ToString("N");

        // Act
        Result result = await Sender.Send(CreateEditDishCommand(dish, newName));

        // Assert
        result.IsSuccess.Should().BeTrue();
        Dish dbDish = await context.Dishes.AsNoTracking().FirstAsync(d => d.Id == dish.Id);
        dbDish.Name.Value.Should().Be(newName);
    }

    [Fact]
    public async Task Should_EditDish_WhenSizesAndTagsChange()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.WithSizes([new DishSize("Small", 0, 200), new DishSize("Large", 5, 400)]).Build();
        await PutDishInDb(dish);
        List<DishSize> sizes = [new("Medium", 2, 300)];
        var tagIds = dish.Tags.Skip(1).Select(t => t.Id).ToList();

        // Act
        Result result = await Sender.Send(CreateEditDishCommand(dish, sizes: sizes, tagIds: tagIds));

        // Assert
        result.IsSuccess.Should().BeTrue();
        Dish dbDish = await context.Dishes
            .AsNoTracking()
            .Include(d => d.Tags)
            .FirstAsync(d => d.Id == dish.Id);
        dbDish.Sizes.Should().BeEquivalentTo(sizes);
        dbDish.Tags.Select(t => t.Id).Should().BeEquivalentTo(tagIds);
    }

    [Fact]
    public async Task Should_EditDish_WhenLowerBasePriceAndNewAdjustmentGiveAZeroPrice()
    {
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.WithBasePrice(Money.Create(30, Currency.Ron).Value)
            .WithSizes([new("Small", -25, 200)]).Build();
        await PutDishInDb(dish);
        List<DishSize> sizes = [new("Small", -10, 200)];

        Result result = await Sender.Send(CreateEditDishCommand(dish, basePriceAmount: 10, sizes: sizes));

        result.IsSuccess.Should().BeTrue();
        Dish saved = await context.Dishes.AsNoTracking().FirstAsync(d => d.Id == dish.Id);
        saved.BasePrice.Amount.Should().Be(10);
        saved.Sizes.Should().Equal(sizes);
    }

    [Fact]
    public async Task Should_NotEditDish_DishDoesNotExist()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();

        // Act
        Result result = await Sender.Send(CreateEditDishCommand(dish));

        // Assert
        result.Error.Should().Be(DishErrors.NotFound);
    }

    [Fact]
    public async Task Should_NotEditDish_NameBelongsToAnotherDish()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        Dish otherDish = DishBuilder.Build();
        await PutDishInDb(dish);
        await PutDishInDb(otherDish);

        // Act
        Result result = await Sender.Send(CreateEditDishCommand(dish, otherDish.Name.Value));

        // Assert
        result.Error.Should().Be(DishErrors.DishAlreadyExists);
    }
}
