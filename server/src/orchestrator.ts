import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import type {
  AgentId,
  AgentState,
  AgentStatus,
  DashboardEvent,
  DashboardEventType,
  DashboardState,
  LiveState,
  RunMetrics,
  RunStage,
  RunState,
  ServerMessage,
} from '@agent-command-center/shared';
import { createInitialAgents, profilePath } from './agents.js';
import { getKimiVersion, runKimiAgent } from './kimi.js';

const statusMessages: Record<AgentStatus, string> = {
  idle: 'Ожидает запуска',
  queued: 'Добавлен в очередь',
  running: 'Kimi Code работает над задачей',
  waiting: 'Ожидает следующий этап',
  done: 'Результат передан команде',
  error: 'Работа завершилась с ошибкой',
  stopped: 'Работа остановлена',
};

function preview(output: string): string {
  const compact = output.replace(/\s+/g, ' ').trim();
  return compact.length > 260 ? `${compact.slice(0, 257)}…` : compact;
}

function solutionSection(title: string, text: string): string {
  return `\n\n## ${title}\n\n${text}`;
}

export class Orchestrator extends EventEmitter {
  private state: DashboardState = {
    agents: createInitialAgents(),
    run: null,
    events: [],
    metrics: this.emptyMetrics(),
    cli: { available: false, version: null },
  };

  private eventId = 0;
  private activeController: AbortController | null = null;
  private activeRunId: string | null = null;
  private stopRequested = false;

  private emptyMetrics(): RunMetrics {
    return {
      activeAgents: 0,
      completedAgents: 0,
      messageCount: 0,
      eventCount: 0,
      elapsedMs: 0,
    };
  }

  async initialize(): Promise<void> {
    try {
      const version = await getKimiVersion();
      this.state.cli = { available: true, version };
    } catch {
      this.state.cli = { available: false, version: null };
    }
  }

  get activeId(): string | null {
    return this.activeRunId;
  }

  getSnapshot(): DashboardState {
    this.refreshMetrics();
    return structuredClone(this.state);
  }

  private getLiveState(): LiveState {
    this.refreshMetrics();
    const { events: _events, ...liveState } = this.state;
    return structuredClone(liveState);
  }

  private refreshMetrics(): void {
    const agents = Object.values(this.state.agents);
    const run = this.state.run;
    this.state.metrics = {
      activeAgents: agents.filter((agent) => agent.status === 'running' || agent.status === 'queued').length,
      completedAgents: agents.filter((agent) => agent.status === 'done').length,
      messageCount: this.state.events.filter((event) => event.type === 'message').length,
      eventCount: this.eventId,
      elapsedMs: run ? (run.completedAt ?? Date.now()) - run.startedAt : 0,
    };
  }

  private publish(
    type: DashboardEventType,
    message: string,
    agentId?: AgentId,
    targetAgentId?: AgentId,
  ): void {
    if (!this.state.run) return;
    const event: DashboardEvent = {
      id: ++this.eventId,
      runId: this.state.run.id,
      timestamp: Date.now(),
      type,
      agentId,
      targetAgentId,
      message,
    };
    this.state.events.push(event);
    if (this.state.events.length > 300) this.state.events.shift();
    const payload: ServerMessage = { type: 'event', event, state: this.getLiveState() };
    this.emit('event', payload);
  }

  private setStage(stage: RunStage, message: string): void {
    if (!this.state.run) return;
    this.state.run.stage = stage;
    this.publish('stage.changed', message);
  }

  private setAgentStatus(id: AgentId, status: AgentStatus, error: string | null = null): void {
    const agent = this.state.agents[id];
    agent.status = status;
    agent.error = error;
    if (status === 'running' && agent.startedAt === null) agent.startedAt = Date.now();
    if (['done', 'error', 'stopped'].includes(status)) agent.completedAt = Date.now();
    this.publish('agent.status', statusMessages[status], id);
  }

  private transfer(from: AgentId, to: AgentId, message: string): void {
    this.publish('message', message, from, to);
  }

  start(goal: string): RunState {
    if (this.activeRunId) throw new Error('Другой запуск команды ещё выполняется');
    if (!this.state.cli.available) throw new Error('Kimi Code CLI недоступен');

    const now = Date.now();
    this.eventId = 0;
    this.state.agents = createInitialAgents();
    this.state.events = [];
    this.state.run = {
      id: randomUUID(),
      goal,
      status: 'running',
      stage: 'idle',
      createdAt: now,
      startedAt: now,
      completedAt: null,
      result: '',
      error: null,
    };
    this.activeRunId = this.state.run.id;
    this.activeController = new AbortController();
    this.stopRequested = false;
    this.publish('run.started', 'Команда запущена');
    void this.execute(goal, this.activeController.signal);
    return structuredClone(this.state.run);
  }

