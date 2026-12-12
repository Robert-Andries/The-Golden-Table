using GoldenTable.Modules.Catalog.Domain.Common.Image;
using GoldenTable.Modules.Catalog.Domain.Common.Image.Abstractions;
using GoldenTable.Modules.Catalog.Infrastructure.Database;
using Microsoft.EntityFrameworkCore;

namespace GoldenTable.Modules.Catalog.Infrastructure.Images;

internal sealed class ImageRepository(CatalogDbContext context) : IImageRepository
{
    public async Task<Image?> GetAsync(Guid imageId, CancellationToken cancellationToken = default)
    {
        Image? image = await context.Images.FirstOrDefaultAsync(i => i.Id == imageId, cancellationToken);
        return image;
    }

    public async Task<List<Image>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        List<Image> images = await context.Images.ToListAsync(cancellationToken);
        return images;
    }

    public async Task AddAsync(Image image, CancellationToken cancellationToken = default)
    {
        await context.Images.AddAsync(image, cancellationToken);
    }

    public void Remove(Image image)
    {
        if (!context.Images.Any(i => i.Id == image.Id))
        {
            return;
        }

        context.Images.Remove(image);
    }
}
