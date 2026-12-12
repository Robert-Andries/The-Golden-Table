using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Application.Messaging;
using GoldenTable.Common.Domain;
using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Catalog.Application.Abstractions.Data;
using GoldenTable.Modules.Catalog.Application.Abstractions.Dataset;
using GoldenTable.Modules.Catalog.Domain.Common.Image;
using GoldenTable.Modules.Catalog.Domain.Common.Image.Abstractions;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.Abstractions;
using GoldenTable.Modules.Catalog.Domain.Dishes.Tag;
using GoldenTable.Modules.Catalog.Domain.Dishes.Tag.Abstractions;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject.NutritionalValues;
using Microsoft.Extensions.Logging;

namespace GoldenTable.Modules.Catalog.Application.Dishes.EditDish;

internal sealed class EditDishCommandHandler(
    IUnitOfWork unitOfWork,
    IDishDbSets dishDbSets,
    IDishRepository dishRepository,
    IDishTagRepository dishTagRepository,
    IImageRepository imageRepository,
    IImageCacheService imageCacheService,
    IDishCacheService dishCacheService,
    ILogger<EditDishCommandHandler> logger,
    IDateTimeProvider dateTimeProvider)
    : ICommandHandler<EditDishCommand>
{
    public async Task<Result> Handle(EditDishCommand request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        Dish? dish = await dishRepository.GetAsync(request.DishId, cancellationToken);
        if (dish is null)
        {
            DishLogs.DishNotFound(logger, request.DishId);
            return Result.Failure(DishErrors.NotFound);
        }

        if (dish.Name.Value != request.Name && dishDbSets.Dishes.Any(d => d.Name.Value == request.Name))
        {
            return Result.Failure(DishErrors.DishAlreadyExists);
        }

        DateTime now = dateTimeProvider.UtcNow;

        Result detailsResult = ApplyDetails(dish, request, now);
        if (detailsResult.IsFailure)
        {
            return detailsResult;
        }

        List<DishTag> tags = await dishTagRepository.GetByIdsAsync(request.TagIds, cancellationToken);
        Result tagsResult = dish.UpdateTags(tags, now);
        if (tagsResult.IsFailure)
        {
            return tagsResult;
        }

        Result<List<Image>> imagesResult = await GetImagesAsync(dish.Id, request.ImageIds, cancellationToken);
        if (imagesResult.IsFailure)
        {
            return imagesResult;
        }

        var changedImageIds = dish.Images.Select(i => i.Id).ToHashSet();
        changedImageIds.SymmetricExceptWith(request.ImageIds);
        Result imageResult = dish.UpdateImages(imagesResult.Value, now);
        if (imageResult.IsFailure)
        {
            return imageResult;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        await dishCacheService.UpdateAsync(dish, cancellationToken);
        foreach (Guid imageId in changedImageIds)
        {
            await imageCacheService.DeleteAsync(imageId, cancellationToken);
        }

        return Result.Success();
    }

    /// <summary>
    ///     Applies the name, description, price, nutritional values, category and sizes of the request. A value equal
    ///     to the current one is not an error: the client sends the whole dish, changed or not.
    /// </summary>
    private static Result ApplyDetails(Dish dish, EditDishCommand request, DateTime now)
    {
        Result renameResult = IgnoreUnchanged(dish.Rename(new Name(request.Name), now), DishErrors.SameName);
        if (renameResult.IsFailure)
        {
            return renameResult;
        }

        Result descResult = IgnoreUnchanged(
            dish.UpdateDescription(new Description(request.Description), now),
            DishErrors.SameDescription);
        if (descResult.IsFailure)
        {
            return descResult;
        }

        Result<Money> basePriceResult = Money.Create(request.BasePriceAmount, request.BasePriceCurrency);
        if (basePriceResult.IsFailure)
        {
            return basePriceResult;
        }

        Result<NutritionalValues> nutritionalInformationResult = NutritionalValues.Create(
            request.Kcal,
            request.GramsOfFat,
            request.GramsOfCarbohydrates,
            request.GramsOfSugar,
            request.GramsOfProtein,
            request.GramsOfSalt);
        if (nutritionalInformationResult.IsFailure)
        {
            return nutritionalInformationResult;
        }

        Result nutResult = IgnoreUnchanged(
            dish.UpdateNutritionalInformation(nutritionalInformationResult.Value, now),
            DishErrors.NutritionalInformationIsTheSame);
        if (nutResult.IsFailure)
        {
            return nutResult;
        }

        Result<DishCategory> dishCategoryResult = DishCategory.Create(request.DishCategory);
        if (dishCategoryResult.IsFailure)
        {
            return dishCategoryResult;
        }

        Result catResult = IgnoreUnchanged(
            dish.UpdateDishCategory(dishCategoryResult.Value, now),
            DishErrors.SameCategory);
        if (catResult.IsFailure)
        {
            return catResult;
        }

        return dish.UpdatePricing(basePriceResult.Value, request.Sizes, now);
    }

    private static Result IgnoreUnchanged(Result result, Error unchanged)
    {
        return result.IsFailure && result.Error == unchanged ? Result.Success() : result;
    }

    private async Task<Result<List<Image>>> GetImagesAsync(Guid dishId, List<Guid> imageIds, CancellationToken cancellationToken)
    {
        List<Image> images = [];
        foreach (Guid id in imageIds)
        {
            Image? image = await imageRepository.GetAsync(id, cancellationToken);
            if (image is null)
            {
                return Result.Failure<List<Image>>(ImageErrors.NotFound);
            }

            if (image.DishId is { } owner && owner != dishId)
            {
                return Result.Failure<List<Image>>(ImageErrors.AlreadyAssigned);
            }

            images.Add(image);
        }

        return images;
    }
}