  stop(runId: string): boolean {
    if (this.activeRunId !== runId || !this.activeController) return false;
    this.stopRequested = true;
    this.activeController.abort();
    return true;
  }

  private async invoke(id: AgentId, prompt: string, signal: AbortSignal): Promise<string> {
    this.setAgentStatus(id, 'running');
    const result = await runKimiAgent({
      profilePath: profilePath(id),
      prompt,
      signal,
      onOutput: (output) => {
        const agent: AgentState = this.state.agents[id];
        agent.output = output;
        agent.preview = preview(output);
        this.publish('agent.output', preview(output) || 'Получен ответ Kimi', id);
      },
    });
    const agent = this.state.agents[id];
    agent.output = result.output;
    agent.preview = preview(result.output);
    agent.sessionId = result.sessionId;
    this.setAgentStatus(id, 'done');
    return result.output;
  }

  private async execute(goal: string, signal: AbortSignal): Promise<void> {
    const runId = this.activeRunId;
    try {
      this.setStage('planning', 'Этап 1/4: координатор формирует спецификацию');
      const specification = await this.invoke(
        'coordinator',
        `Подготовь командную спецификацию для следующей задачи пользователя.\n\n${goal}`,
        signal,
      );

      this.setStage('solutions', 'Этап 2/4: три специалиста работают независимо и параллельно');
      const basePrompt = `Задача пользователя:\n${goal}\n\nСпецификация и критерии координатора:\n${specification}`;
      const solverIds: AgentId[] = ['pragmatic', 'researcher', 'skeptic'];
      for (const id of solverIds) {
        this.state.agents[id].status = 'queued';
        this.transfer('coordinator', id, 'Задача и критерии переданы специалисту');
      }

      const solutions = await Promise.all(
        solverIds.map((id) => this.invoke(id, basePrompt, signal)),
      );

      this.setStage('review', 'Этап 3/4: рецензент сравнивает независимые решения');
      this.transfer('pragmatic', 'reviewer', 'Практическое решение передано на рецензию');
      this.transfer('researcher', 'reviewer', 'Исследование передано на рецензию');
      this.transfer('skeptic', 'reviewer', 'Анализ рисков передан на рецензию');
      const reviewPrompt = [
        `Задача пользователя:\n${goal}`,
        solutionSection('Спецификация координатора', specification),
        solutionSection('Вариант практика', solutions[0]),
        solutionSection('Вариант исследователя', solutions[1]),
        solutionSection('Вариант скептика', solutions[2]),
      ].join('\n');
      const review = await this.invoke('reviewer', reviewPrompt, signal);

      this.setStage('synthesis', 'Этап 4/4: интегратор собирает итоговый ответ');
      this.transfer('reviewer', 'integrator', 'Рецензия и варианты переданы на синтез');
      const integrationPrompt = [
        reviewPrompt,
        solutionSection('Рецензия', review),
        '\n\nСобери финальный ответ на исходную задачу пользователя.',
      ].join('\n');
      const result = await this.invoke('integrator', integrationPrompt, signal);

      if (!this.state.run || this.state.run.id !== runId) return;
      this.state.run.result = result;
      this.state.run.status = 'completed';
      this.state.run.stage = 'completed';
      this.state.run.completedAt = Date.now();
      this.publish('run.completed', 'Команда завершила работу, итоговый ответ готов');
    } catch (error) {
      if (!this.state.run || this.state.run.id !== runId) return;
      const message = error instanceof Error ? error.message : String(error);
      this.state.run.completedAt = Date.now();

      if (this.stopRequested || signal.aborted) {
        for (const agent of Object.values(this.state.agents)) {
          if (agent.status !== 'done') {
            agent.status = 'stopped';
            agent.completedAt = Date.now();
          }
        }
        this.state.run.status = 'stopped';
        this.state.run.stage = 'stopped';
        this.publish('run.stopped', 'Запуск и все активные Kimi-процессы остановлены');
      } else {
        this.activeController?.abort();
        for (const agent of Object.values(this.state.agents)) {
          if (agent.status === 'running' || agent.status === 'queued') {
            agent.status = 'error';
            agent.error = message;
            agent.completedAt = Date.now();
          }
        }
        this.state.run.status = 'failed';
        this.state.run.stage = 'failed';
        this.state.run.error = message;
        this.publish('run.failed', message);
      }
    } finally {
      if (this.activeRunId === runId) {
        this.activeRunId = null;
        this.activeController = null;
        this.stopRequested = false;
      }
    }
  }
}
