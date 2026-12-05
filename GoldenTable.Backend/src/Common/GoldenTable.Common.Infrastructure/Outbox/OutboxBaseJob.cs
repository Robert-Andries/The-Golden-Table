using System.Reflection;
using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Infrastructure.Serialization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Newtonsoft.Json;
using Quartz;

namespace GoldenTable.Common.Infrastructure.Outbox;

[DisallowConcurrentExecution]
public abstract class OutboxBaseJob : IJob
{
    private readonly Assembly _handlersAssembly;
    private readonly IOptionsMonitor<OutboxOptions> _outboxOptions;
    private readonly ILogger _logger;
    private readonly string _moduleName;
    private readonly IServiceScopeFactory _scopeFactory;

    protected OutboxBaseJob(
        string moduleName,
        Assembly handlersAssembly,
        IOptionsMonitor<OutboxOptions> outboxOptions,
        ILogger logger,
        IServiceScopeFactory scopeFactory)
    {
        _moduleName = moduleName;
        _handlersAssembly = handlersAssembly;
        _outboxOptions = outboxOptions;
        _logger = logger;
        _scopeFactory = scopeFactory;
    }

    public async ValueTask Execute(IJobExecutionContext context,
        CancellationToken cancellationToken = new())
    {
        OutboxLogs.BeginProcess(_logger, _moduleName);

        OutboxOptions options = _outboxOptions.Get(GetType().FullName!);
        IReadOnlyList<OutboxMessageResponse> outboxMessages =
            await GetOutboxMessagesAsync(options.BatchSize, cancellationToken);

        foreach (OutboxMessageResponse outboxMessage in outboxMessages)
        {
            Exception? exception;
            try
            {
                IDomainEvent domainEvent =
                    JsonConvert.DeserializeObject<IDomainEvent>(outboxMessage.Content,
                        SerializerSettings.Instance)!;

                exception = await RunHandlersAsync(outboxMessage.Id, domainEvent, cancellationToken);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception e)
            {
                OutboxLogs.Error(_logger, _moduleName, outboxMessage.Id, e);
                exception = e;
            }

            OutboxMessageResult result = ToResult(outboxMessage, exception, options.MaxAttempts);
            if (result.Status == ProcessingStatus.Failed)
            {
                OutboxLogs.GaveUp(_logger, _moduleName, outboxMessage.Id, result.Attempts);
            }

            await UpdateOutboxMessageAsync(result, cancellationToken);
        }

        OutboxLogs.CompleteProcess(_logger, _moduleName);
    }

    /// <summary>
    ///     A failed message stays pending, so the next run tries it again, until it runs out of attempts.
    ///     The handlers that already consumed it are skipped on the retry.
    /// </summary>
    private static OutboxMessageResult ToResult(OutboxMessageResponse outboxMessage, Exception? exception,
        int maxAttempts)
    {
        int attempts = outboxMessage.Attempts + 1;

        ProcessingStatus status = exception switch
        {
            null => ProcessingStatus.Processed,
            _ when attempts >= maxAttempts => ProcessingStatus.Failed,
            _ => ProcessingStatus.Retry
        };

        return new OutboxMessageResult(outboxMessage.Id, status, attempts, exception);
    }

    private async Task<Exception?> RunHandlersAsync(
        Guid outboxMessageId,
        IDomainEvent domainEvent,
        CancellationToken cancellationToken)
    {
        List<Exception> errors = [];

        foreach (Type handlerType in DomainEventHandlerTypes.For(domainEvent.GetType(), _handlersAssembly))
        {
            string consumerName = handlerType.FullName!;

            if (await IsConsumedAsync(outboxMessageId, consumerName, cancellationToken))
            {
                continue;
            }

            try
            {
                // A scope per handler, so a failed handler's tracked changes can't leak into the next one
                await using AsyncServiceScope scope = _scopeFactory.CreateAsyncScope();
                var handler = (IDomainEventHandler)scope.ServiceProvider.GetRequiredService(handlerType);

                await HandleAndMarkConsumedAsync(
                    scope.ServiceProvider,
                    outboxMessageId,
                    consumerName,
                    ct => handler.Handle(domainEvent, ct),
                    cancellationToken);
            }
            catch (Exception e) when (!cancellationToken.IsCancellationRequested)
            {
                OutboxLogs.HandlerError(_logger, _moduleName, outboxMessageId, consumerName, e);
                errors.Add(e);
            }
        }

        return errors.Count switch
        {
            0 => null,
            1 => errors[0],
            _ => new AggregateException(errors)
        };
    }

    /// <summary>
    ///     Reads the messages that are neither processed nor failed for good, oldest first
    /// </summary>
    protected abstract Task<IReadOnlyList<OutboxMessageResponse>> GetOutboxMessagesAsync(int batchSize,
        CancellationToken cancellationToken);

    protected abstract Task UpdateOutboxMessageAsync(OutboxMessageResult result,
        CancellationToken cancellationToken);

    protected abstract Task<bool> IsConsumedAsync(Guid outboxMessageId, string consumerName,
        CancellationToken cancellationToken);

    /// <summary>
    ///     Runs the handler and records that it consumed the message, both or neither.
    ///     If they were saved separately, a crash in between would run the handler again.
    /// </summary>
    /// <param name="scopedServices">The handler's scope, so the consumer is saved with the handler's own DbContext</param>
    protected abstract Task HandleAndMarkConsumedAsync(
        IServiceProvider scopedServices,
        Guid outboxMessageId,
        string consumerName,
        Func<CancellationToken, Task> handle,
        CancellationToken cancellationToken);

    protected sealed record OutboxMessageResponse(Guid Id, string Content, int Attempts);

    /// <param name="Attempts">The attempts made so far, this one included</param>
    /// <param name="Exception">Why this attempt failed, null when it succeeded</param>
    protected sealed record OutboxMessageResult(
        Guid Id,
        ProcessingStatus Status,
        int Attempts,
        Exception? Exception);
}
