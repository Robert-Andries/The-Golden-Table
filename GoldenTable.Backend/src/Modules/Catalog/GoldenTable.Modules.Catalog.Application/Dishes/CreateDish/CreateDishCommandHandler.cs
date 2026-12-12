using GoldenTable.Common.Application.Clock;
using GoldenTable.Common.Application.Exceptions;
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

namespace GoldenTable.Modules.Catalog.Application.Dishes.CreateDish;

internal sealed class CreateDishCommandHandler(
    IUnitOfWork unitOfWork,
    IDishDbSets dishDbSets,
    IDishRepository dishRepository,
    IDishTagRepository dishTagRepository,
    IImageRepository imageRepository,
    IImageCacheService imageCacheService,
    IDishCacheService dishCacheService,
    ILogger<CreateDishCommandHandler> logger,
    IDateTimeProvider dateTimeProvider)
    : ICommandHandler<CreateDishCommand, Guid>
{
    public async Task<Result<Guid>> Handle(CreateDishCommand request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (request.IdempotencyKey == Guid.Empty)
        {
            return Result.Failure<Guid>(DishErrors.InvalidIdempotencyKey);
        }

        string requestHash = CreateDishRequestHash.Compute(request);

        Dish? created = await dishRepository.GetByIdempotencyKeyAsync(request.IdempotencyKey, cancellationToken);
        if (created is not null)
        {
            return AnswerRepeat(created, requestHash);
        }

        if (dishDbSets.Dishes.Any(d => d.Name.Value == request.Name))
        {
            // A copy of this request with the same key may have saved between the key check and the name check
            return await AnswerTakenNameAsync(request.IdempotencyKey, requestHash, cancellationToken);
        }

        List<DishTag> tags = await dishTagRepository.GetByIdsAsync(request.TagIds, cancellationToken);
        if (tags.Count != request.TagIds.Count)
        {
            return Result.Failure<Guid>(DishTagErrors.SomeTagsNotFound);
        }

        List<Image> images = [];
        foreach (Guid imageId in request.ImageIds ?? [])
        {
            Image? image = await imageRepository.GetAsync(imageId, cancellationToken);
            if (image is null)
            {
                return Result.Failure<Guid>(ImageErrors.NotFound);
            }

            if (image.DishId is not null)
            {
                return Result.Failure<Guid>(ImageErrors.AlreadyAssigned);
            }

            images.Add(image);
        }

        Name name = new(request.Name);
        Description description = new(request.Description);
        Result<Money> basePriceResult = Money.Create(request.BasePriceAmount, request.BasePriceCurrency);
        if (basePriceResult.IsFailure)
        {
            return Result.Failure<Guid>(basePriceResult.Error);
        }

        Money basePrice = basePriceResult.Value;
        Result<NutritionalValues> nutritionalInformationResult = NutritionalValues.Create(
            request.Kcal,
            request.GramsOfFat,
            request.GramsOfCarbohydrates,
            request.GramsOfSugar,
            request.GramsOfProtein,
            request.GramsOfSalt);
        if (nutritionalInformationResult.IsFailure)
        {
            return Result.Failure<Guid>(nutritionalInformationResult.Error);
        }

        NutritionalValues nutritionalInformation = nutritionalInformationResult.Value;
        Result<DishCategory> dishCategoryResult = DishCategory.Create(request.DishCategory);
        if (dishCategoryResult.IsFailure)
        {
            DishLogs.CreateCategoryError(logger, dishCategoryResult.Error);
            return Result.Failure<Guid>(dishCategoryResult.Error);
        }

        DishCategory dishCategory = dishCategoryResult.Value;

        Result<Dish> result = Dish.Create(
            new DishDetails(
                name,
                description,
                basePrice,
                request.Sizes,
                nutritionalInformation,
                dishCategory,
                tags),
            dateTimeProvider.UtcNow,
            images,
            request.IdempotencyKey,
            requestHash);

        if (result.IsFailure)
        {
            DishLogs.CreateError(logger, result.Error);
            return Result.Failure<Guid>(result.Error);
        }

        Dish dish = result.Value;

        await dishRepository.AddAsync(dish, cancellationToken);
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (UniqueConstraintException)
        {
            // Either the same key arrived twice at the same time and the other copy saved first,
            // or someone else created a dish with this name at the same time
            return await AnswerTakenNameAsync(request.IdempotencyKey, requestHash, cancellationToken);
        }

        await dishCacheService.UpdateAsync(dish, cancellationToken);
        foreach (Guid imageId in dish.Images.Select(i => i.Id))
        {
            await imageCacheService.DeleteAsync(imageId, cancellationToken);
        }

        DishLogs.DishCreatedSuccessfully(logger, dish.Id);
        return Result.Success(dish.Id);
    }

    /// <summary>
    ///     The name is taken: by a dish this key created (a repeat that raced its first copy) or by someone else's dish
    /// </summary>
    private async Task<Result<Guid>> AnswerTakenNameAsync(
        Guid idempotencyKey,
        string requestHash,
        CancellationToken cancellationToken)
    {
        Dish? created = await dishRepository.GetByIdempotencyKeyAsync(idempotencyKey, cancellationToken);
        return created is not null
            ? AnswerRepeat(created, requestHash)
            : Result.Failure<Guid>(DishErrors.DishAlreadyExists);
    }

    /// <summary>
    ///     The exact same request gets the dish it created. A different request with the same key means the client
    ///     changed the form after losing the first response: report the dish so the client can update it.
    /// </summary>
    private static Result<Guid> AnswerRepeat(Dish created, string requestHash)
    {
        return created.RequestHash == requestHash
            ? Result.Success(created.Id)
            : Result.Failure<Guid>(new DishAlreadyCreatedError(created));
    }
}
