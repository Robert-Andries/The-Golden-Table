using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Infrastructure.Inbox;
using GoldenTable.Modules.Orders.Infrastructure.Database;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GoldenTable.Modules.Orders.Infrastructure.Inbox;

internal sealed class ProcessInboxJob(
    OrdersDbContext dbContext,
    IDateTimeProvider dateTimeProvider,
    IOptionsMonitor<InboxOptions> inboxOptions,
    ILogger<ProcessInboxJob> logger,
    IServiceScopeFactory scopeFactory)
    : InboxJob<OrdersDbContext>(
        "Orders",
        Application.AssemblyReference.Assembly,
        dbContext,
        dateTimeProvider,
        inboxOptions,
        logger,
        scopeFactory);
