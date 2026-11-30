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
COPY ["GoldenTable.Api/GoldenTable.Api.csproj", "GoldenTable.Api/"]
COPY ["GoldenTable.Common.Domain/GoldenTable.Common.Domain.csproj", "GoldenTable.Common.Domain/"]
COPY ["GoldenTable.Common.Presentation/GoldenTable.Common.Presentation.csproj", "GoldenTable.Common.Presentation/"]
COPY ["GoldenTable.Common.Infrastructure/GoldenTable.Common.Infrastructure.csproj", "GoldenTable.Common.Infrastructure/"]
COPY ["GoldenTable.Common.Application/GoldenTable.Common.Application.csproj", "GoldenTable.Common.Application/"]
COPY ["GoldenTable.Modules.Catalog.Domain/GoldenTable.Modules.Catalog.Domain.csproj", "GoldenTable.Modules.Catalog.Domain/"]
COPY ["GoldenTable.Modules.Catalog.Application/GoldenTable.Modules.Catalog.Application.csproj", "GoldenTable.Modules.Catalog.Application/"]
COPY ["GoldenTable.Modules.Catalog.Infrastructure/GoldenTable.Modules.Catalog.Infrastructure.csproj", "GoldenTable.Modules.Catalog.Infrastructure/"]
COPY ["GoldenTable.Modules.Catalog.IntegrationEvents/GoldenTable.Modules.Catalog.IntegrationEvents.csproj", "GoldenTable.Modules.Catalog.IntegrationEvents/"]
COPY ["GoldenTable.Modules.Catalog.Presentation/GoldenTable.Modules.Catalog.Presentation.csproj", "GoldenTable.Modules.Catalog.Presentation/"]
COPY ["GoldenTable.Modules.Orders.Domain/GoldenTable.Modules.Orders.Domain.csproj", "GoldenTable.Modules.Orders.Domain/"]
COPY ["GoldenTable.Modules.Orders.Application/GoldenTable.Modules.Orders.Application.csproj", "GoldenTable.Modules.Orders.Application/"]
COPY ["GoldenTable.Modules.Orders.Infrastructure/GoldenTable.Modules.Orders.Infrastructure.csproj", "GoldenTable.Modules.Orders.Infrastructure/"]
COPY ["GoldenTable.Modules.Orders.Presentation/GoldenTable.Modules.Orders.Presentation.csproj", "GoldenTable.Modules.Orders.Presentation/"]
RUN dotnet restore "GoldenTable.Api/GoldenTable.Api.csproj"
COPY . .
WORKDIR "/src/GoldenTable.Api"
RUN dotnet build "./GoldenTable.Api.csproj" -c "$BUILD_CONFIGURATION" -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./GoldenTable.Api.csproj" -c "$BUILD_CONFIGURATION" -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "GoldenTable.Api.dll"]
