using System.ComponentModel.DataAnnotations;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Presentation.Endpoints;
using GoldenTable.Common.Presentation.Results;
using GoldenTable.Modules.Catalog.Application.Images.Create;
using GoldenTable.Modules.Catalog.Presentation.Authentication;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace GoldenTable.Modules.Catalog.Presentation.Images;

internal sealed class Create : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("images/create", async ([FromBody] Request request, [FromServices] ISender sender) =>
            {
                CreateImageCommand command = new(request.Uri, request.Name, request.Description);
                Result<Guid> result = await sender.Send(command);

                return result.Match(Results.Ok, ApiResults.Problem);
            })
            .RequirePermission(Permissions.CreateImage)
            .WithTags(Tags.Image);
    }

    public sealed class Request
    {
        [Required] 
        public Uri Uri { get; set; }
        [Required] 
        public string Name { get; set; }
        public string? Description { get; set; }
    }
}
