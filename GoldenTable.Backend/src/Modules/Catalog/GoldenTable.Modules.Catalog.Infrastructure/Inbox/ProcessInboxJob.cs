using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Infrastructure.Inbox;
using GoldenTable.Modules.Catalog.Presentation;
using GoldenTable.Modules.Catalog.Infrastructure.Database;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GoldenTable.Modules.Catalog.Infrastructure.Inbox;

internal sealed class ProcessInboxJob(
    CatalogDbContext dbContext,
    IDateTimeProvider dateTimeProvider,
    IOptionsMonitor<InboxOptions> inboxOptions,
    ILogger<ProcessInboxJob> logger,
    IServiceScopeFactory scopeFactory)
    : InboxJob<CatalogDbContext>(
        "Catalog",
        AssemblyReference.Assembly,
        dbContext,
        dateTimeProvider,
        inboxOptions,
        logger,
        scopeFactory);
