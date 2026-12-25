import { AlertTriangle, CheckCircle2, Database, FolderTree, Layers, ShieldAlert } from 'lucide-react';

const ENDPOINTS = [
  {
    method: 'GET',
    path: '/api/tasks?status=',
    summary: 'Returns TaskResponse[] ordered newest-first. Optional status query filter.',
    codes: '200 · 400',
    badge: 'text-sky-300 bg-secondary/15 border-secondary/30',
  },
  {
    method: 'GET',
    path: '/api/tasks/{id}',
    summary: 'Fetches a single task by Guid using AsNoTracking(). ProblemDetails on 404.',
    codes: '200 · 404',
    badge: 'text-sky-300 bg-secondary/15 border-secondary/30',
  },
  {
    method: 'POST',
    path: '/api/tasks',
    summary: 'Validates CreateTaskRequest, trims text, persists Pending task, returns CreatedAtAction.',
    codes: '201 · 400',
    badge: 'text-emerald-300 bg-success/15 border-success/30',
  },
  {
    method: 'PATCH',
    path: '/api/tasks/{id}/status',
    summary: 'Updates Status via nullable [Required] UpdateTaskStatusRequest and stamps UpdatedAtUtc.',
    codes: '200 · 400 · 404',
    badge: 'text-amber-300 bg-warning/15 border-warning/30',
  },
  {
    method: 'DELETE',
    path: '/api/tasks/{id}',
    summary: 'Removes task by Guid; returns 204 No Content or 404 ProblemDetails.',
    codes: '204 · 404',
    badge: 'text-red-300 bg-danger/15 border-danger/30',
  },
];

const OUT_OF_SCOPE = [
  {
    title: 'Authentication / Authorization / RBAC',
    detail: 'No JWT/OIDC bearer validation, user identity, or role policies.',
  },
  {
    title: 'Pagination, sorting & search',
    detail: 'GET /api/tasks returns all matching rows ordered by CreatedAtUtc descending.',
  },
  {
    title: 'Workflow state transition guards',
    detail: 'Transitions such as Completed → Pending are currently allowed in v1.',
  },
  {
    title: 'EF Core migrations',
    detail: 'Development startup calls EnsureCreatedAsync() for SQLite convenience only.',
  },
  {
    title: 'SQLite-to-PostgreSQL parity',
    detail: 'Npgsql swap is documented; schema, collation, and concurrency parity are not yet verified.',
  },
];

const REPO_TREE = [
  'TaskWorkflowApi.sln',
  'TaskWorkflowApi.Api/TaskWorkflowApi.Api.csproj',
  'TaskWorkflowApi.Api/Program.cs',
  'TaskWorkflowApi.Api/appsettings.json',
  'TaskWorkflowApi.Api/appsettings.Development.json',
  'TaskWorkflowApi.Api/Models/TaskItem.cs',
  'TaskWorkflowApi.Api/Dtos/TaskDtos.cs',
  'TaskWorkflowApi.Api/Data/AppDbContext.cs',
  'TaskWorkflowApi.Api/Repositories/ITaskRepository.cs',
  'TaskWorkflowApi.Api/Repositories/EfTaskRepository.cs',
  'TaskWorkflowApi.Api/Controllers/TasksController.cs',
  'TaskWorkflowApi.Tests/TaskWorkflowApi.Tests.csproj',
  'TaskWorkflowApi.Tests/TasksControllerTests.cs',
  '.env.example · .gitignore · docker-compose.yml · README.md',
  'web-preview/ (optional React + Tailwind preview UI)',
];

const GUARANTEES = [
  'Strict DTO boundary — EF Core TaskItem never leaves controllers.',
  'Nullable [Required] TaskStatus? blocks silent default binding to Pending (0).',
  'AsNoTracking() on read paths + CancellationToken forwarded to every async EF call.',
  'TimeProvider injected for deterministic UTC timestamps in tests.',
  'SQLite :memory: xUnit harness validates constraints, index, and ISO-8601 DateTimeOffset converter.',
  'Zero invented latency benchmarks, load stats, or cloud deployment claims.',
];

export function ApiAndRepoView() {
  return (
    <div className="space-y-6 animate-slide-up">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Contract Table */}
        <section className="rounded-2xl border border-borderline bg-surface p-6 shadow-card lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">v1 REST API Contract</h2>
              <p className="text-xs text-muted">
                Enums serialized via <code className="font-mono text-white">JsonStringEnumConverter</code>
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            {ENDPOINTS.map((ep) => (
              <div
                key={`${ep.method}-${ep.path}`}
                className="rounded-xl border border-borderline bg-canvas/80 p-3.5 transition hover:border-neutral-600"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${ep.badge}`}
                    >
                      {ep.method}
                    </span>
                    <code className="font-mono text-xs text-white sm:text-sm">{ep.path}</code>
                  </div>
                  <span className="font-mono text-[11px] text-muted">{ep.codes}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">{ep.summary}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Out of Scope */}
        <section className="rounded-2xl border border-warning/30 bg-surface p-6 shadow-card lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-warning/30 bg-warning/10 text-amber-300">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Explicitly Out of Scope (v1)</h2>
              <p className="text-xs text-muted">Documented verbatim in README.md</p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {OUT_OF_SCOPE.map((item) => (
              <div
                key={item.title}
                className="flex gap-3 rounded-xl border border-borderline bg-canvas/70 p-3.5"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="text-sm font-medium text-white">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Repo Layout */}
        <section className="rounded-2xl border border-borderline bg-surface p-6 shadow-card lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-secondary/30 bg-secondary/10 text-sky-300">
              <FolderTree className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Scaffolded File Map</h2>
              <p className="text-xs text-muted">Deterministic first ~70% repository layout</p>
            </div>
          </div>

          <ul className="mt-4 space-y-1.5 rounded-xl border border-borderline bg-canvas p-4 font-mono text-xs text-neutral-300">
            {REPO_TREE.map((line) => (
              <li key={line} className="truncate leading-6">
                <span className="mr-2 text-primary/70">├─</span>
                {line}
              </li>
            ))}
          </ul>
        </section>

        {/* Engineering Guarantees */}
        <section className="rounded-2xl border border-borderline bg-surface p-6 shadow-card lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-success/30 bg-success/10 text-emerald-300">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Interview-Defensible Decisions</h2>
              <p className="text-xs text-muted">Grounded implementation details, zero hype</p>
            </div>
          </div>

          <ul className="mt-4 space-y-3">
            {GUARANTEES.map((g) => (
              <li
                key={g}
                className="flex items-start gap-2.5 rounded-xl border border-borderline bg-canvas/70 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{g}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 font-mono text-[11px] text-purple-200">
            $ dotnet restore && dotnet test && dotnet run --project TaskWorkflowApi.Api
          </div>
        </section>
      </div>
    </div>
  );
}
