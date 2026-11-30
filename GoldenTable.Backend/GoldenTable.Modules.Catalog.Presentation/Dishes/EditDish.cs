using System.ComponentModel.DataAnnotations;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Presentation.Endpoints;
using GoldenTable.Common.Presentation.Results;
using GoldenTable.Modules.Catalog.Application.Dishes.EditDish;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Presentation.Authentication;
using GoldenTable.Modules.Catalog.Presentation.Dishes.Common.NutritionalInformation;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace GoldenTable.Modules.Catalog.Presentation.Dishes;

internal sealed class EditDish : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPut("dishes/edit/{id}", async (Guid id, [FromBody] Request request, [FromServices] ISender sender) =>
            {
                Result result = await sender.Send(new EditDishCommand(
                    id,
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
                    request.ImageIds));

                return result.Match(Results.NoContent, ApiResults.Problem);
            })
            .RequirePermission(Permissions.EditDish)
            .WithTags(Tags.Dish);
    }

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
        [Required] 
        public List<Guid> ImageIds { get; set; }
        [Required] 
        public string DishCategory { get; set; }
        [Required] 
        public List<Guid> TagIds { get; set; }
    }
}
