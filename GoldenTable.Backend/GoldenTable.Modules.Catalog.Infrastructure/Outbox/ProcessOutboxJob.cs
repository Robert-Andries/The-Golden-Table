using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Infrastructure.Outbox;
using GoldenTable.Modules.Catalog.Application;
using GoldenTable.Modules.Catalog.Infrastructure.Database;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GoldenTable.Modules.Catalog.Infrastructure.Outbox;

internal sealed class ProcessOutboxJob(
    CatalogDbContext dbContext,
    IDateTimeProvider dateTimeProvider,
    IOptionsMonitor<OutboxOptions> outboxOptions,
    ILogger<ProcessOutboxJob> logger,
    IServiceScopeFactory scopeFactory)
    : OutboxJob<CatalogDbContext>(
        "Catalog",
        AssemblyReference.Assembly,
        dbContext,
        dateTimeProvider,
        outboxOptions,
        logger,
        scopeFactory);
