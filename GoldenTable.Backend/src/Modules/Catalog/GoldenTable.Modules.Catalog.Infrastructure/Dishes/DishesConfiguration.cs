using GoldenTable.Common.Domain.Money;
using GoldenTable.Modules.Catalog.Domain.Dishes;
using GoldenTable.Modules.Catalog.Domain.Dishes.ValueObject;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GoldenTable.Modules.Catalog.Infrastructure.Dishes;

internal sealed class DishesConfiguration : IEntityTypeConfiguration<Dish>
{
    public void Configure(EntityTypeBuilder<Dish> builder)
    {
        builder.HasKey(d => d.Id);

        // One dish per create attempt: a repeated request can't create a second dish, even when both copies
        // arrive at the same time. Dish names are unique too, but EF can't index a complex property, so that
        // index is created in the AddDishIdempotencyKey migration.
        builder.HasIndex(d => d.IdempotencyKey)
            .IsUnique()
            .HasFilter("\"IdempotencyKey\" IS NOT NULL");

        // Hex SHA-256
        builder.Property(d => d.RequestHash)
            .HasMaxLength(64);

        builder.ComplexProperty(d => d.Name, nameBuilder =>
        {
            nameBuilder.Property(n => n.Value).IsRequired();
        });

        builder.OwnsOne(d => d.Description, descriptionBuilder =>
        {
            descriptionBuilder.Property(d => d.Value).IsRequired();
        });

        builder.Property(d => d.Category)
            .IsRequired()
            .HasConversion(dc => dc.Name, dishCategoryString => DishCategory.Create(dishCategoryString).Value);

        builder.ComplexProperty(d => d.BasePrice, basePriceBuilder =>
        {
            basePriceBuilder.Property(m => m.Amount).IsRequired();
            basePriceBuilder.Property(m => m.Currency)
                .HasConversion(c => c.Code, code => Currency.FromCode(code).Value)
                .IsRequired()
                .HasMaxLength(3);
        });

        builder.ComplexProperty(d => d.NutritionalInformation, niBuilder =>
        {
            niBuilder.IsRequired();
            niBuilder.ToJson();
        });

        builder.OwnsMany(d => d.Sizes);

        builder.HasMany(d => d.Tags).WithMany();
        builder.Navigation(d => d.Tags)
            .HasField("_tags")
            .UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasMany(d => d.Images).WithOne();
        builder.Navigation(d => d.Images)
            .HasField("_images")
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
