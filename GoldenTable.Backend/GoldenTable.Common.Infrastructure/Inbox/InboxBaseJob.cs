using System.Reflection;
using GoldenTable.Common.Application.EventBus;
using GoldenTable.Common.Infrastructure.Serialization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Newtonsoft.Json;
using Quartz;

namespace GoldenTable.Common.Infrastructure.Inbox;

[DisallowConcurrentExecution]
public abstract class InboxBaseJob : IJob
{
    private readonly Assembly _handlersAssembly;
    private readonly IOptionsMonitor<InboxOptions> _inboxOptions;
    private readonly ILogger _logger;
    private readonly string _moduleName;
    private readonly IServiceScopeFactory _scopeFactory;

    protected InboxBaseJob(
        string moduleName,
        Assembly handlersAssembly,
        IOptionsMonitor<InboxOptions> inboxOptions,
        ILogger logger,
        IServiceScopeFactory scopeFactory)
    {
        _moduleName = moduleName;
        _handlersAssembly = handlersAssembly;
        _inboxOptions = inboxOptions;
        _logger = logger;
        _scopeFactory = scopeFactory;
    }

    public async ValueTask Execute(IJobExecutionContext context,
        CancellationToken cancellationToken = new())
    {
        InboxLogs.BeginProcess(_logger, _moduleName);

        InboxOptions options = _inboxOptions.Get(GetType().FullName!);
        IReadOnlyList<InboxMessageResponse> inboxMessages =
            await GetInboxMessagesAsync(options.BatchSize, cancellationToken);

        foreach (InboxMessageResponse inboxMessage in inboxMessages)
        {
            Exception? exception;
            try
            {
                IIntegrationEvent integrationEvent =
                    JsonConvert.DeserializeObject<IIntegrationEvent>(inboxMessage.Content,
                        SerializerSettings.Instance)!;

                exception = await RunHandlersAsync(inboxMessage.Id, integrationEvent, cancellationToken);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception e)
            {
                InboxLogs.Error(_logger, _moduleName, inboxMessage.Id, e);
                exception = e;
            }

            InboxMessageResult result = ToResult(inboxMessage, exception, options.MaxAttempts);
            if (result.Status == ProcessingStatus.Failed)
            {
                InboxLogs.GaveUp(_logger, _moduleName, inboxMessage.Id, result.Attempts);
            }

            await UpdateInboxMessageAsync(result, cancellationToken);
        }

        InboxLogs.CompleteProcess(_logger, _moduleName);
    }

    /// <summary>
    ///     A failed message stays pending, so the next run tries it again, until it runs out of attempts.
    ///     The handlers that already consumed it are skipped on the retry.
    /// </summary>
    private static InboxMessageResult ToResult(InboxMessageResponse inboxMessage, Exception? exception,
        int maxAttempts)
    {
        int attempts = inboxMessage.Attempts + 1;

        ProcessingStatus status = exception switch
        {
            null => ProcessingStatus.Processed,
            _ when attempts >= maxAttempts => ProcessingStatus.Failed,
            _ => ProcessingStatus.Retry
        };

        return new InboxMessageResult(inboxMessage.Id, status, attempts, exception);
    }

    private async Task<Exception?> RunHandlersAsync(
        Guid inboxMessageId,
        IIntegrationEvent integrationEvent,
        CancellationToken cancellationToken)
    {
        List<Exception> errors = [];

        foreach (Type handlerType in IntegrationEventHandlerTypes.For(integrationEvent.GetType(), _handlersAssembly))
        {
            string consumerName = handlerType.FullName!;

            if (await IsConsumedAsync(inboxMessageId, consumerName, cancellationToken))
            {
                continue;
            }

            try
            {
                // A scope per handler, so a failed handler's tracked changes can't leak into the next one
                await using AsyncServiceScope scope = _scopeFactory.CreateAsyncScope();
                var handler = (IIntegrationEventHandler)scope.ServiceProvider.GetRequiredService(handlerType);

                await HandleAndMarkConsumedAsync(
                    scope.ServiceProvider,
                    inboxMessageId,
                    consumerName,
                    ct => handler.Handle(integrationEvent, ct),
                    cancellationToken);
            }
            catch (Exception e) when (!cancellationToken.IsCancellationRequested)
            {
                InboxLogs.HandlerError(_logger, _moduleName, inboxMessageId, consumerName, e);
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
    protected abstract Task<IReadOnlyList<InboxMessageResponse>> GetInboxMessagesAsync(int batchSize,
        CancellationToken cancellationToken);

    protected abstract Task UpdateInboxMessageAsync(InboxMessageResult result,
        CancellationToken cancellationToken);

    protected abstract Task<bool> IsConsumedAsync(Guid inboxMessageId, string consumerName,
        CancellationToken cancellationToken);

    /// <summary>
    ///     Runs the handler and records that it consumed the message, both or neither.
    ///     If they were saved separately, a crash in between would run the handler again.
    /// </summary>
    /// <param name="scopedServices">The handler's scope, so the consumer is saved with the handler's own DbContext</param>
    protected abstract Task HandleAndMarkConsumedAsync(
        IServiceProvider scopedServices,
        Guid inboxMessageId,
        string consumerName,
        Func<CancellationToken, Task> handle,
        CancellationToken cancellationToken);

    protected sealed record InboxMessageResponse(Guid Id, string Content, int Attempts);

    /// <param name="Attempts">The attempts made so far, this one included</param>
    /// <param name="Exception">Why this attempt failed, null when it succeeded</param>
    protected sealed record InboxMessageResult(
        Guid Id,
        ProcessingStatus Status,
        int Attempts,
        Exception? Exception);
}
