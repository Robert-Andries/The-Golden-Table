using FluentAssertions;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Common.Infrastructure.Inbox;
using GoldenTable.Modules.Catalog.IntegrationEvents;
using GoldenTable.Modules.Orders.Domain.Dishes;
using GoldenTable.Modules.Orders.Tests.IntegrationTests.Abstractions;
using Microsoft.EntityFrameworkCore;
using Newtonsoft.Json;

namespace GoldenTable.Modules.Orders.Tests.IntegrationTests.Dishes;

/// <summary>
///     Delivery is at-least-once: a failed message is retried, a retried message must not apply its change twice,
///     and a change that arrives late must not overwrite a newer one
/// </summary>
public sealed class InboxRetries(IntegrationTestWebAppFactory factory) : DishSyncBaseTest(factory)
{
    private const int MaxAttempts = IntegrationTestWebAppFactory.MaxAttempts;

    // Same settings as the consumer that writes the inbox messages
    private static readonly JsonSerializerSettings SerializerSettings = new()
    {
        TypeNameHandling = TypeNameHandling.All
    };

    private static readonly string DishCreatedHandlerName = Application.AssemblyReference.Assembly
        .GetTypes()
        .Single(t => t.Name == "DishCreatedIntegrationEventHandler")
        .FullName!;

    [Fact]
    public async Task Should_CreateDishCopy_WhenTheHandlerFailsOnce_AndSucceedsOnTheRetry()
    {
        // Arrange
        var dishId = Guid.NewGuid();
        Faults.Fail(FaultPoint.AddDish, dishId, times: 1);

        // Act
        InboxMessage message = await PublishAndWaitAsync(DishCreated(dishId));

        // Assert
        message.ProcessedOnUtc.Should().NotBeNull();
        message.FailedOnUtc.Should().BeNull();
        message.Attempts.Should().Be(2);
        message.Error.Should().BeNull();
        (await FindDishInDbAsync(dishId)).Should().NotBeNull();
        (await ConsumersOfAsync(message.Id)).Should().Equal(DishCreatedHandlerName);
    }

    [Fact]
    public async Task Should_MarkTheMessageAsFailed_WithTheError_AfterTheLastAllowedAttempt()
    {
        // Arrange
        var dishId = Guid.NewGuid();
        Faults.Fail(FaultPoint.AddDish, dishId);

        // Act
        InboxMessage message = await PublishAndWaitAsync(DishCreated(dishId));

        // Assert
        message.FailedOnUtc.Should().NotBeNull();
        message.ProcessedOnUtc.Should().BeNull();
        message.Attempts.Should().Be(MaxAttempts);
        message.Error.Should().Contain("Injected failure");
        (await FindDishInDbAsync(dishId)).Should().BeNull();
        (await ConsumersOfAsync(message.Id)).Should().BeEmpty();
    }

    [Fact]
    public async Task Should_RollBackTheHandlerChanges_WhenItFailsAfterSaving()
    {
        // Arrange
        Dish dish = await PutDishCopyAsync(10m);
        // The price handler saves the dish and only then updates the cache, which fails
        Faults.Fail(FaultPoint.CacheDish, dish.Id);

        // Act
        InboxMessage message = await PublishAndWaitAsync(
            new DishUpdatedPriceIntegrationEvent(Guid.NewGuid(), DateTime.UtcNow, dish.Id, 25m, "EUR"));

        // Assert
        // The save and the consumer record share a transaction, so neither survived the failure
        message.FailedOnUtc.Should().NotBeNull();
        (await FindDishInDbAsync(dish.Id))!.BasePrice.Amount.Should().Be(10m);
        (await ConsumersOfAsync(message.Id)).Should().BeEmpty();
    }

    [Fact]
    public async Task Should_NotDuplicateTheCopy_WhenItWasSavedButTheMessageWasNotMarkedAsConsumed()
    {
        // Arrange
        // The handler's effect is in the database, but the inbox has no record of it consuming the message
        Dish existing = await PutDishInDbAsync(10m);

        // Act
        InboxMessage message = await PublishAndWaitAsync(DishCreated(existing.Id, "Another name", 99m));

        // Assert
        message.Error.Should().BeNull();
        message.ProcessedOnUtc.Should().NotBeNull();
        List<Dish> copies = await Context.Dishes.AsNoTracking().Where(d => d.Id == existing.Id).ToListAsync();
        copies.Should().ContainSingle().Which.Name.Should().Be(existing.Name);
        copies[0].BasePrice.Amount.Should().Be(10m);
    }

