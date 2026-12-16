import type {
  AgentId,
  AgentState,
  AgentStatus,
  DashboardEventType,
  RunStage,
} from '@agent-command-center/shared';

export const AGENT_ORDER: AgentId[] = [
  'coordinator',
  'pragmatic',
  'researcher',
  'skeptic',
  'reviewer',
  'integrator',
];

export const SPECIALIST_IDS: AgentId[] = ['pragmatic', 'researcher', 'skeptic'];

export const AGENT_NAMES: Record<AgentId, string> = {
  coordinator: 'Координатор',
  pragmatic: 'Прагматик',
  researcher: 'Исследователь',
  skeptic: 'Скептик',
  reviewer: 'Рецензент',
  integrator: 'Интегратор',
};

export const AGENT_ROLES: Record<AgentId, string> = {
  coordinator: 'Планирование и распределение',
  pragmatic: 'Практичное решение',
  researcher: 'Исследование и факты',
  skeptic: 'Проверка допущений',
  reviewer: 'Сравнение и критика',
  integrator: 'Итоговый синтез',
};

export const AGENT_STATUS_LABELS: Record<AgentStatus, string> = {
  idle: 'Ожидает запуска',
  queued: 'В очереди',
  running: 'В работе',
  waiting: 'Ожидает передачи',
  done: 'Завершил работу',
  error: 'Ошибка',
  stopped: 'Остановлен',
};

export const STAGES: Array<{ id: RunStage; label: string; detail: string }> = [
  { id: 'planning', label: 'План', detail: 'Декомпозиция цели' },
  { id: 'solutions', label: 'Решения', detail: 'Параллельная работа' },
  { id: 'review', label: 'Проверка', detail: 'Критический разбор' },
  { id: 'synthesis', label: 'Синтез', detail: 'Сборка результата' },
];

export const RUN_STATUS_LABELS = {
  idle: 'Команда готова',
  running: 'Команда работает',
  completed: 'Задача завершена',
  failed: 'Выполнение прервано',
  stopped: 'Выполнение остановлено',
} as const;

export const EVENT_TYPE_LABELS: Record<DashboardEventType, string> = {
  'agent.status': 'Смена статуса',
  'agent.output': 'Новый ответ',
  message: 'Сообщение',
  'stage.changed': 'Смена этапа',
  'run.started': 'Запуск задачи',
  'run.completed': 'Задача завершена',
  'run.failed': 'Ошибка задачи',
  'run.stopped': 'Задача остановлена',
};

export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours} ч ${String(minutes).padStart(2, '0')} мин`;
  }
  if (minutes > 0) {
    return `${minutes} мин ${String(seconds).padStart(2, '0')} сек`;
  }
  return `${seconds} сек`;
}

export function getAgentDuration(agent: AgentState, now: number): number | null {
  if (agent.startedAt === null) return null;
  return Math.max(0, (agent.completedAt ?? now) - agent.startedAt);
}

export function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(timestamp);
}

export function getRunElapsed(runStartedAt: number | undefined, completedAt: number | null | undefined, now: number): number {
  if (!runStartedAt) return 0;
  return Math.max(0, (completedAt ?? now) - runStartedAt);
}
