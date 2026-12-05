using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Infrastructure.Outbox;
using GoldenTable.Modules.Orders.Infrastructure.Database;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GoldenTable.Modules.Orders.Infrastructure.Outbox;

internal sealed class ProcessOutboxJob(
    OrdersDbContext dbContext,
    IDateTimeProvider dateTimeProvider,
    IOptionsMonitor<OutboxOptions> outboxOptions,
    ILogger<ProcessOutboxJob> logger,
    IServiceScopeFactory scopeFactory)
    : OutboxJob<OrdersDbContext>(
        "Orders",
        Application.AssemblyReference.Assembly,
        dbContext,
        dateTimeProvider,
        outboxOptions,
        logger,
        scopeFactory);
