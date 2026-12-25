import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  Check,
  Code2,
  Copy,
  Database,
  LayoutDashboard,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  createTask,
  deleteTask,
  ENV_API_BASE_URL,
  getTaskById,
  listTasks,
  updateTaskStatus,
} from './api/taskClient';
import { mockStore } from './api/mockStore';
import { ApiAndRepoView } from './components/ApiAndRepoView';
import { CreateTaskModal } from './components/CreateTaskModal';
import { StatusBadge } from './components/StatusBadge';
import type {
  CreateTaskRequest,
  DataSourceMode,
  RequestLogEntry,
  TaskResponse,
  TaskStatus,
} from './types/task';
import { TASK_STATUSES } from './types/task';

type ViewTab = 'console' | 'architecture';
type FilterOption = 'All' | TaskStatus;

const METHOD_COLORS: Record<RequestLogEntry['method'], string> = {
  GET: 'text-sky-300 bg-secondary/15',
  POST: 'text-emerald-300 bg-success/15',
  PATCH: 'text-amber-300 bg-warning/15',
  DELETE: 'text-red-300 bg-danger/15',
};

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('console');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(ENV_API_BASE_URL);
  const [draftUrl, setDraftUrl] = useState<string>(ENV_API_BASE_URL);
  const [forceMock, setForceMock] = useState<boolean>(!ENV_API_BASE_URL);
  const [showConnectionPanel, setShowConnectionPanel] = useState<boolean>(false);

  const [mode, setMode] = useState<DataSourceMode>('mock');
  const [fallbackReason, setFallbackReason] = useState<string | null>(
    ENV_API_BASE_URL ? null : 'API_BASE_URL is not configured — showing preview-only mock data.'
  );

  const [statusFilter, setStatusFilter] = useState<FilterOption>('All');
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [allCountSnapshot, setAllCountSnapshot] = useState<{
    all: number;
    Pending: number;
    InProgress: number;
    Completed: number;
  }>({ all: 0, Pending: 0, InProgress: 0, Completed: 0 });

  const [loading, setLoading] = useState<boolean>(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [creating, setCreating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState<boolean>(false);
  const [selectedTask, setSelectedTask] = useState<TaskResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [logs, setLogs] = useState<RequestLogEntry[]>([]);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const appendLog = useCallback((entry: RequestLogEntry) => {
    setLogs((prev) => [entry, ...prev].slice(0, 20));
  }, []);

  const refreshCounts = useCallback(
    async (baseUrl: string, useMock: boolean) => {
      try {
        const res = await listTasks(baseUrl, null, useMock);
        setAllCountSnapshot({
          all: res.data.length,
          Pending: res.data.filter((t) => t.status === 'Pending').length,
          InProgress: res.data.filter((t) => t.status === 'InProgress').length,
          Completed: res.data.filter((t) => t.status === 'Completed').length,
        });
      } catch {
        // Keep last snapshot if background count call fails.
      }
    },
    []
  );

  const loadTasks = useCallback(
    async (filter: FilterOption = statusFilter, baseUrl = apiBaseUrl, useMock = forceMock) => {
      setLoading(true);
      setError(null);
      try {
        const statusParam = filter === 'All' ? null : filter;
        const result = await listTasks(baseUrl, statusParam, useMock);
        setTasks(result.data);
        setMode(result.mode);
        setFallbackReason(result.fallbackReason);
        appendLog(result.log);

        if (statusParam === null) {
          setAllCountSnapshot({
            all: result.data.length,
            Pending: result.data.filter((t) => t.status === 'Pending').length,
            InProgress: result.data.filter((t) => t.status === 'InProgress').length,
            Completed: result.data.filter((t) => t.status === 'Completed').length,
          });
        } else {
          void refreshCounts(baseUrl, result.mode === 'mock');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load tasks.');
      } finally {
        setLoading(false);
      }
    },
    [apiBaseUrl, appendLog, forceMock, refreshCounts, statusFilter]
  );

  useEffect(() => {
    void loadTasks(statusFilter, apiBaseUrl, forceMock);
  }, [statusFilter, apiBaseUrl, forceMock, loadTasks]);

  async function handleCreateTask(request: CreateTaskRequest) {
    setCreating(true);
    setError(null);
    try {
      const result = await createTask(apiBaseUrl, request, mode);
      appendLog(result.log);
      setSelectedTask(result.data);
      await loadTasks(statusFilter, apiBaseUrl, mode === 'mock');
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: TaskStatus) {
    setMutatingId(id);
    setError(null);
    try {
      const result = await updateTaskStatus(apiBaseUrl, id, nextStatus, mode);
      appendLog(result.log);
      if (selectedTask?.id === id) {
        setSelectedTask(result.data);
      }
      await loadTasks(statusFilter, apiBaseUrl, mode === 'mock');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setMutatingId(null);
    }
  }

  async function handleInspectTask(id: string) {
    try {
      const result = await getTaskById(apiBaseUrl, id, mode);
      appendLog(result.log);
      setSelectedTask(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch task.');
    }
  }

  async function handleDeleteTask(id: string) {
    setMutatingId(id);
    setError(null);
    try {
      const result = await deleteTask(apiBaseUrl, id, mode);
      appendLog(result.log);
      if (selectedTask?.id === id) {
        setSelectedTask(null);
      }
      setConfirmDeleteId(null);
      await loadTasks(statusFilter, apiBaseUrl, mode === 'mock');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task.');
    } finally {
      setMutatingId(null);
    }
  }

  function handleApplyConnection(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draftUrl.trim();
    setApiBaseUrl(trimmed);
    setForceMock(!trimmed);
    setShowConnectionPanel(false);
  }

  function handleResetMockData() {
    mockStore.reset();
    setSelectedTask(null);
    setConfirmDeleteId(null);
    void loadTasks(statusFilter, apiBaseUrl, true);
  }

  function handleCopyId(id: string) {
    void navigator.clipboard?.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  }

  const latestLog = useMemo(() => logs[0] ?? null, [logs]);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-canvas text-ink">
      {/* Subtle ambient background glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-grid-subtle opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-0 h-[320px] w-[420px] rounded-full bg-secondary/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Dynamic Storytelling Header */}
        <header className="relative overflow-hidden rounded-3xl border border-borderline bg-surface/90 p-6 shadow-card sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gradient-to-br from-primary/25 via-accent/15 to-transparent blur-3xl"
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/15 px-3 py-1 font-mono text-[11px] font-medium text-purple-200">
                  <Server className="h-3.5 w-3.5" />
                  dotnet-task-workflow-api · v1
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-borderline bg-canvas px-3 py-1 font-mono text-[11px] text-muted">
                  <Database className="h-3.5 w-3.5 text-secondary" />
                  SQLite default · PG swap documented
                </span>
                {mode === 'live' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-success/35 bg-success/15 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300">
                    <Wifi className="h-3.5 w-3.5" />
                    Live API connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/15 px-3 py-1 font-mono text-[11px] font-medium text-amber-300">
                    <WifiOff className="h-3.5 w-3.5" />
                    Preview-only mock data
                  </span>
                )}
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Task Workflow{' '}
                <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                  API Console
                </span>
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
                Interactive preview client targeting <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-white">/api/tasks</code> behind{' '}
                <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-white">API_BASE_URL</code>. Enforces the exact v1 DTO contract with an explicit mock fallback when no local .NET server is running.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDraftUrl(apiBaseUrl);
                  setShowConnectionPanel((v) => !v);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-borderline bg-canvas px-4 py-2.5 text-sm font-medium text-neutral-200 transition hover:border-primary/50 hover:text-white"
              >
                <Activity className="h-4 w-4 text-secondary" />
                API Endpoint
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:bg-[#b096ff]"
              >
                <Plus className="h-4 w-4" />
                New Task
              </button>
            </div>
          </div>

          {/* Explicit Mock Fallback Banner */}
          {mode === 'mock' && (
            <div
              role="status"
              className="relative mt-6 flex flex-col gap-3 rounded-2xl border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <span className="font-semibold text-amber-200">Preview-only mock fallback active.</span>{' '}
                  <span className="text-amber-100/85">
                    {fallbackReason ?? 'No backend connection detected.'} Changes stay in browser memory only.
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetMockData}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-warning/40 bg-canvas/60 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-canvas"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Mock
                </button>
                {apiBaseUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setForceMock(false);
                      void loadTasks(statusFilter, apiBaseUrl, false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-warning/25 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-warning/35"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Live
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Collapsible API Connection Bar */}
          {showConnectionPanel && (
            <form
              onSubmit={handleApplyConnection}
              className="relative mt-4 rounded-2xl border border-borderline bg-canvas/95 p-4 animate-slide-up"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label htmlFor="api-base-url" className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted">
                    API_BASE_URL (default .NET dev server: http://localhost:5000)
                  </label>
                  <input
                    id="api-base-url"
                    type="url"
                    value={draftUrl}
                    onChange={(e) => setDraftUrl(e.target.value)}
                    placeholder="http://localhost:5000 (leave blank for mock fallback)"
                    className="w-full rounded-xl border border-borderline bg-surface px-3.5 py-2 font-mono text-sm text-white placeholder:text-neutral-500 focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForceMock(true);
                      setShowConnectionPanel(false);
                    }}
                    className="rounded-xl border border-borderline bg-surface px-3.5 py-2 text-xs font-medium text-muted transition hover:text-white"
                  >
                    Use Mock Only
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-secondary px-4 py-2 text-xs font-semibold text-canvas transition hover:bg-sky-300"
                  >
                    Connect
                  </button>
                </div>
              </div>
            </form>
          )}
        </header>

        {/* Primary View Tabs */}
        <nav
          aria-label="Workspace views"
          className="mt-6 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="inline-flex rounded-2xl border border-borderline bg-surface p-1">
            <button
              type="button"
              onClick={() => setActiveTab('console')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === 'console'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-muted hover:text-white'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              Workflow Console
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('architecture')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                activeTab === 'architecture'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-muted hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              API Contract & Scope
            </button>
          </div>

          {activeTab === 'console' && (
            <button
              type="button"
              onClick={() => void loadTasks(statusFilter, apiBaseUrl, mode === 'mock')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-borderline bg-surface px-3.5 py-2 text-xs font-medium text-muted transition hover:border-neutral-600 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh GET /api/tasks
            </button>
          )}
        </nav>

        {/* Main Content */}
        <main className="mt-6">
          {activeTab === 'architecture' ? (
            <ApiAndRepoView />
          ) : (
            <div className="space-y-6 animate-slide-up">
              {/* Summary Metrics */}
              <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Task counts">
                {(
                  [
                    { key: 'All', label: 'Total Tasks', value: allCountSnapshot.all, accent: 'border-primary/35 text-primary' },
                    { key: 'Pending', label: 'Pending', value: allCountSnapshot.Pending, accent: 'border-warning/35 text-amber-300' },
                    { key: 'InProgress', label: 'InProgress', value: allCountSnapshot.InProgress, accent: 'border-secondary/35 text-sky-300' },
                    { key: 'Completed', label: 'Completed', value: allCountSnapshot.Completed, accent: 'border-success/35 text-emerald-300' },
                  ] as const
                ).map((stat) => {
                  const selected = statusFilter === stat.key;
                  return (
                    <button
                      key={stat.key}
                      type="button"
                      onClick={() => setStatusFilter(stat.key)}
                      className={`group rounded-2xl border bg-surface p-5 text-left transition ${
                        selected
                          ? `${stat.accent} bg-surface shadow-card`
                          : 'border-borderline hover:border-neutral-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted">{stat.label}</span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500 group-hover:text-neutral-300">
                          {stat.key === 'All' ? 'GET' : `?status=`}
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-white">
                        {stat.value}
                      </p>
                    </button>
                  );
                })}
              </section>

              {error && (
                <div
                  role="alert"
                  className="flex items-center justify-between rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-red-200"
                >
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    aria-label="Dismiss error"
                    className="rounded-lg p-1 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Split Workspace: Task List + Inspector/Log */}
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Task List */}
                <section className="rounded-2xl border border-borderline bg-surface shadow-card lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderline px-5 py-4">
                    <div>
                      <h2 className="text-base font-semibold text-white">
                        Tasks{' '}
                        <span className="ml-1 font-mono text-xs font-normal text-muted">
                          ({tasks.length})
                        </span>
                      </h2>
                      <p className="text-xs text-muted">
                        Ordered by <code className="font-mono text-neutral-300">CreatedAtUtc</code> descending · no pagination in v1
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Status filter">
                      {(['All', ...TASK_STATUSES] as FilterOption[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          role="tab"
                          aria-selected={statusFilter === option}
                          onClick={() => setStatusFilter(option)}
                          className={`rounded-lg px-2.5 py-1 font-mono text-xs transition ${
                            statusFilter === option
                              ? 'bg-primary/20 text-purple-200 ring-1 ring-primary/40'
                              : 'bg-canvas text-muted hover:text-white'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  {loading ? (
                    <div className="space-y-3 p-5">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="h-24 animate-pulse rounded-xl border border-borderline bg-canvas/70"
                        />
                      ))}
                    </div>
                  ) : tasks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-borderline bg-canvas text-muted">
                        <LayoutDashboard className="h-5 w-5" />
                      </div>
                      <h3 className="mt-4 text-sm font-semibold text-white">
                        No tasks match <code className="font-mono text-primary">{statusFilter}</code>
                      </h3>
                      <p className="mt-1 max-w-xs text-xs text-muted">
                        Create a new task via POST /api/tasks or switch back to the All filter.
                      </p>
                      <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-[#b096ff]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create Task
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-borderline">
                      {tasks.map((task) => {
                        const isSelected = selectedTask?.id === task.id;
                        const isBusy = mutatingId === task.id;
                        const isConfirming = confirmDeleteId === task.id;

                        return (
                          <li
                            key={task.id}
                            className={`p-5 transition ${
                              isSelected ? 'bg-primary/[0.06]' : 'hover:bg-white/[0.02]'
                            }`}
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => void handleInspectTask(task.id)}
                                  className="text-left focus:outline-none"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm font-semibold text-white hover:text-primary transition">
                                      {task.title}
                                    </h3>
                                    <StatusBadge status={task.status} compact />
                                  </div>
                                </button>
                                {task.description && (
                                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
                                    {task.description}
                                  </p>
                                )}
                                <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-neutral-500">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyId(task.id)}
                                    className="inline-flex items-center gap-1 hover:text-neutral-300"
                                    title="Copy task Guid"
                                  >
                                    {copiedId === task.id ? (
                                      <Check className="h-3 w-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    {task.id.slice(0, 8)}…
                                  </button>
                                  <span>Updated {formatTimestamp(task.updatedAtUtc)}</span>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <label htmlFor={`status-${task.id}`} className="sr-only">
                                  Status for {task.title}
                                </label>
                                <select
                                  id={`status-${task.id}`}
                                  value={task.status}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    void handleStatusChange(task.id, e.target.value as TaskStatus)
                                  }
                                  className="rounded-xl border border-borderline bg-canvas px-2.5 py-1.5 font-mono text-xs text-white transition focus:border-primary focus:outline-none disabled:opacity-50"
                                >
                                  {TASK_STATUSES.map((s) => (
                                    <option key={s} value={s} className="bg-canvas text-white">
                                      {s}
                                    </option>
                                  ))}
                                </select>

                                {isConfirming ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleDeleteTask(task.id)}
                                      className="rounded-lg bg-danger px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-red-500"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="rounded-lg border border-borderline bg-canvas px-2 py-1.5 text-[11px] text-muted hover:text-white"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteId(task.id)}
                                    aria-label={`Delete ${task.title}`}
                                    className="rounded-xl border border-borderline bg-canvas p-1.5 text-muted transition hover:border-danger/50 hover:bg-danger/10 hover:text-red-300 disabled:opacity-50"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {/* Right Column: DTO Inspector & HTTP Request Log */}
                <aside className="space-y-6 lg:col-span-5">
                  {/* DTO Inspector */}
                  <section className="rounded-2xl border border-borderline bg-surface p-5 shadow-card">
                    <div className="flex items-center justify-between border-b border-borderline pb-3.5">
                      <div className="flex items-center gap-2">
                        <Code2 className="h-4 w-4 text-primary" />
                        <h2 className="text-sm font-semibold text-white">TaskResponse DTO Inspector</h2>
                      </div>
                      {selectedTask && (
                        <button
                          type="button"
                          onClick={() => setSelectedTask(null)}
                          className="text-xs text-muted hover:text-white"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {selectedTask ? (
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-muted">
                            GET /api/tasks/{selectedTask.id.slice(0, 8)}…
                          </span>
                          <StatusBadge status={selectedTask.status} compact />
                        </div>
                        <pre className="max-h-72 overflow-auto rounded-xl border border-borderline bg-canvas p-3.5 font-mono text-xs leading-relaxed text-sky-200">
                          {JSON.stringify(selectedTask, null, 2)}
                        </pre>
                        <p className="text-[11px] text-muted">
                          Note: No transition guards exist in v1 — selecting any status triggers{' '}
                          <code className="font-mono text-neutral-300">PATCH /api/tasks/{'{id}'}/status</code>.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-4 rounded-xl border border-dashed border-borderline bg-canvas/50 px-4 py-8 text-center">
                        <p className="text-xs text-muted">
                          Click any task title to run <code className="font-mono text-white">GET /api/tasks/{'{id}'}</code> and inspect its raw JSON DTO payload.
                        </p>
                      </div>
                    )}
                  </section>

                  {/* Request/Response Activity Log */}
                  <section className="rounded-2xl border border-borderline bg-surface p-5 shadow-card">
                    <div className="flex items-center justify-between border-b border-borderline pb-3.5">
                      <div className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-secondary" />
                        <h2 className="text-sm font-semibold text-white">HTTP Exchange Log</h2>
                      </div>
                      {logs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setLogs([])}
                          className="text-xs text-muted hover:text-white"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {logs.length === 0 ? (
                      <p className="mt-4 text-center text-xs text-muted">
                        No requests recorded yet.
                      </p>
                    ) : (
                      <ul className="mt-3 max-h-80 space-y-2 overflow-auto pr-1">
                        {logs.map((entry) => {
                          const expanded = expandedLogId === entry.id;
                          return (
                            <li
                              key={entry.id}
                              className="rounded-xl border border-borderline bg-canvas/85 transition hover:border-neutral-600"
                            >
                              <button
                                type="button"
                                onClick={() => setExpandedLogId(expanded ? null : entry.id)}
                                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <span
                                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${METHOD_COLORS[entry.method]}`}
                                  >
                                    {entry.method}
                                  </span>
                                  <code className="truncate font-mono text-[11px] text-neutral-200">
                                    {entry.path}
                                  </code>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px]">
                                  <span className="rounded bg-white/5 px-1.5 py-0.5 text-neutral-300">
                                    {entry.status}
                                  </span>
                                  <span
                                    className={
                                      entry.mode === 'live' ? 'text-emerald-400' : 'text-amber-400'
                                    }
                                  >
                                    {entry.mode}
                                  </span>
                                </div>
                              </button>
                              {expanded && (
                                <div className="space-y-2 border-t border-borderline px-3 py-2.5">
                                  {entry.note && (
                                    <p className="font-mono text-[10px] text-amber-300/90">
                                      // {entry.note}
                                    </p>
                                  )}
                                  {entry.requestBody !== undefined && (
                                    <div>
                                      <p className="mb-1 font-mono text-[10px] uppercase text-muted">
                                        Request
                                      </p>
                                      <pre className="overflow-auto rounded-lg bg-surface p-2 font-mono text-[11px] text-purple-200">
                                        {JSON.stringify(entry.requestBody, null, 2)}
                                      </pre>
                                    </div>
                                  )}
                                  {entry.responseBody !== undefined && (
                                    <div>
                                      <p className="mb-1 font-mono text-[10px] uppercase text-muted">
                                        Response
                                      </p>
                                      <pre className="max-h-40 overflow-auto rounded-lg bg-surface p-2 font-mono text-[11px] text-sky-200">
                                        {JSON.stringify(entry.responseBody, null, 2)}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {latestLog && (
                      <p className="mt-3 font-mono text-[10px] text-neutral-500">
                        Last call: {latestLog.method} {latestLog.path} · {latestLog.status} ({latestLog.mode})
                      </p>
                    )}
                  </section>
                </aside>
              </div>
            </div>
          )}
        </main>

        {/* Honest Footer */}
        <footer className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-borderline pt-5 text-xs text-muted sm:flex-row sm:items-center">
          <p>
            <strong className="font-medium text-neutral-300">dotnet-task-workflow-api</strong> v1 scaffold (first ~70%) · No auth/RBAC, pagination, state guards, EF migrations, or PostgreSQL parity claimed.
          </p>
          <p className="font-mono text-[11px] text-neutral-500">
            Active UI source: {mode === 'live' ? apiBaseUrl : 'browser mock fallback'}
          </p>
        </footer>
      </div>

      <CreateTaskModal
        open={createOpen}
        submitting={creating}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateTask}
      />
    </div>
  );
}
