using GoldenTable.Api.Extensions;
using GoldenTable.Api.Middleware;
using GoldenTable.Common.Application;
using GoldenTable.Common.Infrastructure;
using GoldenTable.Common.Presentation.Endpoints;
using System.Text.Json.Serialization;
using GoldenTable.Modules.Catalog.Infrastructure;
using GoldenTable.Modules.Orders.Infrastructure;
using HealthChecks.UI.Client;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Serilog;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);

string databaseConnectionString = builder.Configuration.GetConnectionString("Database")!;
string cacheConnectionString = builder.Configuration.GetConnectionString("Cache")!;

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGenWithAuthSupport(builder.Configuration);

// Enums travel as names ("Confirmed"), not numbers, for every module's endpoints
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddApplication([
    GoldenTable.Modules.Catalog.Application.AssemblyReference.Assembly,
    GoldenTable.Modules.Orders.Application.AssemblyReference.Assembly
]);
builder.Services.AddCatalogModule(builder.Configuration);
builder.Services.AddOrdersModule(builder.Configuration);

builder.Services.AddInfrastructure(
    [CatalogModule.ConfigureConsumers, OrdersModule.ConfigureConsumers],
    databaseConnectionString,
    cacheConnectionString);

builder.Services.AddHealthChecks()
    .AddNpgSql(databaseConnectionString)
    .AddRedis(cacheConnectionString);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowLocalFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// Serilog forwards every event to the registered logger providers (writeToProviders),
// so drop the default console/debug providers to keep OpenTelemetry as the only one.
builder.Logging.ClearProviders();
builder.AddDistributedTracing();

builder.Host.UseSerilog(
    (context, loggerConfig) => loggerConfig.ReadFrom.Configuration(context.Configuration),
    writeToProviders: true);

WebApplication app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseCors("AllowLocalFrontend");
    app.UseSwagger();
    app.UseSwaggerUI();
    app.ApplyMigrations();
}

app.MapHealthChecks("health", new HealthCheckOptions
    {
        ResponseWriter = UIResponseWriter.WriteHealthCheckUIResponse
    })
    .RequireAuthorization();

app.UseLogContextTraceLogging();
app.UseSerilogRequestLogging();

app.UseHttpsRedirection();

app.UseExceptionHandler();

app.UseAuthentication();

app.UseAuthorization();

app.MapEndpoints();

await app.RunAsync();
