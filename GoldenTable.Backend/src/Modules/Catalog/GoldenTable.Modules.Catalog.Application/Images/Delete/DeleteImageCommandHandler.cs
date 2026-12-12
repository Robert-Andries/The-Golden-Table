using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Catalog.Application.Abstractions.Data;
using GoldenTable.Modules.Catalog.Domain.Common.Image;
using GoldenTable.Modules.Catalog.Domain.Common.Image.Abstractions;
using GoldenTable.Modules.Catalog.Domain.Dishes.Abstractions;
using Microsoft.Extensions.Logging;

namespace GoldenTable.Modules.Catalog.Application.Images.Delete;

internal sealed class DeleteImageCommandHandler(
    IImageRepository imageRepository,
    IUnitOfWork unitOfWork,
    IImageCacheService imageCacheService,
    IDishCacheService dishCacheService,
    ILogger<DeleteImageCommandHandler> logger)
    : ICommandHandler<DeleteImageCommand>
{
    public async Task<Result> Handle(DeleteImageCommand request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        Image? image = await imageRepository.GetAsync(request.ImageId, cancellationToken);
        if (image is null)
        {
            ImagesLogs.ImageNotFound(logger, request.ImageId);
            return ImageErrors.NotFound;
        }

        imageRepository.Remove(image);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        await imageCacheService.DeleteAsync(request.ImageId, cancellationToken);

        if (image.DishId is { } dishId)
        {
            await dishCacheService.RemoveAsync(dishId, cancellationToken);
        }

        return Result.Success();
    }
}
