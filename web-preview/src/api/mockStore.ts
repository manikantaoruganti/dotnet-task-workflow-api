import type { CreateTaskRequest, TaskResponse, TaskStatus } from '../types/task';

// Explicit preview-only seed data mirroring TaskResponse DTOs.
// Used only when API_BASE_URL is unset or the local .NET API is unreachable.
const INITIAL_MOCK_TASKS: TaskResponse[] = [
  {
    id: '8f1d2a44-5b9c-4e11-9d23-1a40b7c2e001',
    title: 'Verify DTO boundaries on TasksController',
    description: 'Confirm no EF Core TaskItem entities are accepted or returned from any HTTP action.',
    status: 'Completed',
    createdAtUtc: '2025-01-15T08:10:00.000Z',
    updatedAtUtc: '2025-01-15T09:05:00.000Z',
  },
  {
    id: '4c7e9b21-1f83-40ab-81c5-7e2d6f49a002',
    title: 'Run xUnit suite against SQLite :memory:',
    description: 'Validate ix_tasks_status index, DateTimeOffset UTC ordering converter, and AsNoTracking() reads.',
    status: 'InProgress',
    createdAtUtc: '2025-01-15T09:20:00.000Z',
    updatedAtUtc: '2025-01-15T09:42:00.000Z',
  },
  {
    id: 'a2b6f380-7d45-4c19-b5e2-09c1e5d3f003',
    title: 'Replace EnsureCreated() with EF Core migrations',
    description: 'Planned post-v1 step before testing PostgreSQL parity with docker compose --profile postgres.',
    status: 'Pending',
    createdAtUtc: '2025-01-15T10:05:00.000Z',
    updatedAtUtc: '2025-01-15T10:05:00.000Z',
  },
  {
    id: 'd9e41072-3a68-4f52-92b7-5f81c3a6d004',
    title: 'Add workflow transition guards in v2',
    description: 'Currently Pending, InProgress, and Completed can move freely; transition rules are out of scope for v1.',
    status: 'Pending',
    createdAtUtc: '2025-01-15T10:30:00.000Z',
    updatedAtUtc: '2025-01-15T10:30:00.000Z',
  },
  {
    id: 'e5a8c190-62f4-4d07-a831-3b7e92c4f005',
    title: 'Document v1 out-of-scope boundaries in README',
    description: 'List auth/RBAC, pagination, workflow state guards, EF migrations, and SQLite-to-PostgreSQL parity.',
    status: 'InProgress',
    createdAtUtc: '2025-01-15T11:00:00.000Z',
    updatedAtUtc: '2025-01-15T11:18:00.000Z',
  },
];

let store: TaskResponse[] = INITIAL_MOCK_TASKS.map((t) => ({ ...t }));

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function sortTasks(list: TaskResponse[]): TaskResponse[] {
  return [...list].sort((a, b) => {
    const timeDiff = new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });
}

export const mockStore = {
  reset(): void {
    store = INITIAL_MOCK_TASKS.map((t) => ({ ...t }));
  },

  getAll(status?: TaskStatus | null): TaskResponse[] {
    const filtered = status ? store.filter((t) => t.status === status) : store;
    return sortTasks(filtered).map((t) => ({ ...t }));
  },

  getById(id: string): TaskResponse | null {
    const found = store.find((t) => t.id === id);
    return found ? { ...found } : null;
  },

  create(req: CreateTaskRequest): TaskResponse {
    const now = new Date().toISOString();
    const task: TaskResponse = {
      id: makeUuid(),
      title: req.title.trim(),
      description: req.description?.trim() ? req.description.trim() : null,
      status: 'Pending',
      createdAtUtc: now,
      updatedAtUtc: now,
    };
    store = [task, ...store];
    return { ...task };
  },

  updateStatus(id: string, status: TaskStatus): TaskResponse | null {
    const index = store.findIndex((t) => t.id === id);
    if (index === -1) return null;

    const updated: TaskResponse = {
      ...store[index],
      status,
      updatedAtUtc: new Date().toISOString(),
    };
    store = store.map((item, i) => (i === index ? updated : item));
    return { ...updated };
  },

  delete(id: string): boolean {
    const exists = store.some((t) => t.id === id);
    if (!exists) return false;
    store = store.filter((t) => t.id !== id);
    return true;
  },
};
