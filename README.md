# The Golden Table

![.NET 10](https://img.shields.io/badge/.NET-10-512BD4)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
[![Backend CI](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/Robert-Andries/The-Golden-Table/actions/workflows/frontend-ci.yml)
[![Backend quality gate](https://sonarcloud.io/api/project_badges/measure?project=Robert-Andries_The-Golden-Table&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=Robert-Andries_The-Golden-Table)
[![Backend coverage](https://sonarcloud.io/api/project_badges/measure?project=Robert-Andries_The-Golden-Table&metric=coverage)](https://sonarcloud.io/summary/new_code?id=Robert-Andries_The-Golden-Table)

A full-stack restaurant ordering app: a .NET 10 **modular monolith** with a React 19 frontend.
Customers browse the menu and place orders. Staff manage the dishes and move each order from placed to sent.

| Shop | Admin dashboard | Order management |
|---|---|---|
| ![Shop page with the list of dishes](docs/images/user-shop.png) | ![Admin dashboard with edit and delete buttons for each dish](docs/images/admin-dashboard.png) | ![Order list filtered by status](docs/images/admin-orders.png) |

**Contents:** [Features](#features) · [Tech stack](#tech-stack) · [Architecture](#architecture) · [Engineering highlights](#engineering-highlights) · [Getting started](#getting-started) · [Testing](#testing) · [CI](#ci)

## Features

- **Menu:** dishes with prices, sizes, tags, images and nutritional information.
- **Orders:** customers fill a cart, place an order and follow its status. If the order status is *Placed* or *Confirmed*, they can change its items or address, or ask to cancel it.
- **Staff dashboard:** staff manage dishes, tags and images, and update order statuses.
- **Accounts:** sign-in and role-based permissions through Keycloak.

## Tech Stack

| Area | Technologies |
|---|---|
| Backend | .NET 10, ASP.NET Core Minimal APIs, EF Core, MediatR, FluentValidation, MassTransit, Quartz |
| Frontend | React 19, TypeScript, Vite, TanStack Query, React Router |
| Data | PostgreSQL 17, Redis |
| Authentication | Keycloak (OpenID Connect, JWT) |
| Observability | OpenTelemetry, Serilog, Grafana, Tempo, Loki, Prometheus |
| Testing | xUnit, FluentAssertions, Testcontainers, NetArchTest, Vitest, Testing Library |
| DevOps | Docker Compose, GitHub Actions, SonarQube Cloud, Snyk, CodeQL |

## Architecture

The backend is deployed as one API, but its code is split into two modules:

- **Catalog** owns dishes, tags, images and nutritional information.
- **Orders** owns orders, plus its own copy of the dish data it needs to price them.

```mermaid
flowchart LR
    SPA["React 19 SPA"]
    KC["Keycloak"]

    subgraph API["GoldenTable.Api (one deployable)"]
        direction TB
        CAT["Catalog module"]
        BUS{{"MassTransit<br/>in-memory bus"}}
        ORD["Orders module"]
        CAT -- "outbox" --> BUS
        BUS -- "inbox" --> ORD
    end

    PG[("PostgreSQL<br/>one schema per module")]
    RD[("Redis<br/>cache")]
    OBS["Tempo · Loki · Prometheus<br/>viewed in Grafana"]

    SPA -. "sign-in" .-> KC
    SPA -- "requests with JWT" --> API
    API -. "validates tokens" .-> KC
    API --> PG
    API --> RD
    API -- "OpenTelemetry" --> OBS
```

### Module boundaries

The modules share one PostgreSQL database, but each has its own schema and migrations and never reads the other's tables.
They communicate only through integration events such as `DishCreated` or `DishUpdatedPrice`.

Both modules have the same four layers. Catalog also has a project for the events it publishes:

| Project | Contains |
|---|---|
| `Domain` | Entities, value objects, domain events and business rules |
| `Application` | Commands, queries and event handlers (CQRS with MediatR) |
| `Infrastructure` | EF Core persistence, repositories, caching, outbox and inbox jobs |
| `Presentation` | Minimal API endpoints |
| `IntegrationEvents` | The public events other modules may use |

Architecture tests check the direction of the dependencies between layers and that Orders does not depend on Catalog's internal projects.

### Order lifecycle

The `Order` aggregate defines the allowed status changes and rejects all others.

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

### Messaging between modules: outbox and inbox

When a dish changes, the change and its domain event are saved in the same transaction, so neither exists without the other.
A background job then publishes the matching integration event. Orders stores it in an inbox before handling it and skips events it has already handled.

Failed messages are retried up to a configurable limit. After that, they are kept together with their error so they can be inspected.

### No silent overwrites: optimistic concurrency

Every order has a version number, and each edit says which version it is based on.
If staff confirm an order while a customer is still editing the old version, the customer gets **409 Conflict** instead of overwriting the newer state.

### Safe retries: idempotency

Creating an order or a dish requires an `Idempotency-Key` header containing a UUID:

| Request | Result |
|---|---|
| Same key, same data | Returns the original result, without creating a duplicate |
| Same key, different data | **422 Unprocessable Entity** |

A unique database index also covers identical requests that arrive at the same time.
The frontend keeps the same key until the order succeeds, so a double-click or a lost response does not create a second order.

### Business rules in the domain

Rules live in the aggregates, not in the endpoints. For example, a dish's base price and sizes are validated together, so lowering the base price can never leave a size with a negative price.

### Permissions

The API checks fine-grained permissions such as `orders:create` or `dishes:edit`, which come from Keycloak client roles.
The UI uses the same permissions to show only the actions a user may perform.

![Keycloak client roles used as permissions](docs/images/keycloak.png)

### Observability

OpenTelemetry sends traces to Tempo, logs to Loki and metrics to Prometheus. All three can be explored in Grafana, and a request can be traced from the endpoint to its SQL queries.

| Logs in Loki | Traces in Tempo |
|---|---|
| ![Application logs in Grafana Loki](docs/images/grafana-loki.png) | ![List of traces in Grafana Tempo](docs/images/tempo.png) |

## Getting Started

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), [Node.js 24](https://nodejs.org/) and Git.
The [.NET 10 SDK](https://dotnet.microsoft.com/download) is needed only to run the backend tests or work on the backend.

### 1. Clone the repository

```bash
git clone https://github.com/Robert-Andries/The-Golden-Table.git
cd The-Golden-Table
```

### 2. Start the backend

```bash
cd GoldenTable.Backend
docker compose up -d --build
```

This starts the API and all the services it needs. Database migrations are applied automatically.

| Service | Address | Local sign-in |
|---|---|---|
| API (Swagger) | http://localhost:5000/swagger | |
| Keycloak | http://localhost:18080 | `admin` / `admin` |
| Grafana | http://localhost:3000 | `admin` / `admin` |
| Prometheus | http://localhost:9090 | |
| PostgreSQL | `localhost:5432`, database `goldentable` | `postgres` / `postgres` |
| Redis | `localhost:6379` | |

These credentials are for local development only.

> **Linux:** Prometheus stores its data in `GoldenTable.Backend/.containers/prometheus`. Give the container's user write access to that folder before starting Compose.

### 3. Import the Keycloak realm

This is needed only the first time:

1. Open http://localhost:18080 and sign in as `admin` / `admin`.
2. Create a new realm and select `GoldenTable.Backend/realm-export.json` as its resource file.

The import creates the `goldentable` realm, with its clients and roles but no users.

### 4. Start the frontend

From the root of the repository:

```bash
cd GoldenTable.Frontend
cp .env.example .env
npm ci
npm run dev
```

Open http://localhost:5173 and register an account. New accounts get the `customer` role automatically.

### 5. Create an admin (optional)

To use the staff dashboard, open your user in the Keycloak console, in the `goldentable` realm. Under **Role mapping**, assign the client role `admin` from `goldentable-confidential-client`.
Then sign out of the app and sign in again.

The menu starts empty, so add the first dishes from the dashboard.

## Testing

| Suite | Tests |
|---|---|
| Backend unit | 215 |
| Backend integration (real PostgreSQL and Redis) | 223 |
| Backend architecture | 72 |
| Frontend | 290 |

Run the backend tests from the root of the repository. Docker must be running, because the integration tests start their own containers.

```bash
dotnet test GoldenTable.Backend/GoldenTable.sln
```

Run the frontend tests:

```bash
cd GoldenTable.Frontend
npm ci
npm test
```

## CI

GitHub Actions runs a separate pipeline for each half of the app, on pushes and pull requests to `main` and `development` that change its files.

- **Backend:** builds with warnings treated as errors, runs all the tests, and scans the NuGet packages with Snyk.
- **Frontend:** type-checks, tests and builds the app.

Both send their code and test coverage to SonarQube Cloud. CodeQL scans the code for security problems.

## Repository Layout

```text
.github/workflows/      CI pipelines
docs/images/            Images used in this README
GoldenTable.Backend/    .NET solution, Docker Compose file and Keycloak realm
  src/API/              API host
  src/Common/           Code shared by the modules
  src/Modules/          Catalog and Orders, each with its own tests
  observability/        Grafana, Loki, Tempo and Prometheus configuration
GoldenTable.Frontend/   React app
```
