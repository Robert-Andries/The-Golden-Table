using Npgsql;
using OpenTelemetry;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

namespace GoldenTable.Api.Extensions;

internal static class BuilderExtensions
{
    internal static WebApplicationBuilder AddDistributedTracing(this WebApplicationBuilder builder)
    {
        builder.Services.AddOpenTelemetry()
            .ConfigureResource(r => r.AddService("GoldenTable.Api"))
            .WithLogging(logging => { }, options =>
            {
                options.IncludeScopes = true;
                options.IncludeFormattedMessage = true;
            })
            // No metrics backend yet (Loki = logs, Tempo = traces). Add .WithMetrics(...)
            // back together with Prometheus/Mimir and an OTEL_EXPORTER_OTLP_METRICS_ENDPOINT.
            .WithTracing(tracing => tracing
                .AddHttpClientInstrumentation()
                .AddAspNetCoreInstrumentation()
                .AddNpgsql()
                .AddSource(MassTransit.Logging.DiagnosticHeaders.DefaultListenerName))
            .UseOtlpExporter();
        
        return builder;
    }
}
