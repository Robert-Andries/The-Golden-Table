FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 8080
EXPOSE 8081

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
# Restore needs Directory.Build.props (it sets TargetFramework) and every project the API
# references, directly or transitively. Add new module projects here.
COPY ["Directory.Build.props", "./"]
COPY ["src/API/GoldenTable.Api/GoldenTable.Api.csproj", "src/API/GoldenTable.Api/"]
COPY ["src/Common/GoldenTable.Common.Domain/GoldenTable.Common.Domain.csproj", "src/Common/GoldenTable.Common.Domain/"]
COPY ["src/Common/GoldenTable.Common.Presentation/GoldenTable.Common.Presentation.csproj", "src/Common/GoldenTable.Common.Presentation/"]
COPY ["src/Common/GoldenTable.Common.Infrastructure/GoldenTable.Common.Infrastructure.csproj", "src/Common/GoldenTable.Common.Infrastructure/"]
COPY ["src/Common/GoldenTable.Common.Application/GoldenTable.Common.Application.csproj", "src/Common/GoldenTable.Common.Application/"]
COPY ["src/Modules/Catalog/GoldenTable.Modules.Catalog.Domain/GoldenTable.Modules.Catalog.Domain.csproj", "src/Modules/Catalog/GoldenTable.Modules.Catalog.Domain/"]
COPY ["src/Modules/Catalog/GoldenTable.Modules.Catalog.Application/GoldenTable.Modules.Catalog.Application.csproj", "src/Modules/Catalog/GoldenTable.Modules.Catalog.Application/"]
COPY ["src/Modules/Catalog/GoldenTable.Modules.Catalog.Infrastructure/GoldenTable.Modules.Catalog.Infrastructure.csproj", "src/Modules/Catalog/GoldenTable.Modules.Catalog.Infrastructure/"]
COPY ["src/Modules/Catalog/GoldenTable.Modules.Catalog.IntegrationEvents/GoldenTable.Modules.Catalog.IntegrationEvents.csproj", "src/Modules/Catalog/GoldenTable.Modules.Catalog.IntegrationEvents/"]
COPY ["src/Modules/Catalog/GoldenTable.Modules.Catalog.Presentation/GoldenTable.Modules.Catalog.Presentation.csproj", "src/Modules/Catalog/GoldenTable.Modules.Catalog.Presentation/"]
COPY ["src/Modules/Orders/GoldenTable.Modules.Orders.Domain/GoldenTable.Modules.Orders.Domain.csproj", "src/Modules/Orders/GoldenTable.Modules.Orders.Domain/"]
COPY ["src/Modules/Orders/GoldenTable.Modules.Orders.Application/GoldenTable.Modules.Orders.Application.csproj", "src/Modules/Orders/GoldenTable.Modules.Orders.Application/"]
COPY ["src/Modules/Orders/GoldenTable.Modules.Orders.Infrastructure/GoldenTable.Modules.Orders.Infrastructure.csproj", "src/Modules/Orders/GoldenTable.Modules.Orders.Infrastructure/"]
COPY ["src/Modules/Orders/GoldenTable.Modules.Orders.Presentation/GoldenTable.Modules.Orders.Presentation.csproj", "src/Modules/Orders/GoldenTable.Modules.Orders.Presentation/"]
RUN dotnet restore "src/API/GoldenTable.Api/GoldenTable.Api.csproj"
COPY . .
WORKDIR "/src/src/API/GoldenTable.Api"
RUN dotnet build "./GoldenTable.Api.csproj" -c "$BUILD_CONFIGURATION" -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./GoldenTable.Api.csproj" -c "$BUILD_CONFIGURATION" -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "GoldenTable.Api.dll"]
