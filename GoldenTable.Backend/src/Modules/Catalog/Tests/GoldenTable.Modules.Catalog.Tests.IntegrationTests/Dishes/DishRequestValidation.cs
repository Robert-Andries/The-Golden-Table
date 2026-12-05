using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Presentation.Authentication;
using GoldenTable.Modules.Catalog.Tests.IntegrationTests.Abstractions;
using Microsoft.AspNetCore.Http;

namespace GoldenTable.Modules.Catalog.Tests.IntegrationTests.Dishes;

/// <summary>
///     Calls the dish endpoints over HTTP to check that a request with missing data is answered with 400 and the
///     fields at fault, instead of reaching the endpoint and failing with 500
/// </summary>
public sealed class DishRequestValidation : DishesBaseTest
{
    public DishRequestValidation(IntegrationTestWebAppFactory factory) : base(factory)
    {
    }

    [Fact]
    public async Task Should_CreateDish_When_RequestIsValid()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);
        client.DefaultRequestHeaders.Add("Idempotency-Key", Guid.NewGuid().ToString());

        // Act
        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", CreateDishBody(dish));

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        context.Dishes.Count().Should().Be(1);
    }

    [Fact]
    public async Task Should_Return400_When_CreateDishContainsANullSize()
    {
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);
        client.DefaultRequestHeaders.Add("Idempotency-Key", Guid.NewGuid().ToString());
        Dictionary<string, object?> body = CreateDishBody(dish);
        body["dishSizes"] = new DishSize?[] { null };

        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", body);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        context.Dishes.Count().Should().Be(0);
    }

    [Theory]
    [InlineData("Large", 0, 100)]
    [InlineData("Small", 0, 0)]
    [InlineData("Small", -31, 100)]
    public async Task Should_Return400_When_CreateDishContainsAnInvalidSize(string name, int adjustment, int weight)
    {
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);
        client.DefaultRequestHeaders.Add("Idempotency-Key", Guid.NewGuid().ToString());
        Dictionary<string, object?> body = CreateDishBody(dish);
        body["basePriceAmount"] = 30;
        body["dishSizes"] = new DishSize[] { new("Large", 0, 400), new(name, adjustment, weight) };

        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", body);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        context.Dishes.Count().Should().Be(0);
    }

    [Fact]
    public async Task Should_Return400_When_CreateDishHasNegativeGramsOfFat()
    {
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);
        client.DefaultRequestHeaders.Add("Idempotency-Key", Guid.NewGuid().ToString());
        Dictionary<string, object?> body = CreateDishBody(dish);
        body["nutritionalInformation"] = new
        {
            kcal = 200, gramsOfFat = -1, gramsOfCarbohydrates = 50, gramsOfSugar = 10, gramsOfProtein = 20,
            gramsOfSalt = 1
        };

        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", body);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        context.Dishes.Count().Should().Be(0);
    }

    [Fact]
    public async Task Should_Return400_AndKeepTheDish_When_UpdateNutritionalInfoHasNegativeCarbohydrates()
    {
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutDishInDb(dish);
        using HttpClient client = CreateClient(Permissions.UpdateNutritionalInformation);

        HttpResponseMessage response = await client.PatchAsJsonAsync(
            "dishes/update-nutritional-information/",
            new
            {
                dishId = dish.Id,
                nutritionalInfo = new
                {
                    kcal = 200, gramsOfFat = 5, gramsOfCarbohydrates = -5, gramsOfSugar = -10,
                    gramsOfProtein = 20, gramsOfSalt = 1
                }
            });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        Dish saved = await GetDishFromDb(dish.Id);
        saved.NutritionalInformation.Should().BeEquivalentTo(dish.NutritionalInformation);
    }

    [Fact]
    public async Task Should_Return400_When_CreateDishNutritionalInformationIsNull()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);
        Dictionary<string, object?> body = CreateDishBody(dish);
        body["nutritionalInformation"] = null;

        // Act
        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", body);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ReadErrorFieldsAsync(response)).Should().BeEquivalentTo("NutritionalInformation");
        context.Dishes.Count().Should().Be(0);
    }

    [Fact]
    public async Task Should_Return400_ListingEveryMissingField_When_CreateDishBodyIsEmpty()
    {
        // Arrange
        await ClearDatabaseAsync();
        using HttpClient client = CreateClient(Permissions.CreateDish);

        // Act
        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", new { });

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ReadErrorFieldsAsync(response)).Should().BeEquivalentTo(
            "Name", "Description", "BasePriceCurrency", "DishSizes", "NutritionalInformation", "DishCategory",
            "TagIds");
        context.Dishes.Count().Should().Be(0);
    }

    [Fact]
    public async Task Should_Return400_When_UpdateNutritionalInfoIsNull()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutDishInDb(dish);
        using HttpClient client = CreateClient(Permissions.UpdateNutritionalInformation);

        // Act
        HttpResponseMessage response = await client.PatchAsJsonAsync(
            "dishes/update-nutritional-information/",
            new { dishId = dish.Id, nutritionalInfo = (object?)null });

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ReadErrorFieldsAsync(response)).Should().BeEquivalentTo("NutritionalInfo");
    }

    [Fact]
    public async Task Should_Return400_When_CreateTagValueIsNull()
    {
        // Arrange
        await ClearDatabaseAsync();
        using HttpClient client = CreateClient(Permissions.CreateTag);

        // Act
        HttpResponseMessage response =
            await client.PostAsJsonAsync("dishes/tags/create", new { value = (string?)null });

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ReadErrorFieldsAsync(response)).Should().BeEquivalentTo("Value");
    }

    /// <returns>The names of the fields the validation problem lists, in PascalCase</returns>
    private static async Task<IEnumerable<string>> ReadErrorFieldsAsync(HttpResponseMessage response)
    {
        HttpValidationProblemDetails? problem =
            await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>();

        problem.Should().NotBeNull();
        return problem.Errors.Keys.Select(key => char.ToUpperInvariant(key[0]) + key[1..]);
    }
}
