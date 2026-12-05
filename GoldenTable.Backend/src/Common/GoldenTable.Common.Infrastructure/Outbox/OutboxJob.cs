using System.Reflection;
using GoldenTable.Common.Application.Clock;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GoldenTable.Common.Infrastructure.Outbox;

/// <summary>
///     The outbox job of a module whose outbox tables live in <typeparamref name="TDbContext" />.
///     Every module shares it, so retries and failures work the same way everywhere.
/// </summary>
public abstract class OutboxJob<TDbContext> : OutboxBaseJob
    where TDbContext : DbContext
{
    private readonly IDateTimeProvider _dateTimeProvider;
    private readonly TDbContext _dbContext;

    protected OutboxJob(
        string moduleName,
        Assembly handlersAssembly,
        TDbContext dbContext,
        IDateTimeProvider dateTimeProvider,
        IOptionsMonitor<OutboxOptions> outboxOptions,
        ILogger logger,
        IServiceScopeFactory scopeFactory)
        : base(moduleName, handlersAssembly, outboxOptions, logger, scopeFactory)
    {
        _dbContext = dbContext;
        _dateTimeProvider = dateTimeProvider;
    }

    protected override async Task<IReadOnlyList<OutboxMessageResponse>> GetOutboxMessagesAsync(int batchSize,
        CancellationToken cancellationToken)
    {
        return await _dbContext.Set<OutboxMessage>()
            .AsNoTracking()
            .Where(m => m.ProcessedOnUtc == null && m.FailedOnUtc == null)
            .OrderBy(m => m.OccurredOnUtc)
            .Take(batchSize)
            .Select(m => new OutboxMessageResponse(m.Id, m.Content, m.Attempts))
            .ToListAsync(cancellationToken);
    }

    protected override async Task UpdateOutboxMessageAsync(OutboxMessageResult result,
        CancellationToken cancellationToken)
    {
        DateTime nowUtc = _dateTimeProvider.UtcNow;
        DateTime? processedOnUtc = result.Status == ProcessingStatus.Processed ? nowUtc : null;
        DateTime? failedOnUtc = result.Status == ProcessingStatus.Failed ? nowUtc : null;
        string? error = result.Exception?.ToString();

        await _dbContext.Set<OutboxMessage>()
            .Where(m => m.Id == result.Id)
            .ExecuteUpdateAsync(setters => setters
                    .SetProperty(m => m.Attempts, result.Attempts)
                    .SetProperty(m => m.ProcessedOnUtc, processedOnUtc)
                    .SetProperty(m => m.FailedOnUtc, failedOnUtc)
                    .SetProperty(m => m.Error, error),
                cancellationToken);
    }

    protected override Task<bool> IsConsumedAsync(Guid outboxMessageId, string consumerName,
        CancellationToken cancellationToken)
    {
        return _dbContext.Set<OutboxMessageConsumer>()
            .AnyAsync(c => c.OutboxMessageId == outboxMessageId && c.Name == consumerName, cancellationToken);
    }

    protected override async Task HandleAndMarkConsumedAsync(
        IServiceProvider scopedServices,
        Guid outboxMessageId,
        string consumerName,
        Func<CancellationToken, Task> handle,
        CancellationToken cancellationToken)
    {
        // The same DbContext the handler gets from the scope, so its SaveChanges joins this transaction
        TDbContext dbContext = scopedServices.GetRequiredService<TDbContext>();

        await using IDbContextTransaction transaction =
            await dbContext.Database.BeginTransactionAsync(cancellationToken);

        await handle(cancellationToken);

        dbContext.Set<OutboxMessageConsumer>().Add(new OutboxMessageConsumer(outboxMessageId, consumerName));
        await dbContext.SaveChangesAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }
}
