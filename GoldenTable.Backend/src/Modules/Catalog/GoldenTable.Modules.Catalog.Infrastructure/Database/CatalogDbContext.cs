using GoldenTable.Common.Application.Exceptions;
using GoldenTable.Common.Infrastructure.Inbox;
using GoldenTable.Common.Infrastructure.Outbox;
using GoldenTable.Modules.Catalog.Application.Abstractions.Data;
using GoldenTable.Modules.Catalog.Application.Abstractions.Dataset;
using GoldenTable.Modules.Catalog.Domain.Common.Image;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.Tag;
using GoldenTable.Modules.Catalog.Infrastructure.Dishes;
using GoldenTable.Modules.Catalog.Infrastructure.Images;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace GoldenTable.Modules.Catalog.Infrastructure.Database;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options)
    : DbContext(options), IUnitOfWork, IDishDbSets, IImageDbSet
{
    public DbSet<DishTag> Tags { get; set; }
    public DbSet<Dish> Dishes { get; set; }
    public DbSet<Image> Images { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schemas.Catalog);
        modelBuilder.ApplyConfiguration(new OutboxMessageConfiguration());
        modelBuilder.ApplyConfiguration(new OutboxMessageConsumerConfiguration());
        modelBuilder.ApplyConfiguration(new InboxMessageConfiguration());
        modelBuilder.ApplyConfiguration(new InboxMessageConsumerConfiguration());
        modelBuilder.ApplyConfiguration(new DishesConfiguration());
        modelBuilder.ApplyConfiguration(new ImagesConfiguration());
        modelBuilder.ApplyConfiguration(new DishTagConfiguration());
        modelBuilder.Entity<Dish>().Ignore(d => d.DomainEvents);
        modelBuilder.Entity<Image>().Ignore(i => i.DomainEvents);
        modelBuilder.Entity<DishTag>().Ignore(t => t.DomainEvents);
    }

    public override async Task<int> SaveChangesAsync(
        bool acceptAllChangesOnSuccess,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }
        catch (DbUpdateConcurrencyException exception)
        {
            throw new ConcurrencyException("Image ownership changed. Reload the images and try again.", exception);
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } postgres)
        {
            throw new UniqueConstraintException(
                postgres.ConstraintName,
                "A unique index already holds the value being saved.",
                exception);
        }
    }
}
