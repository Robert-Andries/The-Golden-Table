using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Modules.Catalog.Application.Abstractions.Data;
using GoldenTable.Modules.Catalog.Domain.Common.Image.Abstractions;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.Abstractions;

namespace GoldenTable.Modules.Catalog.Application.Dishes.DeleteDish;

internal sealed class DeleteDishCommandHandler(
    IUnitOfWork unitOfWork,
    IDishRepository dishRepository,
    IImageCacheService imageCacheService,
    IDishCacheService dishCache)
    : ICommandHandler<DeleteDishCommand>
{
    public async Task<Result> Handle(DeleteDishCommand request, CancellationToken cancellationToken)
    {
        Dish? dish = await dishRepository.GetAsync(request.DishId, cancellationToken);
        if (dish is null)
        {
            return Result.Failure(DishErrors.NotFound);
        }

        var imageIds = dish.Images.Select(i => i.Id).ToList();
        dish.Delete();
        dishRepository.Remove(dish);

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await dishCache.RemoveAsync(request.DishId, cancellationToken);
        foreach (Guid imageId in imageIds)
        {
            await imageCacheService.DeleteAsync(imageId, cancellationToken);
        }

        return Result.Success();
    }
}
