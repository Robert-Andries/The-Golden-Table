using System.Security.Claims;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Presentation;
using GoldenTable.Common.Presentation.Endpoints;
using GoldenTable.Common.Presentation.Results;
using GoldenTable.Modules.Orders.Application.Orders.Create;
using GoldenTable.Modules.Orders.Domain.Orders;
using GoldenTable.Modules.Orders.Presentation.Authentication;
using GoldenTable.Modules.Orders.Presentation.Orders.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace GoldenTable.Modules.Orders.Presentation.Orders;

internal sealed class Create : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("orders/create", async (
                [FromBody] Request request,
                [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
                ClaimsPrincipal user,
                ISender sender) =>
            {
                // A missing or malformed key is sent as empty, which the handler rejects
                Guid key = Guid.TryParse(idempotencyKey, out Guid parsed) ? parsed : Guid.Empty;

                Result<Order> result = await sender.Send(new CreateOrderCommand(
                    user.GetUserId(),
                    OrderItemRequest.ToCommandItems(request.Items),
                    AddressRequest.ToAddress(request.Address)!,
                    key));

                // A repeat of the request that placed the order gets the same answer it would have had
                return result.Match(
                    order => Results.Created($"orders/my-orders/{order.Id}", OrderResponse.FromOrder(order)),
                    failure => failure.Error is OrderAlreadyPlacedError alreadyPlaced
                        ? AlreadyPlaced(alreadyPlaced)
                        : ApiResults.Problem(failure));
            })
            .RequirePermission(Permissions.CreateOrder)
            .WithTags(Tags.Order);
    }

    /// <summary>
    ///     422, as the IETF Idempotency-Key draft asks for a key reused with a different request. The body carries
    ///     the order the key placed, so the client can apply its changes to it.
    /// </summary>
    private static IResult AlreadyPlaced(OrderAlreadyPlacedError error)
    {
        return Results.Problem(
            title: error.Code,
            detail: error.Description,
            type: "https://www.rfc-editor.org/rfc/rfc9110#section-15.5.21",
            statusCode: StatusCodes.Status422UnprocessableEntity,
            extensions: new Dictionary<string, object?> { ["order"] = OrderResponse.FromOrder(error.Order) });
    }

    internal sealed class Request
    {
        public IReadOnlyCollection<OrderItemRequest>? Items { get; init; }
        public AddressRequest? Address { get; init; }
    }
}
