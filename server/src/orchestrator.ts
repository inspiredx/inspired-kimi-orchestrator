import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import type {
  AgentId,
  AgentStatus,
  DashboardEvent,
  DashboardEventType,
  DashboardState,
  LiveState,
  RunHistoryEntry,
  RunHistorySummary,
  RunMetrics,
  RunStage,
  RunState,
  ServerMessage,
} from '@agent-command-center/shared';
import { createInitialAgents, profilePath } from './agents.js';
import { HistoryStore } from './history.js';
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
  private history = new HistoryStore();
  private sessionIds = new Map<AgentId, string>();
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
    await this.history.initialize();
    const savedSessions = this.history.sessionIds();
    for (const id of Object.keys(savedSessions) as AgentId[]) {
      const sessionId = savedSessions[id];
      if (sessionId) this.sessionIds.set(id, sessionId);
    }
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

  resetContext(): void {
    if (this.activeRunId) throw new Error('Остановите текущий запуск перед сбросом контекста');
    this.sessionIds.clear();
  }

  getHistory(): RunHistorySummary[] {
    return this.history.list();
  }

  getHistoryEntry(id: string): RunHistoryEntry | null {
    return this.history.get(id);
  }

  getSnapshot(): DashboardState {
    this.refreshMetrics();
    return structuredClone(this.state);
  }

  private recordHistory(): void {
    const snapshot = this.getSnapshot();
    if (!snapshot.run) return;
    void this.history.save({
      run: snapshot.run,
      agents: snapshot.agents,
      events: snapshot.events,
      metrics: snapshot.metrics,
    });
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
    if (['run.started', 'run.completed', 'run.failed', 'run.stopped'].includes(type)) {
      this.recordHistory();
    }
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
    let latestOutput = '';
    let publishedOutput = '';
    let outputTimer: ReturnType<typeof setTimeout> | null = null;
    const publishOutput = () => {
      outputTimer = null;
      if (latestOutput === publishedOutput) return;
      const agent = this.state.agents[id];
      agent.output = latestOutput;
      agent.preview = preview(latestOutput);
      publishedOutput = latestOutput;
      this.publish('agent.output', agent.preview || 'Получен ответ Kimi', id);
    };

    try {
      const result = await runKimiAgent({
        profilePath: profilePath(id),
        prompt,
        sessionId: this.sessionIds.get(id) ?? null,
        signal,
        onOutput: (output) => {
          latestOutput = output;
          if (outputTimer === null) outputTimer = setTimeout(publishOutput, 100);
        },
      });
      if (outputTimer !== null) clearTimeout(outputTimer);
      latestOutput = result.output;
      publishOutput();
      this.state.agents[id].sessionId = result.sessionId;
      if (result.sessionId) this.sessionIds.set(id, result.sessionId);
      this.setAgentStatus(id, 'done');
      return result.output;
    } finally {
      if (outputTimer !== null) clearTimeout(outputTimer);
    }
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
      this.transfer('reviewer', 'integrator', 'Исходная задача и рецензия переданы на синтез');
      const integrationPrompt = [
        `Задача пользователя:\n${goal}`,
        solutionSection('Согласованная рецензия решений', review),
        '\n\nСобери финальный ответ, используя выводы и отобранные решения из рецензии.',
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
