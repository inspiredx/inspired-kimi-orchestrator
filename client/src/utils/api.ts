import type { DashboardState, RunHistoryEntry, RunHistorySummary, RunResponse, RunState } from '@agent-command-center/shared';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error('Не удалось связаться с сервером. Проверьте, что backend запущен.');
  }

  if (!response.ok) {
    let detail = '';
    try {
      const body = (await response.json()) as { error?: string; message?: string };
      detail = body.error ?? body.message ?? '';
    } catch {
      detail = '';
    }
    throw new Error(detail || `Сервер вернул ошибку ${response.status}.`);
  }

  return (await response.json()) as T;
}

export function fetchDashboardState(signal?: AbortSignal): Promise<DashboardState> {
  return request<DashboardState>('/api/state', { signal });
}

export function fetchRunHistory(signal?: AbortSignal): Promise<RunHistorySummary[]> {
  return request<RunHistorySummary[]>('/api/history', { signal });
}

export function fetchRunHistoryEntry(id: string, signal?: AbortSignal): Promise<RunHistoryEntry> {
  return request<RunHistoryEntry>(`/api/history/${encodeURIComponent(id)}`, { signal });
}

export function createRun(goal: string): Promise<RunState> {
  return request<RunResponse>('/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ goal }),
  }).then((body) => body.run);
}

export function stopRunRequest(runId: string): Promise<void> {
  return request<unknown>(`/api/runs/${encodeURIComponent(runId)}/stop`, {
    method: 'POST',
  }).then(() => undefined);
}

export function resetContextRequest(): Promise<void> {
  return request<unknown>('/api/context/reset', { method: 'POST' }).then(() => undefined);
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Произошла неизвестная ошибка.';
}
