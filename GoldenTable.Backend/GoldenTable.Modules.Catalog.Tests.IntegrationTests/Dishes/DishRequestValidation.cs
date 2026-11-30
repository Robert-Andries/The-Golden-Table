using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using GoldenTable.Modules.Catalog.Domain.Dishes;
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
    private readonly IntegrationTestWebAppFactory _factory;

    public DishRequestValidation(IntegrationTestWebAppFactory factory) : base(factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Should_CreateDish_When_RequestIsValid()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);

        // Act
        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", CreateDishBody(dish));

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        context.Dishes.Count().Should().Be(1);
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

    private HttpClient CreateClient(params string[] permissions)
    {
        HttpClient client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.RolesHeader, string.Join(',', permissions));
        return client;
    }

    private static Dictionary<string, object?> CreateDishBody(Dish dish)
    {
        return new Dictionary<string, object?>
        {
            ["name"] = dish.Name.Value,
            ["description"] = dish.Description.Value,
            ["basePriceAmount"] = dish.BasePrice.Amount,
            ["basePriceCurrency"] = dish.BasePrice.Currency.Code,
            ["dishSizes"] = dish.Sizes,
            ["nutritionalInformation"] = new
            {
                kcal = dish.NutritionalInformation.Energy.Kcal,
                gramsOfFat = dish.NutritionalInformation.GramsOfFat,
                gramsOfCarbohydrates = dish.NutritionalInformation.GramsOfCarbohydrates.Total,
                gramsOfSugar = dish.NutritionalInformation.GramsOfCarbohydrates.OfWhichSugar,
                gramsOfProtein = dish.NutritionalInformation.GramsOfProtein,
                gramsOfSalt = dish.NutritionalInformation.GramsOfSalt
            },
            ["dishCategory"] = dish.Category.Name,
            ["tagIds"] = dish.Tags.Select(t => t.Id).ToList()
        };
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
