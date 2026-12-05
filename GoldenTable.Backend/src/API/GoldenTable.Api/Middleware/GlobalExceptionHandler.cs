using GoldenTable.Common.Application.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace GoldenTable.Api.Middleware;

internal sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        // A request the endpoint couldn't read (malformed JSON, an unknown enum name...) is the client's error.
        // Minimal APIs only throw this in Development; elsewhere they answer 400 themselves.
        if (exception is BadHttpRequestException badRequest)
        {
            logger.LogWarning(exception, "Bad request");

            httpContext.Response.StatusCode = badRequest.StatusCode;
            await httpContext.Response.WriteAsJsonAsync(new ProblemDetails
            {
                Status = badRequest.StatusCode,
                Type = "https://tools.ietf.org/html/rfc7231#section-6.5.1",
                Title = "Bad request",
                Detail = badRequest.Message
            }, cancellationToken);

            return true;
        }

        // A save made from a stale copy that no handler turned into a Result. The request pipeline wraps
        // handler exceptions, so look at the inner one too.
        if (exception is ConcurrencyException || exception.InnerException is ConcurrencyException)
        {
            logger.LogWarning(exception, "Concurrency conflict");

            httpContext.Response.StatusCode = StatusCodes.Status409Conflict;
            await httpContext.Response.WriteAsJsonAsync(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Type = "https://tools.ietf.org/html/rfc7231#section-6.5.8",
                Title = "Conflict",
                Detail = "The data was changed by someone else. Reload it and try again."
            }, cancellationToken);

            return true;
        }

        logger.LogError(exception, "Unhandled exception occurred");

        var problemDetails = new ProblemDetails
        {
            Status = StatusCodes.Status500InternalServerError,
            Type = "https://datatracker.ietf.org/doc/html/rfc7231#section-6.6.1",
            Title = "Server failure"
        };

        httpContext.Response.StatusCode = problemDetails.Status.Value;

        await httpContext.Response.WriteAsJsonAsync(problemDetails, cancellationToken);

        return true;
    }
}
