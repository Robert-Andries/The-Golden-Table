using GoldenTable.Common.Application.EventBus;

namespace GoldenTable.Common.Tests.UnitTests.Inbox;

internal sealed class HandlerCalls
{
    public List<(string Handler, Guid EventId)> Calls { get; } = [];

    /// <summary>How many more times the flaky handler fails before it succeeds</summary>
    public int FailuresLeft { get; set; }
}

internal sealed class SingleHandlerIntegrationEvent(Guid id, DateTime occurredOnUtc)
    : IntegrationEvent(id, occurredOnUtc);

internal sealed class PartiallyFailingIntegrationEvent(Guid id, DateTime occurredOnUtc)
    : IntegrationEvent(id, occurredOnUtc);

internal sealed class RecordingIntegrationEventHandler(HandlerCalls handlerCalls)
    : IntegrationEventHandler<SingleHandlerIntegrationEvent>
{
    public override Task Handle(SingleHandlerIntegrationEvent integrationEvent,
        CancellationToken cancellationToken = default)
    {
        handlerCalls.Calls.Add((nameof(RecordingIntegrationEventHandler), integrationEvent.Id));
        return Task.CompletedTask;
    }
}

internal sealed class FailingIntegrationEventHandler : IntegrationEventHandler<PartiallyFailingIntegrationEvent>
{
    public override Task Handle(PartiallyFailingIntegrationEvent integrationEvent,
        CancellationToken cancellationToken = default)
    {
        throw new InvalidOperationException("The handler failed");
    }
}

internal sealed class SucceedingIntegrationEventHandler(HandlerCalls handlerCalls)
    : IntegrationEventHandler<PartiallyFailingIntegrationEvent>
{
    public override Task Handle(PartiallyFailingIntegrationEvent integrationEvent,
        CancellationToken cancellationToken = default)
    {
        handlerCalls.Calls.Add((nameof(SucceedingIntegrationEventHandler), integrationEvent.Id));
        return Task.CompletedTask;
    }
}

internal sealed class FlakyIntegrationEvent(Guid id, DateTime occurredOnUtc) : IntegrationEvent(id, occurredOnUtc);

/// <summary>Fails while <see cref="HandlerCalls.FailuresLeft" /> is positive, like a database that is briefly down</summary>
internal sealed class FlakyIntegrationEventHandler(HandlerCalls handlerCalls)
    : IntegrationEventHandler<FlakyIntegrationEvent>
{
    public override Task Handle(FlakyIntegrationEvent integrationEvent, CancellationToken cancellationToken = default)
    {
        if (handlerCalls.FailuresLeft > 0)
        {
            handlerCalls.FailuresLeft--;
            throw new InvalidOperationException("The handler failed");
        }

        handlerCalls.Calls.Add((nameof(FlakyIntegrationEventHandler), integrationEvent.Id));
        return Task.CompletedTask;
    }
}
