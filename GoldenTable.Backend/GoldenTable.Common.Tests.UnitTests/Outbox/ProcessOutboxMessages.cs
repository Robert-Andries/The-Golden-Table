using FluentAssertions;
using GoldenTable.Common.Infrastructure;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Infrastructure.Outbox;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Newtonsoft.Json;

namespace GoldenTable.Common.Tests.UnitTests.Outbox;

public sealed class ProcessOutboxMessages : IDisposable
{
    private const int BatchSize = 7;
    private const int MaxAttempts = 3;

    // Same settings as the interceptor that writes the outbox messages
    private static readonly JsonSerializerSettings SerializerSettings = new()
    {
        TypeNameHandling = TypeNameHandling.All,
        MetadataPropertyHandling = MetadataPropertyHandling.ReadAhead
    };

    private readonly HandlerCalls _handlerCalls = new();
    private readonly ServiceProvider _serviceProvider;
    private readonly TestOutboxJob _sut;

    public ProcessOutboxMessages()
    {
        ServiceCollection services = new();
        services.AddSingleton(_handlerCalls);
        services.AddDomainEventHandlers(typeof(ProcessOutboxMessages).Assembly);
        services.Configure<OutboxOptions>(typeof(TestOutboxJob).FullName, options =>
        {
            options.BatchSize = BatchSize;
            options.MaxAttempts = MaxAttempts;
        });
        _serviceProvider = services.BuildServiceProvider();

        _sut = new TestOutboxJob(
            _serviceProvider.GetRequiredService<IOptionsMonitor<OutboxOptions>>(),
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
        SingleHandlerDomainEvent domainEvent = new();
        _sut.AddMessage(domainEvent.Id, Serialize(domainEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(RecordingDomainEventHandler), domainEvent.Id));
        _sut.Consumers.Should().Contain((domainEvent.Id, typeof(RecordingDomainEventHandler).FullName!));
        _sut.Results.Should().ContainKey(domainEvent.Id).WhoseValue.Exception.Should().BeNull();
    }

    [Fact]
    public async Task Should_SkipHandler_WhenItAlreadyConsumedTheMessage()
    {
        // Arrange
        SingleHandlerDomainEvent domainEvent = new();
        _sut.AddMessage(domainEvent.Id, Serialize(domainEvent));
        _sut.Consumers.Add((domainEvent.Id, typeof(RecordingDomainEventHandler).FullName!));

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Calls.Should().BeEmpty();
        _sut.Results.Should().ContainKey(domainEvent.Id).WhoseValue.Exception.Should().BeNull();
    }

    [Fact]
    public async Task Should_RunTheOtherHandlers_WhenOneHandlerFails()
    {
        // Arrange
        PartiallyFailingDomainEvent domainEvent = new();
        _sut.AddMessage(domainEvent.Id, Serialize(domainEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(SucceedingDomainEventHandler), domainEvent.Id));
        _sut.Consumers.Should().Contain((domainEvent.Id, typeof(SucceedingDomainEventHandler).FullName!));
        _sut.Consumers.Should().NotContain((domainEvent.Id, typeof(FailingDomainEventHandler).FullName!));
        _sut.Results.Should().ContainKey(domainEvent.Id)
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
    public async Task Should_KeepEveryDecimalDigit_WhenDeserializing()
    {
        // Arrange
        AmountDomainEvent domainEvent = new(768.466413572458510m);
        _sut.AddMessage(domainEvent.Id, Serialize(domainEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _handlerCalls.Amounts.Should().ContainSingle().Which.Should().Be(768.466413572458510m);
    }

    [Fact]
    public async Task Should_RetryTheMessage_OnTheNextRun_WhenAHandlerFails()
    {
        // Arrange
        _handlerCalls.FailuresLeft = 1;
        FlakyDomainEvent domainEvent = new();
        _sut.AddMessage(domainEvent.Id, Serialize(domainEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);
        MessageResult afterFirstRun = _sut.Results[domainEvent.Id];
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        afterFirstRun.Status.Should().Be(ProcessingStatus.Retry);
        afterFirstRun.Exception.Should().BeOfType<InvalidOperationException>();
        _sut.Results[domainEvent.Id].Should().Be(new MessageResult(ProcessingStatus.Processed, 2, null));
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(FlakyDomainEventHandler), domainEvent.Id));
        _sut.Consumers.Should().Contain((domainEvent.Id, typeof(FlakyDomainEventHandler).FullName!));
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
        PartiallyFailingDomainEvent domainEvent = new();
        _sut.AddMessage(domainEvent.Id, Serialize(domainEvent));

        // Act
        await _sut.Execute(null!, CancellationToken.None);
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        // The succeeding handler consumed the message on the first run, so the retry skips it
        _handlerCalls.Calls.Should().ContainSingle()
            .Which.Should().Be((nameof(SucceedingDomainEventHandler), domainEvent.Id));
        _sut.Results[domainEvent.Id].Status.Should().Be(ProcessingStatus.Retry);
        _sut.Results[domainEvent.Id].Attempts.Should().Be(2);
    }

    [Fact]
    public async Task Should_ReadTheConfiguredBatchSize()
    {
        // Act
        await _sut.Execute(null!, CancellationToken.None);

        // Assert
        _sut.RequestedBatchSize.Should().Be(BatchSize);
    }

    private static string Serialize(IDomainEvent domainEvent)
    {
        return JsonConvert.SerializeObject(domainEvent, SerializerSettings);
    }
}
