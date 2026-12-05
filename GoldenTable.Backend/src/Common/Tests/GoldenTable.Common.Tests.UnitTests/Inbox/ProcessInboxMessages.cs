using FluentAssertions;
using GoldenTable.Common.Infrastructure;
using GoldenTable.Common.Application.EventBus;
using GoldenTable.Common.Infrastructure.Inbox;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Newtonsoft.Json;

namespace GoldenTable.Common.Tests.UnitTests.Inbox;

public sealed class ProcessInboxMessages : IDisposable
{
    private const int BatchSize = 7;
    private const int MaxAttempts = 3;

    // Same settings as the consumer that writes the inbox messages
    private static readonly JsonSerializerSettings SerializerSettings = new()
    {
        TypeNameHandling = TypeNameHandling.All,
        MetadataPropertyHandling = MetadataPropertyHandling.ReadAhead
    };

    private readonly HandlerCalls _handlerCalls = new();
    private readonly ServiceProvider _serviceProvider;
    private readonly TestInboxJob _sut;

    public ProcessInboxMessages()
    {
        ServiceCollection services = new();
        services.AddSingleton(_handlerCalls);
        services.AddIntegrationEventHandlers(typeof(ProcessInboxMessages).Assembly);
        services.Configure<InboxOptions>(typeof(TestInboxJob).FullName, options =>
        {
            options.BatchSize = BatchSize;
            options.MaxAttempts = MaxAttempts;
        });
        _serviceProvider = services.BuildServiceProvider();

        _sut = new TestInboxJob(
            _serviceProvider.GetRequiredService<IOptionsMonitor<InboxOptions>>(),
            _serviceProvider.GetRequiredService<IServiceScopeFactory>());
    }

    public void Dispose()
    {
        _serviceProvider.Dispose();
    }

    [Fact]
    public async Task Should_RunHandler_AndMarkItAsConsumed()
    {
        // Arrange
        SingleHandlerIntegrationEvent integrationEvent = new(Guid.NewGuid(), DateTime.UtcNow);
        _sut.AddMessage(integrationEvent.Id, Serialize(integrationEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(RecordingIntegrationEventHandler), integrationEvent.Id));
        _sut.Consumers.Should().Contain((integrationEvent.Id, typeof(RecordingIntegrationEventHandler).FullName!));
        _sut.Results.Should().ContainKey(integrationEvent.Id).WhoseValue.Exception.Should().BeNull();
    }

    [Fact]
    public async Task Should_SkipHandler_WhenItAlreadyConsumedTheMessage()
    {
        // Arrange
        SingleHandlerIntegrationEvent integrationEvent = new(Guid.NewGuid(), DateTime.UtcNow);
        _sut.AddMessage(integrationEvent.Id, Serialize(integrationEvent));
        _sut.Consumers.Add((integrationEvent.Id, typeof(RecordingIntegrationEventHandler).FullName!));

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Calls.Should().BeEmpty();
        _sut.Results.Should().ContainKey(integrationEvent.Id).WhoseValue.Exception.Should().BeNull();
    }

    [Fact]
    public async Task Should_RunTheOtherHandlers_WhenOneHandlerFails()
    {
        // Arrange
        PartiallyFailingIntegrationEvent integrationEvent = new(Guid.NewGuid(), DateTime.UtcNow);
        _sut.AddMessage(integrationEvent.Id, Serialize(integrationEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(SucceedingIntegrationEventHandler), integrationEvent.Id));
        _sut.Consumers.Should().Contain((integrationEvent.Id, typeof(SucceedingIntegrationEventHandler).FullName!));
        _sut.Consumers.Should().NotContain((integrationEvent.Id, typeof(FailingIntegrationEventHandler).FullName!));
        _sut.Results.Should().ContainKey(integrationEvent.Id)
            .WhoseValue.Exception.Should().BeOfType<InvalidOperationException>();
    }

    [Fact]
    public async Task Should_RecordError_WhenTheContentCannotBeDeserialized()
    {
        // Arrange
        var messageId = Guid.NewGuid();
        _sut.AddMessage(messageId, "not json");

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Calls.Should().BeEmpty();
        _sut.Results.Should().ContainKey(messageId).WhoseValue.Exception.Should().BeAssignableTo<JsonException>();
    }

    [Fact]
    public async Task Should_RetryTheMessage_OnTheNextRun_WhenAHandlerFails()
    {
        // Arrange
        _handlerCalls.FailuresLeft = 1;
        FlakyIntegrationEvent integrationEvent = new(Guid.NewGuid(), DateTime.UtcNow);
        _sut.AddMessage(integrationEvent.Id, Serialize(integrationEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);
        MessageResult afterFirstRun = _sut.Results[integrationEvent.Id];
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        afterFirstRun.Status.Should().Be(ProcessingStatus.Retry);
        afterFirstRun.Exception.Should().BeOfType<InvalidOperationException>();
        _sut.Results[integrationEvent.Id].Should().Be(new MessageResult(ProcessingStatus.Processed, 2, null));
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(FlakyIntegrationEventHandler), integrationEvent.Id));
        _sut.Consumers.Should().Contain((integrationEvent.Id, typeof(FlakyIntegrationEventHandler).FullName!));
    }

    [Fact]
    public async Task Should_MarkTheMessageAsFailed_AfterTheLastAllowedAttempt()
    {
        // Arrange
        var messageId = Guid.NewGuid();
        _sut.AddMessage(messageId, "not json");

        // Act
        List<ProcessingStatus> statuses = [];
        for (int run = 0; run < MaxAttempts; run++)
        {
            await _sut.Execute(null!, CancellationToken.None);
            statuses.Add(_sut.Results[messageId].Status);
        }

        // Assert
        statuses.Should().Equal(ProcessingStatus.Retry, ProcessingStatus.Retry, ProcessingStatus.Failed);
        _sut.Results[messageId].Attempts.Should().Be(MaxAttempts);
        _sut.Results[messageId].Exception.Should().BeAssignableTo<JsonException>();
    }

    [Fact]
    public async Task Should_NotPickUpTheMessageAgain_AfterItFailedForGood()
    {
        // Arrange
        var messageId = Guid.NewGuid();
        _sut.AddMessage(messageId, "not json");
        for (int run = 0; run < MaxAttempts; run++)
        {
            await _sut.Execute(null!, CancellationToken.None);
        }

        MessageResult failed = _sut.Results[messageId];

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        // Not attempted again: the result is still the one written by the last allowed attempt
        _sut.Results[messageId].Should().BeSameAs(failed);
        failed.Status.Should().Be(ProcessingStatus.Failed);
    }

    [Fact]
    public async Task Should_RunOnlyTheFailedHandler_WhenTheMessageIsRetried()
    {
        // Arrange
        PartiallyFailingIntegrationEvent integrationEvent = new(Guid.NewGuid(), DateTime.UtcNow);
        _sut.AddMessage(integrationEvent.Id, Serialize(integrationEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        // The succeeding handler consumed the message on the first run, so the retry skips it
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(SucceedingIntegrationEventHandler), integrationEvent.Id));
        _sut.Results[integrationEvent.Id].Status.Should().Be(ProcessingStatus.Retry);
        _sut.Results[integrationEvent.Id].Attempts.Should().Be(2);
    }

    [Fact]
    public async Task Should_ReadTheConfiguredBatchSize()
    {
        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _sut.RequestedBatchSize.Should().Be(BatchSize);
    }

    private static string Serialize(IIntegrationEvent integrationEvent)
    {
        return JsonConvert.SerializeObject(integrationEvent, SerializerSettings);
    }
}
