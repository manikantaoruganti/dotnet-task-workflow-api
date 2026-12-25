import type {
  CreateTaskRequest,
  DataSourceMode,
  RequestLogEntry,
  TaskResponse,
  TaskStatus,
} from '../types/task';
import { mockStore } from './mockStore';

export const ENV_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim();

export interface ApiResult<T> {
  data: T;
  mode: DataSourceMode;
  fallbackReason: string | null;
  log: RequestLogEntry;
}

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function createLogId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

async function fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = 4000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function listTasks(
  apiBaseUrl: string,
  status: TaskStatus | null,
  forceMock: boolean
): Promise<ApiResult<TaskResponse[]>> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const path = `/api/tasks${query}`;
  const base = normalizeBaseUrl(apiBaseUrl);

  if (!forceMock && base) {
    try {
      const res = await fetchWithTimeout(`${base}${path}`);
      if (!res.ok) {
        const body = await safeJson(res);
        throw new Error(`HTTP ${res.status}: ${body?.title ?? res.statusText}`);
      }
      const data = (await res.json()) as TaskResponse[];
      return {
        data,
        mode: 'live',
        fallbackReason: null,
        log: {
          id: createLogId(),
          timestamp: new Date().toISOString(),
          method: 'GET',
          path,
          status: res.status,
          mode: 'live',
          responseBody: data,
        },
      };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Network request failed';
      const data = mockStore.getAll(status);
      return {
        data,
        mode: 'mock',
        fallbackReason: `Could not reach ${base} (${reason}). Showing preview-only mock data.`,
        log: {
          id: createLogId(),
          timestamp: new Date().toISOString(),
          method: 'GET',
          path,
          status: 200,
          mode: 'mock',
          responseBody: data,
          note: `Fallback after live error: ${reason}`,
        },
      };
    }
  }

  const data = mockStore.getAll(status);
  return {
    data,
    mode: 'mock',
    fallbackReason: forceMock
      ? 'Mock mode manually selected (preview-only).'
      : 'API_BASE_URL is not configured — showing preview-only mock data.',
    log: {
      id: createLogId(),
      timestamp: new Date().toISOString(),
      method: 'GET',
      path,
      status: 200,
      mode: 'mock',
      responseBody: data,
      note: 'Preview-only mock fallback',
    },
  };
}

export async function getTaskById(
  apiBaseUrl: string,
  id: string,
  mode: DataSourceMode
): Promise<ApiResult<TaskResponse | null>> {
  const path = `/api/tasks/${id}`;
  const base = normalizeBaseUrl(apiBaseUrl);

  if (mode === 'live' && base) {
    const res = await fetchWithTimeout(`${base}${path}`);
    const body = await safeJson(res);
    return {
      data: res.ok ? (body as TaskResponse) : null,
      mode: 'live',
      fallbackReason: null,
      log: {
        id: createLogId(),
        timestamp: new Date().toISOString(),
        method: 'GET',
        path,
        status: res.status,
        mode: 'live',
        responseBody: body,
      },
    };
  }

  const task = mockStore.getById(id);
  const status = task ? 200 : 404;
  return {
    data: task,
    mode: 'mock',
    fallbackReason: null,
    log: {
      id: createLogId(),
      timestamp: new Date().toISOString(),
      method: 'GET',
      path,
      status,
      mode: 'mock',
      responseBody: task ?? { status: 404, title: 'Task not found', detail: `No task exists with id '${id}'.` },
      note: 'Preview-only mock fallback',
    },
  };
}

export async function createTask(
  apiBaseUrl: string,
  request: CreateTaskRequest,
  mode: DataSourceMode
): Promise<ApiResult<TaskResponse>> {
  const path = '/api/tasks';
  const base = normalizeBaseUrl(apiBaseUrl);

  if (mode === 'live' && base) {
    const res = await fetchWithTimeout(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    const body = await safeJson(res);
    if (!res.ok) {
      throw new Error(extractErrorMessage(res.status, body));
    }
    return {
      data: body as TaskResponse,
      mode: 'live',
      fallbackReason: null,
      log: {
        id: createLogId(),
        timestamp: new Date().toISOString(),
        method: 'POST',
        path,
        status: res.status,
        mode: 'live',
        requestBody: request,
        responseBody: body,
      },
    };
  }

  const created = mockStore.create(request);
  return {
    data: created,
    mode: 'mock',
    fallbackReason: null,
    log: {
      id: createLogId(),
      timestamp: new Date().toISOString(),
      method: 'POST',
      path,
      status: 201,
      mode: 'mock',
      requestBody: request,
      responseBody: created,
      note: 'Preview-only mock fallback',
    },
  };
}

export async function updateTaskStatus(
  apiBaseUrl: string,
  id: string,
  status: TaskStatus,
  mode: DataSourceMode
): Promise<ApiResult<TaskResponse>> {
  const path = `/api/tasks/${id}/status`;
  const payload = { status };
  const base = normalizeBaseUrl(apiBaseUrl);

  if (mode === 'live' && base) {
    const res = await fetchWithTimeout(`${base}${path}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await safeJson(res);
    if (!res.ok) {
      throw new Error(extractErrorMessage(res.status, body));
    }
    return {
      data: body as TaskResponse,
      mode: 'live',
      fallbackReason: null,
      log: {
        id: createLogId(),
        timestamp: new Date().toISOString(),
        method: 'PATCH',
        path,
        status: res.status,
        mode: 'live',
        requestBody: payload,
        responseBody: body,
      },
    };
  }

  const updated = mockStore.updateStatus(id, status);
  if (!updated) {
    throw new Error(`No task exists with id '${id}'.`);
  }
  return {
    data: updated,
    mode: 'mock',
    fallbackReason: null,
    log: {
      id: createLogId(),
      timestamp: new Date().toISOString(),
      method: 'PATCH',
      path,
      status: 200,
      mode: 'mock',
      requestBody: payload,
      responseBody: updated,
      note: 'Preview-only mock fallback',
    },
  };
}

export async function deleteTask(
  apiBaseUrl: string,
  id: string,
  mode: DataSourceMode
): Promise<ApiResult<boolean>> {
  const path = `/api/tasks/${id}`;
  const base = normalizeBaseUrl(apiBaseUrl);

  if (mode === 'live' && base) {
    const res = await fetchWithTimeout(`${base}${path}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const body = await safeJson(res);
      throw new Error(extractErrorMessage(res.status, body));
    }
    return {
      data: true,
      mode: 'live',
      fallbackReason: null,
      log: {
        id: createLogId(),
        timestamp: new Date().toISOString(),
        method: 'DELETE',
        path,
        status: res.status,
        mode: 'live',
      },
    };
  }

  const deleted = mockStore.delete(id);
  if (!deleted) {
    throw new Error(`No task exists with id '${id}'.`);
  }
  return {
    data: true,
    mode: 'mock',
    fallbackReason: null,
    log: {
      id: createLogId(),
      timestamp: new Date().toISOString(),
      method: 'DELETE',
      path,
      status: 204,
      mode: 'mock',
      note: 'Preview-only mock fallback',
    },
  };
}

async function safeJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function extractErrorMessage(status: number, body: Record<string, unknown> | null): string {
  if (body && typeof body.detail === 'string') return body.detail;
  if (body && typeof body.title === 'string') return body.title;
  return `Request failed with status ${status}`;
}
