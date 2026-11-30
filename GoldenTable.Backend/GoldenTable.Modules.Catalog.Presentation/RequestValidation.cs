using Microsoft.Extensions.DependencyInjection;

namespace GoldenTable.Modules.Catalog.Presentation;

public static class RequestValidation
{
    /// <summary>
    ///     Validates the data annotations (e.g. [Required]) on this module's endpoint requests and answers 400
    ///     with the failures before the endpoint runs.
    /// </summary>
    /// <remarks>
    ///     The validation source generator only sees the request types of the project it compiles, and it registers
    ///     them by intercepting an AddValidation call in that same project. So this call has to stay here, not in
    ///     the Api or a shared project.
    /// </remarks>
    public static IServiceCollection AddCatalogRequestValidation(this IServiceCollection services) =>
        services.AddValidation();
}
