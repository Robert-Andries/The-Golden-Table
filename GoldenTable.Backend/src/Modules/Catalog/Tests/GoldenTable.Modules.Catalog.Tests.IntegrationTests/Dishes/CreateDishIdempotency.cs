using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Catalog.Application.Dishes.CreateDish;
using GoldenTable.Modules.Catalog.Domain.Common.Image;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.Tag;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Infrastructure.Database;
using GoldenTable.Modules.Catalog.Presentation.Authentication;
using GoldenTable.Modules.Catalog.Tests.IntegrationTests.Abstractions;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GoldenTable.Modules.Catalog.Tests.IntegrationTests.Dishes;

/// <summary>
///     The add dish form sends the same idempotency key on every submit, so a submit repeated after a lost response
///     finds the dish the first one created instead of creating a second one
/// </summary>
public sealed class CreateDishIdempotency : DishesBaseTest
{
    public CreateDishIdempotency(IntegrationTestWebAppFactory factory) : base(factory)
    {
    }

    [Fact]
    public async Task Should_CreateTheDishWithItsImages()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        Image image = ImageBuilder.Build();
        await PutImageInDb(image);

        // Act
        Result<Guid> result = await Sender.Send(ToCreateDishCommand(dish) with { ImageIds = [image.Id] });

        // Assert
        result.IsSuccess.Should().BeTrue();
        (await ReadDishAsync(result.Value)).Images.Select(i => i.Id).Should().Equal(image.Id);
    }

    [Fact]
    public async Task Should_NotCreateTheDish_WhenAnImageDoesNotExist()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);

        // Act
        Result<Guid> result = await Sender.Send(ToCreateDishCommand(dish) with { ImageIds = [Guid.NewGuid()] });

        // Assert
        result.Error.Should().Be(ImageErrors.NotFound);
        (await context.Dishes.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Should_StoreTheKeyAndRequestHash_WithTheDish()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        var key = Guid.NewGuid();

        // Act
        Result<Guid> result = await Sender.Send(ToCreateDishCommand(dish, key));

        // Assert
        Dish created = await ReadDishAsync(result.Value);
        created.IdempotencyKey.Should().Be(key);
        created.RequestHash.Should().MatchRegex("^[0-9A-F]{64}$");
    }

    [Fact]
    public async Task Should_ReturnTheCreatedDish_WhenTheSameRequestIsRepeated()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        CreateDishCommand command = ToCreateDishCommand(dish);
        Result<Guid> first = await Sender.Send(command);

        // Act
        Result<Guid> repeat = await Sender.Send(command);

        // Assert
        repeat.IsSuccess.Should().BeTrue();
        repeat.Value.Should().Be(first.Value);
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Should_ReturnTheCreatedDish_WhenTheRepeatListsSizesAndTagsInAnotherOrder()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        CreateDishCommand command = ToCreateDishCommand(dish);
        Result<Guid> first = await Sender.Send(command);

        // Act
        Result<Guid> repeat = await Sender.Send(command with
        {
            Sizes = Enumerable.Reverse(command.Sizes).ToList(),
            TagIds = Enumerable.Reverse(command.TagIds).ToList()
        });

        // Assert
        command.Sizes.Should().HaveCountGreaterThan(1);
        repeat.Value.Should().Be(first.Value);
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Should_ReportTheCreatedDish_WhenTheKeyIsReusedWithOtherValues()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        CreateDishCommand command = ToCreateDishCommand(dish);
        Result<Guid> first = await Sender.Send(command);

        // Act
        // The first response was lost and the admin fixed the price before submitting again
        Result<Guid> changed = await Sender.Send(command with { BasePriceAmount = command.BasePriceAmount + 1 });

        // Assert
        changed.Error.Should().BeOfType<DishAlreadyCreatedError>()
            .Which.Dish.Id.Should().Be(first.Value);
        (await context.Dishes.CountAsync()).Should().Be(1);
        (await ReadDishAsync(first.Value)).BasePrice.Amount.Should().Be(command.BasePriceAmount);
    }

    [Fact]
    public async Task Should_CreateTheDish_WhenTheKeyIsReusedAfterARejectedTry()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        CreateDishCommand command = ToCreateDishCommand(dish);
        // A rejected try stores nothing, so the admin can fix the form and submit it with the same key
        Result<Guid> rejected = await Sender.Send(command with { TagIds = [.. command.TagIds, Guid.NewGuid()] });

        // Act
        Result<Guid> fixedTry = await Sender.Send(command);

        // Assert
        rejected.Error.Should().Be(DishTagErrors.SomeTagsNotFound);
        fixedTry.IsSuccess.Should().BeTrue();
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Should_ReturnError_WhenTheKeyIsMissing()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);

        // Act
        Result<Guid> result = await Sender.Send(ToCreateDishCommand(dish, Guid.Empty));

        // Assert
        result.Error.Should().Be(DishErrors.InvalidIdempotencyKey);
        (await context.Dishes.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Should_CreateOneDish_WhenTheSameRequestArrivesSeveralTimesAtOnce()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        CreateDishCommand command = ToCreateDishCommand(dish);

        // Act
        Result<Guid>[] results = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => SendInOwnScopeAsync(command)));

        // Assert
        results.Should().OnlyContain(r => r.IsSuccess);
        results.Select(r => r.Value).Distinct().Should().ContainSingle();
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Should_CreateOneDish_WhenTwoAdminsCreateTheSameNameAtOnce()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);

        // Act
        // Different keys: only the unique name stops the second dish
        Result<Guid>[] results = await Task.WhenAll(
            Enumerable.Range(0, 8).Select(_ => SendInOwnScopeAsync(ToCreateDishCommand(dish))));

        // Assert
        results.Count(r => r.IsSuccess).Should().Be(1);
        results.Where(r => r.IsFailure).Should().OnlyContain(r => r.Error == DishErrors.DishAlreadyExists);
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Should_RejectASecondDishWithTheSameName_AtTheDatabase()
    {
        // Arrange
        // What a request that loses the race runs into: the other one saved between its name check and its save
        await ClearDatabaseAsync();
        var name = new Name(Faker.Commerce.ProductName());
        await PutDishInDb(DishBuilder.WithName(name).Build());

        await using AsyncServiceScope scope = Factory.Services.CreateAsyncScope();
        CatalogDbContext otherContext = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        otherContext.Dishes.Add(DishBuilder.WithName(name).Build());

        // Act
        Func<Task> save = () => otherContext.SaveChangesAsync();

        // Assert
        (await save.Should().ThrowAsync<UniqueConstraintException>())
            .Which.ConstraintName.Should().Be("IX_Dishes_Name_Value");
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Should_Answer201WithTheId_AndTheSameAnswerToARepeat_OverHttp()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);
        client.DefaultRequestHeaders.Add("Idempotency-Key", Guid.NewGuid().ToString());

        // Act
        HttpResponseMessage first = await client.PostAsJsonAsync("dishes/create", CreateDishBody(dish));
        HttpResponseMessage repeat = await client.PostAsJsonAsync("dishes/create", CreateDishBody(dish));

        // Assert
        first.StatusCode.Should().Be(HttpStatusCode.Created);
        repeat.StatusCode.Should().Be(HttpStatusCode.Created);
        string firstId = await ReadStringAsync(first, "id");
        (await ReadStringAsync(repeat, "id")).Should().Be(firstId);
        repeat.Headers.Location.Should().Be(first.Headers.Location);
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Should_Answer400_WhenTheKeyHeaderIsMissing_OverHttp()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);

        // Act
        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", CreateDishBody(dish));

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ReadStringAsync(response, "title")).Should().Be(DishErrors.InvalidIdempotencyKey.Code);
        (await context.Dishes.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Should_Answer422WithTheDish_WhenTheKeyIsReusedWithOtherValues_OverHttp()
    {
        // Arrange
        await ClearDatabaseAsync();
        Dish dish = DishBuilder.Build();
        await PutTagsInDb(dish.Tags);
        using HttpClient client = CreateClient(Permissions.CreateDish);
        client.DefaultRequestHeaders.Add("Idempotency-Key", Guid.NewGuid().ToString());
        HttpResponseMessage first = await client.PostAsJsonAsync("dishes/create", CreateDishBody(dish));
        Dictionary<string, object?> changed = CreateDishBody(dish);
        changed["basePriceAmount"] = dish.BasePrice.Amount + 1;

        // Act
        HttpResponseMessage response = await client.PostAsJsonAsync("dishes/create", changed);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        problem.RootElement.GetProperty("title").GetString().Should().Be("DishErrors.AlreadyCreated");
        problem.RootElement.GetProperty("dish").GetProperty("id").GetString()
            .Should().Be(await ReadStringAsync(first, "id"));
        (await context.Dishes.CountAsync()).Should().Be(1);
    }

    private async Task<Result<Guid>> SendInOwnScopeAsync(CreateDishCommand command)
    {
        await using AsyncServiceScope scope = Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<ISender>().Send(command);
    }

    private static Task<Dish> ReadDishAsync(Guid dishId)
    {
        return context.Dishes
            .AsNoTracking()
            .Include(d => d.Images)
            .FirstAsync(d => d.Id == dishId);
    }

    private static async Task<string> ReadStringAsync(HttpResponseMessage response, string property)
    {
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return body.RootElement.GetProperty(property).GetString()!;
    }
}
