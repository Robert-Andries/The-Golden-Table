using GoldenTable.Common.Infrastructure;
using GoldenTable.Common.Infrastructure.Outbox;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace GoldenTable.Common.Tests.UnitTests.Outbox;

/// <summary>
///     Keeps the outbox in memory, so the tests can check what the base job reads and writes.
///     Like the real table, a message stays pending until it is processed or failed for good.
/// </summary>
internal sealed class TestOutboxJob(IOptionsMonitor<OutboxOptions> outboxOptions, IServiceScopeFactory scopeFactory)
    : OutboxBaseJob("Tests", typeof(TestOutboxJob).Assembly, outboxOptions, NullLogger.Instance, scopeFactory)
{
    private readonly List<(Guid Id, string Content)> _messages = [];

    /// <summary>The outcome of the last attempt of each message</summary>
    public Dictionary<Guid, MessageResult> Results { get; } = [];

    public HashSet<(Guid OutboxMessageId, string ConsumerName)> Consumers { get; } = [];
    public int? RequestedBatchSize { get; private set; }

    public void AddMessage(Guid id, string content)
    {
        _messages.Add((id, content));
    }

    protected override Task<IReadOnlyList<OutboxMessageResponse>> GetOutboxMessagesAsync(int batchSize,
        CancellationToken cancellationToken)
    {
        RequestedBatchSize = batchSize;

        var pending = _messages
            .Select(m => (m.Id, m.Content, Result: Results.GetValueOrDefault(m.Id)))
            .Where(m => m.Result is null || m.Result.Status == ProcessingStatus.Retry)
            .Take(batchSize)
            .Select(m => new OutboxMessageResponse(m.Id, m.Content, m.Result?.Attempts ?? 0))
            .ToList();

        return Task.FromResult<IReadOnlyList<OutboxMessageResponse>>(pending);
    }

    protected override Task UpdateOutboxMessageAsync(OutboxMessageResult result, CancellationToken cancellationToken)
    {
        Results[result.Id] = new MessageResult(result.Status, result.Attempts, result.Exception);
        return Task.CompletedTask;
    }

    protected override Task<bool> IsConsumedAsync(Guid outboxMessageId, string consumerName,
        CancellationToken cancellationToken)
    {
        return Task.FromResult(Consumers.Contains((outboxMessageId, consumerName)));
    }

    protected override async Task HandleAndMarkConsumedAsync(
        IServiceProvider scopedServices,
        Guid outboxMessageId,
        string consumerName,
        Func<CancellationToken, Task> handle,
        CancellationToken cancellationToken)
    {
        await handle(cancellationToken);
        Consumers.Add((outboxMessageId, consumerName));
    }
}