    [Fact]
    public async Task Should_NotChangeThePriceTwice_WhenItWasSavedButTheMessageWasNotMarkedAsConsumed()
    {
        // Arrange
        // The price change was saved, then the process stopped before the inbox recorded it
        Dish dish = await PutDishInDbAsync(12m);

        // Act
        InboxMessage message = await PublishAndWaitAsync(
            new DishUpdatedPriceIntegrationEvent(Guid.NewGuid(), DateTime.UtcNow, dish.Id, 12m, "EUR"));

        // Assert
        message.Error.Should().BeNull();
        message.Attempts.Should().Be(1);
        (await FindDishInDbAsync(dish.Id))!.BasePrice.Should().Be(Money.Create(12m, "EUR").Value);
    }

    [Fact]
    public async Task Should_SkipTheHandler_WhenItAlreadyConsumedTheMessage()
    {
        // Arrange
        var dishId = Guid.NewGuid();
        DishCreatedIntegrationEvent integrationEvent = DishCreated(dishId);

        // Act
        // Saved together, so the inbox job never sees the message without its consumer
        Context.Set<InboxMessage>().Add(new InboxMessage
        {
            Id = integrationEvent.Id,
            Type = nameof(DishCreatedIntegrationEvent),
            Content = JsonConvert.SerializeObject(integrationEvent, SerializerSettings),
            OccurredOnUtc = integrationEvent.OccurredOnUtc
        });
        Context.Set<InboxMessageConsumer>().Add(new InboxMessageConsumer(integrationEvent.Id, DishCreatedHandlerName));
        await Context.SaveChangesAsync();
        Context.ChangeTracker.Clear();

        InboxMessage message = await WaitForProcessedInboxMessageAsync(integrationEvent.Id);

        // Assert
        message.Error.Should().BeNull();
        message.ProcessedOnUtc.Should().NotBeNull();
        (await FindDishInDbAsync(dishId)).Should().BeNull();
    }

    [Fact]
    public async Task Should_KeepTheNewerPrice_WhenAnOlderPriceChangeIsReplayedAfterIt()
    {
        // Arrange
        Dish dish = await PutDishCopyAsync(10m);
        DateTime nowUtc = DateTime.UtcNow;
        DishUpdatedPriceIntegrationEvent older = new(Guid.NewGuid(), nowUtc.AddMinutes(-1), dish.Id, 20m, "EUR");
        DishUpdatedPriceIntegrationEvent newer = new(Guid.NewGuid(), nowUtc, dish.Id, 30m, "EUR");
        await PublishAndWaitAsync(newer);

        // Act
        InboxMessage message = await PublishAndWaitAsync(older);

        // Assert
        // Not an error: the change is outdated, so there is nothing left to do with it
        message.Error.Should().BeNull();
        message.ProcessedOnUtc.Should().NotBeNull();
        (await FindDishInDbAsync(dish.Id))!.BasePrice.Amount.Should().Be(30m);
    }

    [Fact]
    public async Task Should_KeepTheNewerPrice_WhenAnOlderPriceChangeSucceedsOnlyOnItsRetry()
    {
        // Arrange
        Dish dish = await PutDishCopyAsync(10m);
        DateTime nowUtc = DateTime.UtcNow;
        DishUpdatedPriceIntegrationEvent older = new(Guid.NewGuid(), nowUtc.AddMinutes(-1), dish.Id, 20m, "EUR");
        DishUpdatedPriceIntegrationEvent newer = new(Guid.NewGuid(), nowUtc, dish.Id, 30m, "EUR");

        // Only the older change fails, and twice, so the newer one is applied between its attempts.
        // Oldest first: a run tries the older change, fails, then applies the newer one
        Faults.Fail(FaultPoint.CacheDish, dish.Id, times: 2, when: d => d.BasePrice.Amount == 20m);

        // Act
        await PublishAsync(older);
        await PublishAsync(newer);
        InboxMessage olderMessage = await WaitForProcessedInboxMessageAsync(older.Id);
        InboxMessage newerMessage = await WaitForProcessedInboxMessageAsync(newer.Id);

        // Assert
        // The retry that finally succeeded found the newer price and left it alone
        olderMessage.Attempts.Should().BeGreaterThan(1);
        olderMessage.ProcessedOnUtc.Should().NotBeNull();
        olderMessage.Error.Should().BeNull();
        newerMessage.Error.Should().BeNull();
        (await FindDishInDbAsync(dish.Id))!.BasePrice.Amount.Should().Be(30m);
    }

    private Task<List<string>> ConsumersOfAsync(Guid messageId)
    {
        return Context.Set<InboxMessageConsumer>()
            .AsNoTracking()
            .Where(c => c.InboxMessageId == messageId)
            .Select(c => c.Name)
            .ToListAsync();
    }
}
