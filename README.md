# dotnet-task-workflow-api

A clean, deterministic ASP.NET Core 8 Web API for managing task workflow items with Entity Framework Core (SQLite default), strict DTO boundaries, repository abstraction, and xUnit tests.

> **Honest scope note:** This project is a foundational fresher-level portfolio API. It makes no claims of latency benchmarks, load testing, cloud deployment, or production readiness.

## Stack

- **Backend:** .NET 8 (LTS), ASP.NET Core Web API, Swagger/OpenAPI (`Swashbuckle.AspNetCore` `6.6.2`)
- **Persistence:** EF Core `8.0.11` with SQLite default (`Data Source=tasks.db`); unverified PostgreSQL swap path documented below and in `.csproj`, `Program.cs`, `.env.example`, and `docker-compose.yml`
- **Tests:** xUnit `2.9.2` (`TaskWorkflowApi.Tests`) running against real in-memory SQLite (`DataSource=:memory:`)
- **Optional Preview UI:** React + TypeScript + Tailwind in `web-preview/` (see Bolt preview disclaimer under [Caveats & Limitations](#caveats--limitations))

## Repository Structure

```text
TaskWorkflowApi.sln
├── TaskWorkflowApi.Api/
│   ├── TaskWorkflowApi.Api.csproj
│   ├── Program.cs
│   ├── appsettings.json
│   ├── appsettings.Development.json
│   ├── Models/
│   │   └── TaskItem.cs            # TaskItem entity + TaskStatus enum
│   ├── Dtos/
│   │   └── TaskDtos.cs            # CreateTaskRequest, UpdateTaskStatusRequest, TaskResponse
│   ├── Data/
│   │   └── AppDbContext.cs        # Fluent API constraints, SQLite DateTimeOffset converter, ix_tasks_status
│   ├── Repositories/
│   │   ├── ITaskRepository.cs
│   │   └── EfTaskRepository.cs    # AsNoTracking() on reads, CancellationToken forwarding
│   └── Controllers/
│       └── TasksController.cs     # Strict DTO boundary, ProblemDetails responses
├── TaskWorkflowApi.Tests/
│   ├── TaskWorkflowApi.Tests.csproj
│   └── TasksControllerTests.cs    # Real SQLite :memory: tests + FixedTimeProvider
├── web-preview/                   # Optional Bolt-generated React preview UI with mock fallback
├── .env.example
├── .gitignore
├── docker-compose.yml             # Opt-in PostgreSQL 16 profile
└── README.md
```

## Exact Run Commands

### Backend (.NET 8 SDK required)

Run from the repository root:

```bash
# Restore NuGet packages
dotnet restore

# Build the solution
dotnet build --no-restore

# Run xUnit tests
dotnet test --no-build --verbosity normal

# Run the API (Development environment enables Swagger UI & EnsureCreatedAsync)
dotnet run --project TaskWorkflowApi.Api
```

If you want to specify a local URL explicitly:

```bash
ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=http://localhost:5000 dotnet run --project TaskWorkflowApi.Api
```

In PowerShell:

```powershell
$env:ASPNETCORE_ENVIRONMENT="Development"
$env:ASPNETCORE_URLS="http://localhost:5000"
dotnet run --project TaskWorkflowApi.Api
```

In `Development`, Swagger UI is served at `/swagger` and SQLite creates `tasks.db` automatically via `EnsureCreatedAsync()`.

> **Verification note:** In this workspace environment, only the .NET 8 **Runtime** (`8.0.17`) was installed—no .NET SDK (`dotnet --info` reported `No SDKs were found`). Run the four commands above on a machine with the .NET 8 SDK installed to restore, build, and execute the test suite.

### Optional Preview UI (`web-preview/`)

```bash
cd web-preview
npm install
npm run dev
```

To connect the preview UI to a running local API, set `VITE_API_BASE_URL` (for example `http://localhost:5000`). Leave it unset to run in explicit preview-only mock mode.

### Optional PostgreSQL Container (Swap Path Only)

```bash
docker compose --profile postgres up -d
```

See [PostgreSQL Swap Path](#postgresql-swap-path-draft--not-verified) before switching providers.

## API Endpoints

| Method | Route | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks?status=` | List tasks, optionally filtered by `Pending`, `InProgress`, or `Completed` | `200`, `400` |
| `GET` | `/api/tasks/{id}` | Fetch a single task by `Guid` | `200`, `404` |
| `POST` | `/api/tasks` | Create a new task (always starts as `Pending`) | `201`, `400` |
| `PATCH` | `/api/tasks/{id}/status` | Update a task's status | `200`, `400`, `404` |
| `DELETE` | `/api/tasks/{id}` | Delete a task by `Guid` | `204`, `404` |
| `GET` | `/health` | Basic process liveness check | `200` |

Enums are serialized and deserialized as strings via `JsonStringEnumConverter` (`Pending`, `InProgress`, `Completed`). Error responses use RFC 7807 `ProblemDetails` (`404`) and `ValidationProblemDetails` (`400`).

### Quick `curl` Examples

```bash
# Create (201 Created)
curl -i -X POST http://localhost:5000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Wire up CI workflow","description":"Add dotnet test step"}'

# List all or filter by status (200 OK)
curl "http://localhost:5000/api/tasks?status=Pending"

# Update status (200 OK / 404 Not Found / 400 Bad Request)
curl -i -X PATCH http://localhost:5000/api/tasks/<id>/status \
  -H "Content-Type: application/json" \
  -d '{"status":"InProgress"}'

# Delete (204 No Content / 404 Not Found)
curl -i -X DELETE http://localhost:5000/api/tasks/<id>
```

## Architecture Notes

1. **Strict DTO boundaries:** `TasksController` accepts `CreateTaskRequest` / `UpdateTaskStatusRequest` and returns `TaskResponse` records mapped through `TaskResponse.FromEntity(...)`. The EF Core `TaskItem` entity is never exposed directly over HTTP.
2. **Preventing silent enum default binding:** `UpdateTaskStatusRequest.Status` is `TaskStatus?` decorated with `[Required]` and `[EnumDataType]`. Sending `{}` returns `400 ValidationProblemDetails` instead of silently binding to `Pending (0)`.
3. **Read hygiene & cancellation forwarding:** `EfTaskRepository` calls `.AsNoTracking()` on `GetAllAsync` and `GetByIdAsync` (verified by `Repository_ReadsUseNoTracking`) and forwards `CancellationToken` to every async EF Core call (`ToListAsync`, `FirstOrDefaultAsync`, `AddAsync`, `SaveChangesAsync`). Tracked queries are used only for `UpdateStatusAsync` and `DeleteAsync` where entity state must change.
4. **Accurate HTTP status semantics:**
   - `POST /api/tasks` returns `201 Created` via `CreatedAtAction(nameof(GetById), ...)` with a `Location` header.
   - `GET /api/tasks` and `PATCH /api/tasks/{id}/status` return `200 OK`.
   - `DELETE /api/tasks/{id}` returns `204 No Content`.
   - Missing resources on `GET`, `PATCH`, and `DELETE` return `404 Not Found` with `ProblemDetails` (`Status`, `Title`, `Detail`).
   - Invalid payloads or whitespace-only titles return `400 Bad Request` with `ValidationProblemDetails`.
5. **Deterministic time:** `TimeProvider` is injected into both `TasksController` and `EfTaskRepository`, allowing `TasksControllerTests` to use a `FixedTimeProvider` instead of `Task.Delay` or flaky clock assertions.
6. **SQLite `DateTimeOffset` ordering converter:** EF Core 8 on SQLite cannot translate `ORDER BY` on `DateTimeOffset`. `AppDbContext` applies a SQLite-only UTC ISO-8601 (`"O"`) `ValueConverter<DateTimeOffset, string>` so `OrderByDescending(t => t.CreatedAtUtc).ThenBy(t => t.Id)` executes on the database without changing PostgreSQL mapping.
7. **Real SQLite test harness:** `TaskWorkflowApi.Tests` opens an in-memory `SqliteConnection("DataSource=:memory:")` rather than EF Core's InMemory provider so table constraints, `ix_tasks_status`, and value converters execute.
8. **Namespace hygiene:** `TaskWorkflowApi.Api.Models.TaskStatus` is explicitly aliased (`using TaskStatus = TaskWorkflowApi.Api.Models.TaskStatus;`) in files where implicit `System.Threading.Tasks` is in scope to prevent `CS0104` ambiguity.

## Test Coverage

`TaskWorkflowApi.Tests/TasksControllerTests.cs` covers:

- Creating a task (`201 Created`, trimmed fields, forced `Pending` status, deterministic timestamps)
- Rejecting whitespace-only titles (`400 ValidationProblemDetails`)
- Listing all tasks ordered newest-first (`CreatedAtUtc` descending)
- Filtering by status:
  - `GetAll_FiltersByStatus_AndReturnsOrderedDtos`
  - `GetAll_FiltersByEachStatus_ReturnsOnlyMatchingTasks` (`[Theory]` for `Pending`, `InProgress`, `Completed`)
  - `GetAll_WithStatusWithNoMatchingTasks_ReturnsEmptyOkList`
- `404 Not Found` with `ProblemDetails` (`Status`, `Title`, `Detail`) on:
  - `GetById_WhenMissing_ReturnsNotFoundProblemDetails`
  - `UpdateStatus_WhenMissing_ReturnsNotFoundProblemDetails`
  - `Delete_WhenMissing_ReturnsNotFoundProblemDetails`
- Updating status and `UpdatedAtUtc` (`200 OK`) and rejecting omitted `status` (`400 ValidationProblemDetails`)
- Deleting an existing task (`204 No Content`) and confirming subsequent `GET` returns `404`
- Verifying `EfTaskRepository` read paths use `AsNoTracking()` (`Repository_ReadsUseNoTracking`)
- Verifying `EfTaskRepository` read paths forward `CancellationToken` (`Repository_ReadsForwardCancellationToken`)

## Caveats & Limitations

- **Bolt preview disclaimer:** The `web-preview/` folder is an optional Bolt-generated React + Tailwind UI meant for inspecting API payloads. When `VITE_API_BASE_URL` is unset or the local .NET API is unreachable, `web-preview/src/api/taskClient.ts` falls back to `mockStore.ts` (in-memory seed data). Changes made in mock mode are browser-session only and do not hit SQLite or ASP.NET Core.
- **No authentication or authorization:** There is no JWT/OIDC authentication, user ownership, or RBAC. Every endpoint is publicly accessible to any caller allowed by CORS.
- **No pagination, search, or sorting parameters:** `GET /api/tasks` returns all matching rows in a single array. Large datasets are not bounded by `page`/`pageSize` or cursor pagination, and there is no `totalCount` envelope.
- **`EnsureCreated()` vs EF Core migrations:** `Program.cs` calls `dbContext.Database.EnsureCreatedAsync()` in `Development` only. `EnsureCreated()` does **not** create `__EFMigrationsHistory` and cannot evolve an existing database schema when entities change. Replace it with EF Core migrations (`dotnet ef migrations add` / `dotnet ef database update`) before deploying to shared or production environments.
- **SQLite vs PostgreSQL differences:**
  - `AppDbContext` applies a SQLite-only ISO-8601 string `ValueConverter` for `DateTimeOffset` so `ORDER BY` translates in EF Core 8. PostgreSQL uses native `timestamptz` columns instead.
  - String collation, case sensitivity, concurrent write locking, and index behavior differ between SQLite and PostgreSQL.
  - The `Npgsql.EntityFrameworkCore.PostgreSQL` package reference in `TaskWorkflowApi.Api.csproj` and `UseNpgsql(...)` in `Program.cs` are commented out and **not tested** in this repo.
  - No optimistic concurrency token (`RowVersion` / `xmin`) is configured.
- **No workflow state transition guards:** Tasks can move freely between `Pending`, `InProgress`, and `Completed` (including `Completed -> Pending`).
- **No production operations setup:** Rate limiting, distributed caching, OpenTelemetry tracing/metrics, an API `Dockerfile`, and CI/CD workflows are not included.

## PostgreSQL Swap Path (Draft — Not Verified)

1. Start the optional container: `docker compose --profile postgres up -d`
2. Uncomment `Npgsql.EntityFrameworkCore.PostgreSQL` in `TaskWorkflowApi.Api/TaskWorkflowApi.Api.csproj`.
3. Switch `options.UseSqlite(...)` to `options.UseNpgsql(...)` in `TaskWorkflowApi.Api/Program.cs`.
4. Set `ConnectionStrings__DefaultConnection` using the template in `.env.example`.
5. Replace `EnsureCreatedAsync()` with EF Core migrations and run parity tests against PostgreSQL.

## Suggested Next Steps

- Run `dotnet restore`, `dotnet build`, and `dotnet test` in an environment with the .NET 8 SDK installed
- Add EF Core initial migration and switch startup strategy cleanly
- Introduce explicit state transition validation (`Pending -> InProgress -> Completed`)
- Add offset or cursor pagination on `GET /api/tasks`
- Add `WebApplicationFactory<Program>` HTTP integration tests and a GitHub Actions workflow running `dotnet test`
