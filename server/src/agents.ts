import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { AgentId, AgentState } from '@agent-command-center/shared';

export const projectRoot = fileURLToPath(new URL('../../', import.meta.url));

export const agentDefinitions: Array<Pick<AgentState, 'id' | 'name' | 'role' | 'description'>> = [
  {
    id: 'coordinator',
    name: 'Координатор',
    role: 'Стратегия',
    description: 'Формирует спецификацию и критерии приёмки',
  },
  {
    id: 'pragmatic',
    name: 'Практик',
    role: 'Реализация',
    description: 'Ищет простое и надёжное решение',
  },
  {
    id: 'researcher',
    name: 'Исследователь',
    role: 'Альтернативы',
    description: 'Изучает подходы и нестандартные возможности',
  },
  {
    id: 'skeptic',
    name: 'Скептик',
    role: 'Риски',
    description: 'Проверяет допущения и граничные случаи',
  },
  {
    id: 'reviewer',
    name: 'Рецензент',
    role: 'Сравнение',
    description: 'Сопоставляет решения по критериям',
  },
  {
    id: 'integrator',
    name: 'Интегратор',
    role: 'Синтез',
    description: 'Собирает итоговый самодостаточный ответ',
  },
];

export function createInitialAgents(): Record<AgentId, AgentState> {
  return Object.fromEntries(
    agentDefinitions.map((definition) => [
      definition.id,
      {
        ...definition,
        status: 'idle',
        startedAt: null,
        completedAt: null,
        output: '',
        preview: '',
        sessionId: null,
        error: null,
      },
    ]),
  ) as Record<AgentId, AgentState>;
}

export function profilePath(id: AgentId): string {
  return path.join(projectRoot, 'agents', `${id}.md`);
}
