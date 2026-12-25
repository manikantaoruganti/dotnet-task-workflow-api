export type TaskStatus = 'Pending' | 'InProgress' | 'Completed';

export const TASK_STATUSES: TaskStatus[] = ['Pending', 'InProgress', 'Completed'];

export interface TaskResponse {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string | null;
}

export interface UpdateTaskStatusRequest {
  status: TaskStatus;
}

export type DataSourceMode = 'live' | 'mock';

export interface RequestLogEntry {
  id: string;
  timestamp: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  status: number;
  mode: DataSourceMode;
  requestBody?: unknown;
  responseBody?: unknown;
  note?: string;
}
