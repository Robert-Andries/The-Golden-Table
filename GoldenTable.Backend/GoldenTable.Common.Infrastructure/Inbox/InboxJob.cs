using System.Reflection;
using GoldenTable.Common.Application.Clock;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GoldenTable.Common.Infrastructure.Inbox;

/// <summary>
///     The inbox job of a module whose inbox tables live in <typeparamref name="TDbContext" />.
///     Every module shares it, so retries and failures work the same way everywhere.
/// </summary>
public abstract class InboxJob<TDbContext> : InboxBaseJob
    where TDbContext : DbContext
{
    private readonly IDateTimeProvider _dateTimeProvider;
    private readonly TDbContext _dbContext;

    protected InboxJob(
        string moduleName,
        Assembly handlersAssembly,
        TDbContext dbContext,
        IDateTimeProvider dateTimeProvider,
        IOptionsMonitor<InboxOptions> inboxOptions,
        ILogger logger,
        IServiceScopeFactory scopeFactory)
        : base(moduleName, handlersAssembly, inboxOptions, logger, scopeFactory)
    {
        _dbContext = dbContext;
        _dateTimeProvider = dateTimeProvider;
    }

    protected override async Task<IReadOnlyList<InboxMessageResponse>> GetInboxMessagesAsync(int batchSize,
        CancellationToken cancellationToken)
    {
        return await _dbContext.Set<InboxMessage>()
            .AsNoTracking()
            .Where(m => m.ProcessedOnUtc == null && m.FailedOnUtc == null)
            .OrderBy(m => m.OccurredOnUtc)
            .Take(batchSize)
            .Select(m => new InboxMessageResponse(m.Id, m.Content, m.Attempts))
            .ToListAsync(cancellationToken);
    }

    protected override async Task UpdateInboxMessageAsync(InboxMessageResult result,
        CancellationToken cancellationToken)
    {
        DateTime nowUtc = _dateTimeProvider.UtcNow;
        DateTime? processedOnUtc = result.Status == ProcessingStatus.Processed ? nowUtc : null;
        DateTime? failedOnUtc = result.Status == ProcessingStatus.Failed ? nowUtc : null;
        string? error = result.Exception?.ToString();

        await _dbContext.Set<InboxMessage>()
            .Where(m => m.Id == result.Id)
            .ExecuteUpdateAsync(setters => setters
                    .SetProperty(m => m.Attempts, result.Attempts)
                    .SetProperty(m => m.ProcessedOnUtc, processedOnUtc)
                    .SetProperty(m => m.FailedOnUtc, failedOnUtc)
                    .SetProperty(m => m.Error, error),
                cancellationToken);
    }

    protected override Task<bool> IsConsumedAsync(Guid inboxMessageId, string consumerName,
        CancellationToken cancellationToken)
    {
        return _dbContext.Set<InboxMessageConsumer>()
            .AnyAsync(c => c.InboxMessageId == inboxMessageId && c.Name == consumerName, cancellationToken);
    }

    protected override async Task HandleAndMarkConsumedAsync(
        IServiceProvider scopedServices,
        Guid inboxMessageId,
        string consumerName,
        Func<CancellationToken, Task> handle,
        CancellationToken cancellationToken)
    {
        // The same DbContext the handler gets from the scope, so its SaveChanges joins this transaction
        TDbContext dbContext = scopedServices.GetRequiredService<TDbContext>();

        await using IDbContextTransaction transaction =
            await dbContext.Database.BeginTransactionAsync(cancellationToken);

        await handle(cancellationToken);

        dbContext.Set<InboxMessageConsumer>().Add(new InboxMessageConsumer(inboxMessageId, consumerName));
        await dbContext.SaveChangesAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }
}
