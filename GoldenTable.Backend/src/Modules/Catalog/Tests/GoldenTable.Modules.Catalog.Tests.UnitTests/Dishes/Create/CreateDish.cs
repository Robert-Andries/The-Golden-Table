using FluentAssertions;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Common.Tests.UnitTests;
using GoldenTable.Modules.Catalog.Domain.Common.Image;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.Events;
using GoldenTable.Modules.Catalog.Domain.Dishes.Tag;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject.NutritionalValues;

namespace GoldenTable.Modules.Catalog.Tests.UnitTests.Dishes.Create;

public sealed class CreateDish : BaseTest
{
    private readonly Money _validBasePrice;
    private readonly DishCategory _validCategory;
    private readonly Description _validDescription;

    private readonly Name _validName;
    private readonly NutritionalValues _validNutritionalValues;
    private readonly List<DishSize> _validSizes;
    private readonly DateTime _validSometimeUtc;
    private readonly List<DishTag> _validTags;

    public CreateDish()
    {
        _validName = new Name(Faker.Name.FullName());
        _validDescription = new Description(Faker.Hacker.Phrase());
        _validBasePrice = Money.Create(Faker.Random.Decimal(0M, 100M), "RON").Value;
        _validSizes = [new DishSize("Small", 100, 200), new DishSize("Medium", 200, 300)];
        _validNutritionalValues = NutritionalValues.Create(200, 200, 200, 200, 200, 200).Value;
        _validCategory = DishCategory.Create(Faker.Name.LastName()).Value;
        _validTags = [DishTag.Create("Vegan").Value];
        _validSometimeUtc = DateTime.UtcNow;
    }

    [Fact]
    public void Should_CreateNewDish_Successfully()
    {
        // Act
        Dish dish = Dish.Create(
            new DishDetails(
                _validName,
                _validDescription,
                _validBasePrice,
                _validSizes,
                _validNutritionalValues,
                _validCategory,
                _validTags),
            _validSometimeUtc).Value;

        // Assert
        dish.Should().NotBeNull();
        dish.Name.Should().Be(_validName);
        dish.Description.Should().Be(_validDescription);
        dish.BasePrice.Should().Be(_validBasePrice);
        dish.Sizes.Should().BeEquivalentTo(_validSizes);
        dish.NutritionalInformation.Should().Be(_validNutritionalValues);
        dish.Category.Should().Be(_validCategory);
        dish.Tags.Should().BeEquivalentTo(_validTags);
        dish.CreatedOnUtc.Should().Be(_validSometimeUtc);
        dish.ModifiedOnUtc.Should().Be(_validSometimeUtc);
        AssertDomainEventWasPublished<DishCreatedDomainEvent>(dish).DishId.Should().Be(dish.Id);
    }

    [Fact]
    public void Should_CreateNewDish_WithItsImagesAndTheRequestThatCreatedIt()
    {
        // Arrange
        Image image = NewImage("https://images.test/pizza.png");
        var key = Guid.NewGuid();

        // Act
        Dish dish = Dish.Create(
            new DishDetails(
                _validName,
                _validDescription,
                _validBasePrice,
                _validSizes,
                _validNutritionalValues,
                _validCategory,
                _validTags),
            _validSometimeUtc,
            [image],
            key,
            "REQUEST-HASH").Value;

        // Assert
        dish.Images.Should().Equal(image);
        dish.IdempotencyKey.Should().Be(key);
        dish.RequestHash.Should().Be("REQUEST-HASH");
    }

    [Fact]
    public void Should_CreateNewDish_WithoutImagesOrKey_WhenNoneAreGiven()
    {
        // Act
        Dish dish = Dish.Create(
            new DishDetails(
                _validName,
                _validDescription,
                _validBasePrice,
                _validSizes,
                _validNutritionalValues,
                _validCategory,
                _validTags),
            _validSometimeUtc).Value;

        // Assert
        dish.Images.Should().BeEmpty();
        dish.IdempotencyKey.Should().BeNull();
        dish.RequestHash.Should().BeNull();
    }

    [Fact]
    public void Should_CreateNewDishWithTheSameImageTwice_Failure()
    {
        // Arrange
        Image first = NewImage("https://images.test/pizza.png");
        Image second = NewImage("https://images.test/pizza.png");

        // Act
        Result<Dish> dishResult = Dish.Create(
            new DishDetails(
                _validName,
                _validDescription,
                _validBasePrice,
                _validSizes,
                _validNutritionalValues,
                _validCategory,
                _validTags),
            _validSometimeUtc,
            [first, second]);

        // Assert
        dishResult.Error.Should().Be(DishErrors.ImagesAlreadyPresent);
    }

    private Image NewImage(string uri)
    {
        return Image.Create(
            _validSometimeUtc,
            new Uri(uri),
            new Name(Faker.Commerce.ProductName()),
            new Description(Faker.Lorem.Sentence())).Value;
    }

    [Fact]
    public void Should_CreateNewDishWithInvalidName_Failure()
    {
        // Arrange
        Name invalidName = new("");

        // Act
        Result<Dish> dishResult = Dish.Create(
            new DishDetails(
                invalidName,
                _validDescription,
                _validBasePrice,
                _validSizes,
                _validNutritionalValues,
                _validCategory,
                _validTags),
            _validSometimeUtc);

        dishResult.IsFailure.Should().BeTrue();
        dishResult.Error.Should().Be(DishErrors.InvalidName);
    }

    [Fact]
    public void Should_CreateNewDishWithInvalidDescription_Failure()
    {
        // Arrange
        Description invalidDescription = new("");

        // Act
        Result<Dish> dishResult = Dish.Create(
            new DishDetails(
                _validName,
                invalidDescription,
                _validBasePrice,
                _validSizes,
                _validNutritionalValues,
                _validCategory,
                _validTags),
            _validSometimeUtc);

        dishResult.IsFailure.Should().BeTrue();
        dishResult.Error.Should().Be(DishErrors.InvalidDescription);
    }

    public static TheoryData<string, decimal, decimal, string> InvalidSizes => new()
    {
        { "Large", 0, 100, DishErrors.SizeAlreadyPresent.Code },
        { "Small", 0, 0, DishErrors.InvalidSize.Code },
        { " ", 0, 100, DishErrors.InvalidSize.Code },
        { "Small", -30.01m, 100, DishErrors.NegativeSizePrice.Code }
    };

    [Theory]
    [MemberData(nameof(InvalidSizes))]
    public void Should_NotCreateDish_WhenASizeIsInvalid(string name, decimal priceAdded, decimal weight,
        string errorCode)
    {
        Money basePrice = Money.Create(30, "RON").Value;
        List<DishSize> sizes = [new("Large", 10, 400), new(name, priceAdded, weight)];

        Result<Dish> result = Dish.Create(
            new DishDetails(_validName, _validDescription, basePrice, sizes, _validNutritionalValues,
                _validCategory, _validTags),
            _validSometimeUtc);

        result.IsFailure.Should().BeTrue();
        result.Error.Code.Should().Be(errorCode);
    }

    [Fact]
    public void Should_CreateDish_WhenASizeAdjustmentBringsThePriceToExactlyZero()
    {
        Money basePrice = Money.Create(30, "RON").Value;
        List<DishSize> sizes = [new("Free sample", -30, 50)];

        Result<Dish> result = Dish.Create(
            new DishDetails(_validName, _validDescription, basePrice, sizes, _validNutritionalValues,
                _validCategory, _validTags),
            _validSometimeUtc);

        result.IsSuccess.Should().BeTrue();
        result.Value.Sizes.Should().Equal(sizes);
    }
}
