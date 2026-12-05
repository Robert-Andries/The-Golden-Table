using System.ComponentModel.DataAnnotations;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Presentation.Endpoints;
using GoldenTable.Common.Presentation.Results;
using GoldenTable.Modules.Catalog.Application.Dishes;
using GoldenTable.Modules.Catalog.Application.Dishes.CreateDish;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Presentation.Authentication;
using GoldenTable.Modules.Catalog.Presentation.Dishes.Common.NutritionalInformation;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace GoldenTable.Modules.Catalog.Presentation.Dishes;

internal sealed class CreateDish : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("dishes/create", async (
                [FromBody] Request request,
                [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
                [FromServices] ISender sender) =>
            {
                // A missing or malformed key is sent as empty, which the handler rejects
                Guid key = Guid.TryParse(idempotencyKey, out Guid parsed) ? parsed : Guid.Empty;

                Result<Guid> result = await sender.Send(new CreateDishCommand(
                    request.Name,
                    request.Description,
                    request.BasePriceAmount,
                    request.BasePriceCurrency,
                    request.DishSizes,
                    request.NutritionalInformation.Kcal,
                    request.NutritionalInformation.GramsOfFat,
                    request.NutritionalInformation.GramsOfCarbohydrates,
                    request.NutritionalInformation.GramsOfSugar,
                    request.NutritionalInformation.GramsOfProtein,
                    request.NutritionalInformation.GramsOfSalt,
                    request.DishCategory,
                    request.TagIds,
                    request.ImageIds ?? [],
                    key));

                // A repeat of the request that created the dish gets the same answer it would have had
                return result.Match(
                    id => Results.Created($"dishes/id/{id}", new CreatedResponse(id)),
                    failure => failure.Error is DishAlreadyCreatedError alreadyCreated
                        ? AlreadyCreated(alreadyCreated)
                        : ApiResults.Problem(failure));
            })
            .RequirePermission(Permissions.CreateDish)
            .WithTags(Tags.Dish);
    }

    /// <summary>
    ///     422, as the IETF Idempotency-Key draft asks for a key reused with a different request. The body carries
    ///     the dish the key created, so the client can apply its changes to it.
    /// </summary>
    private static IResult AlreadyCreated(DishAlreadyCreatedError error)
    {
        return Results.Problem(
            title: error.Code,
            detail: error.Description,
            type: "https://www.rfc-editor.org/rfc/rfc9110#section-15.5.21",
            statusCode: StatusCodes.Status422UnprocessableEntity,
            extensions: new Dictionary<string, object?> { ["dish"] = new DishResponse(error.Dish) });
    }

    internal sealed record CreatedResponse(Guid Id);

    public sealed class Request
    {
        [Required] 
        public string Name { get; set; }
        [Required] 
        public string Description { get; set; }
        public decimal BasePriceAmount { get; set; }
        [Required] 
        public string BasePriceCurrency { get; set; }
        [Required] 
        public List<DishSize> DishSizes { get; set; }
        [Required] 
        public NutritionalRequest NutritionalInformation { get; set; }
        public List<Guid> ImageIds { get; set; }
        [Required] 
        public string DishCategory { get; set; }
        [Required] 
        public List<Guid> TagIds { get; set; }
    }
}
