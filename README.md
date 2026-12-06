# The Golden Table

![.NET 10](https://img.shields.io/badge/.NET-10-512BD4)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
[![Backend CI](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/frontend-ci.yml)

[![Quality gate status](https://sonarcloud.io/api/project_badges/measure?project=Robert-Andries_The-Golden-Table&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=Robert-Andries_The-Golden-Table)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=Robert-Andries_The-Golden-Table&metric=coverage)](https://sonarcloud.io/summary/new_code?id=Robert-Andries_The-Golden-Table)
[![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=Robert-Andries_The-Golden-Table&metric=reliability_rating)](https://sonarcloud.io/summary/new_code?id=Robert-Andries_The-Golden-Table)
[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=Robert-Andries_The-Golden-Table&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=Robert-Andries_The-Golden-Table)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=Robert-Andries_The-Golden-Table&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=Robert-Andries_The-Golden-Table)

A full-stack restaurant ordering app built as a **modular monolith** in .NET 10 with a React 19 frontend.
Customers browse the menu and order; staff manage dishes and move orders through their lifecycle.

The project goes beyond CRUD into what production systems need: reliable messaging between modules,
concurrency control, idempotent APIs, rules enforced in the domain, observability and a CI pipeline with quality
gates.

| Shop | Admin dashboard | Order management |
|---|---|---|
| ![Shop](docs/images/user-shop.png) | ![Admin dashboard](docs/images/admin-edit-dish.png) | ![Order management](docs/images/admin-orders.png) |

| Grafana (Loki logs) | Keycloak (permissions) |
|---|---|
| ![Grafana](docs/images/grafana-loki.png) | ![Keycloak](docs/images/keycloak.png) |

## Features

- **Menu catalog**: dishes with prices, sizes, tags, images and nutritional information.
- **Ordering**: customers add dishes to a cart, place orders, follow them, change items or the delivery address and request a cancellation.
- **Staff dashboard**: staff create and edit dishes, tags and images, and move orders through their statuses.
- **Authentication and roles**: sign-in and role-based permissions through Keycloak.

## Tech Stack

**Backend**
- .NET 10, ASP.NET Core Minimal APIs
- EF Core with PostgreSQL (Npgsql)
- Redis (distributed cache)
- MediatR, FluentValidation, MassTransit, Quartz
- Serilog, Swagger (Swashbuckle), health checks for PostgreSQL and Redis
- JWT authentication against Keycloak

**Frontend**
- React 19, TypeScript, Vite
- TanStack Query, React Router
- keycloak-js

**Testing**
- Backend: xUnit, FluentAssertions, Bogus, NetArchTest, Testcontainers (PostgreSQL, Redis)
- Frontend: Vitest, Testing Library, jsdom

**Infrastructure**
- Docker and Docker Compose (PostgreSQL 17, Redis, Keycloak, the API)
- GitHub Actions, SonarQube Cloud, Snyk

## Architecture

```mermaid
flowchart LR
    SPA["React 19 SPA<br/>TypeScript · TanStack Query"]
    KC["Keycloak<br/>OIDC · roles"]

    subgraph API["GoldenTable.Api (one deployable)"]
        direction TB
        CAT["Catalog module<br/>dishes · tags · images"]
        ORD["Orders module<br/>orders · dish copies"]
        BUS{{"MassTransit<br/>in-memory bus"}}
        CAT -- "outbox → integration events" --> BUS
        BUS -- "inbox (idempotent)" --> ORD
    end

    PG[("PostgreSQL<br/>schema per module")]
    RD[("Redis<br/>cache")]

    subgraph OBS["Observability"]
        direction TB
        TEMPO["Tempo · traces"]
        LOKI["Loki · logs"]
        PROM["Prometheus · metrics"]
        GRAF["Grafana"]
        TEMPO --> GRAF
        LOKI --> GRAF
        PROM --> GRAF
    end

    SPA -- "JWT" --> API
    SPA -. "sign-in" .-> KC
    API -. "validates tokens" .-> KC
    API --> PG
    API --> RD
    API -- "OpenTelemetry (OTLP)" --> OBS
```

- **Modules don't share a database or a domain model.** Catalog owns dishes; Orders keeps its own copy of the dish
  data it needs, updated through integration events (`DishCreated`, `DishUpdatedPrice`, `DishUpdatedSizes`, …).
- **Boundaries are checked by tests.** NetArchTest architecture tests fail the build if a module references
  another module's internals.

### Order lifecycle

Allowed transitions are defined once in the `Order` aggregate; any other transition is rejected.

```mermaid
stateDiagram-v2
    [*] --> Placed
    Placed --> Confirmed
    Placed --> Rejected
    Placed --> Cancelled
    Confirmed --> Preparing
    Confirmed --> Cancelled
    Preparing --> Sent
    Preparing --> Cancelled
    Sent --> [*]
    Rejected --> [*]
    Cancelled --> [*]
```

## Engineering Highlights

**Events between modules survive processing failures (Outbox/Inbox)**
Integration events are written to an outbox table in the same transaction as the change that raised them, so an
event is stored only if the change is. Quartz background jobs publish them. On the receiving side, an inbox records
handled messages, so a redelivered event is skipped. Failed messages are retried up to a configurable limit; those
that exhaust their retries are kept with their error for inspection.

**Conflicting order edits are rejected (optimistic concurrency)**
`Order` carries a version token. If a customer edits an order while staff change its status, the write based on an
outdated version gets **409 Conflict** instead of silently overwriting the newer one. Integration tests run the two
writes concurrently.

**Safe retries on create (idempotency)**
Creating an order or a dish accepts an `Idempotency-Key` header, following the IETF draft:
- the same key with the same payload returns the original result, so a double-click or a client retry gets the
  first order back instead of a second one;
- the same key with a *different* payload is refused with **422**;
- a unique database index backs the check, so concurrent retries with the same key are handled by the database,
  not only by application code.

The frontend keeps the key for the cart until the order succeeds.

**Rules live in the domain**
Business rules are enforced inside the aggregates, and every endpoint goes through them. Example: a dish's base
price and its size adjustments are validated together in `Dish.UpdatePricing`. A change that would give a size a
negative price is rejected, including when the base price is lowered later.

**Authentication and authorization with Keycloak**
OIDC sign-in in the SPA, JWT validation in the API, and fine-grained permissions (`orders:create`,
`orders:change-status`, `dishes:edit`, …) mapped from Keycloak client roles. The API enforces the permissions; the
UI mirrors them and shows only the actions the user may perform.
**Requests are traceable end to end**
OpenTelemetry exports traces to Tempo, logs to Loki and metrics to Prometheus, all visible in Grafana. One request
can be followed from the endpoint down to its SQL queries.

**Testing**

| Suite | Tests |
|---|---|
| Backend unit | 230 |
| Backend integration (Testcontainers: PostgreSQL + Redis) | 223 |
| Architecture (module boundaries, layer rules) | 72 |
| Frontend (Vitest + Testing Library) | 285 |

**CI and code quality**
Separate backend and frontend pipelines on GitHub Actions. Each pull request runs the build, tests with coverage,
SonarQube Cloud quality gates, Snyk dependency scanning and CodeQL. `main` and `development` are protected: changes
go through pull requests and must pass the required checks.

## Getting Started

### Prerequisites
- .NET 10 SDK
- Node.js 24 and npm
- Docker Desktop
- An IDE (Visual Studio, JetBrains Rider or VS Code)

### 1. Clone the repository

```bash
git clone https://github.com/Robert-Andries/The-Golden-Table.git
cd The-Golden-Table
```

### 2. Start the backend

The compose file in `GoldenTable.Backend` starts the API, PostgreSQL, Redis, Keycloak and the observability services.

```bash
cd GoldenTable.Backend
docker compose up -d --build
```

| Service    | Address                  |
|------------|--------------------------|
| API        | http://localhost:5000    |
| Swagger UI | http://localhost:5000/swagger |
| Keycloak   | http://localhost:18080 (admin / admin) |
| PostgreSQL | localhost:5432 (postgres / postgres, database `goldentable`) |
| Redis      | localhost:6379           |
| Prometheus | http://localhost:9090    |
| Grafana    | http://localhost:3000 (admin / admin) |

The API sends HTTP, .NET runtime and PostgreSQL client metrics to Prometheus over OTLP every 15 seconds. After opening Swagger, run `sum(http_server_request_duration_seconds_count{job="GoldenTable.Api"})` in Prometheus or in Grafana Explore with the Prometheus data source to see how many HTTP requests the API has handled.

Prometheus stores its data in `GoldenTable.Backend/.containers/prometheus`. On native Linux, give the Prometheus container user write access to this directory before starting Compose.

The API must run with `ASPNETCORE_ENVIRONMENT=Development`: the connection strings and Keycloak settings are in `appsettings.Development.json` (they use the container host names), and CORS for the frontend, Swagger and the automatic migrations are only turned on in Development. Visual Studio and Rider set this when they run the compose project.

Database migrations are applied automatically when the API starts, so no manual migration step is needed.

### 3. Set up Keycloak

The realm is not imported automatically. Open the Keycloak admin console at http://localhost:18080, sign in as `admin` / `admin` and create a realm from `GoldenTable.Backend/realm-export.json`. It contains the `goldentable` realm with two clients:

- `goldentable-public-client`, used by the frontend to sign users in
- `goldentable-confidential-client`, whose roles the API checks

Then create users in the realm and give them the roles they need (customer or admin is enough).

### 4. Start the frontend

```bash
cd GoldenTable.Frontend
cp .env.example .env
npm ci
npm run dev
```

The app runs at http://localhost:5173. The values in `.env.example` match the default ports above.

## Testing

Backend (the integration tests need Docker running, because they start PostgreSQL and Redis with Testcontainers):

```bash
dotnet test GoldenTable.Backend/GoldenTable.sln
```

Frontend:

```bash
cd GoldenTable.Frontend
npm test
```

## Repository Layout

```
.github/workflows/      CI pipelines (backend-ci.yml, frontend-ci.yml)
GoldenTable.Backend/    .NET solution (GoldenTable.sln), compose.yaml, Keycloak realm export
GoldenTable.Frontend/   React single-page application
```

## Backend Architecture

The backend is a **Modular Monolith**: it is deployed as one API (`GoldenTable.Api`), but the code is split into modules with strict logical boundaries, so a module could later be extracted into its own service. Each module is built with Clean Architecture and Domain-Driven Design.

Current modules:

- **Catalog**: dishes, tags, images and nutritional information.
- **Orders**: orders, plus its own copy of the dish data it needs to take orders.

Each module is made of these projects:

- **Domain** (`GoldenTable.Modules.[Name].Domain`): entities, value objects and domain events. It depends on no other layer.
- **Application** (`GoldenTable.Modules.[Name].Application`): use cases implemented with CQRS through MediatR: commands, queries, FluentValidation validators and event handlers.
- **Infrastructure** (`GoldenTable.Modules.[Name].Infrastructure`): EF Core persistence for PostgreSQL (each module has its own schema and migrations), repositories and the module's outbox and inbox.
- **Presentation** (`GoldenTable.Modules.[Name].Presentation`): Minimal API endpoints for the module.
- **IntegrationEvents** (`GoldenTable.Modules.[Name].IntegrationEvents`): the public events other modules can consume. This is the only project another module may reference.
- **Tests** (`GoldenTable.Modules.[Name].Tests.UnitTests`, `.IntegrationTests`, `.ArchitectureTests`).

Code shared by all modules lives in `GoldenTable.Common.*` (Domain, Application, Infrastructure, Presentation).

### Communication between modules

Modules never touch each other's database or domain. They exchange integration events through **MassTransit**, currently with its **in-memory transport**. Delivery is made reliable with the **Outbox** and **Inbox** patterns: events are saved in the same transaction as the change that raised them and are processed by **Quartz** background jobs, which retry failures and skip messages that were already handled. The intervals, batch sizes and retry counts are set per module in `appsettings.json` (`Catalog` and `Orders` sections).

## CI Pipelines

There are two GitHub Actions workflows. Each runs on pushes and pull requests to `main` and `development`, only when files in its part of the repository change, and can also be started by hand.

**Backend** (`.github/workflows/backend-ci.yml`):
- Builds the solution in Release configuration. Warnings are treated as errors and the Sonar analyzers run during the build (see `Directory.Build.props`).
- Runs all unit, integration and architecture tests and collects code coverage.
- Sends the results to SonarQube Cloud.
- Scans the NuGet dependencies with Snyk and fails on vulnerabilities of medium severity or higher.

**Frontend** (`.github/workflows/frontend-ci.yml`):
- Installs dependencies, runs the tests and builds the app.
- Runs the tests with coverage and sends the results to a separate SonarQube Cloud project.

SonarQube Cloud and Snyk are skipped for pull requests from forks, because those runs have no access to the secrets.

## How this was built

The backend architecture builds on Milan Jovanović's Modular Monolith course. I adapted it to the restaurant domain and implemented the React frontend, Keycloak authentication and authorization, database work, idempotency, optimistic concurrency, observability and the CI pipelines.
