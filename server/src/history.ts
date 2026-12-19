import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { AgentId, RunHistoryEntry, RunHistorySummary } from '@agent-command-center/shared';
import { projectRoot } from './agents.js';

const historyPath = process.env.HISTORY_PATH
  ? path.resolve(process.env.HISTORY_PATH)
  : path.join(projectRoot, 'data', 'history.json');

export class HistoryStore {
  private entries: RunHistoryEntry[] = [];
  private writeQueue: Promise<void> = Promise.resolve();

  async initialize(): Promise<void> {
    let raw: string;
    try {
      raw = await readFile(historyPath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isHistoryEntry)) {
      throw new Error(`Некорректный формат файла истории: ${historyPath}`);
    }
    this.entries = parsed;
    let recovered = false;
    for (const entry of this.entries) {
      if (entry.run.status !== 'running') continue;
      entry.run.status = 'failed';
      entry.run.stage = 'failed';
      entry.run.completedAt = Date.now();
      entry.run.error = 'Сервер был перезапущен до завершения запуска';
      for (const agent of Object.values(entry.agents)) {
        if (agent.status === 'running' || agent.status === 'queued') {
          agent.status = 'stopped';
          agent.completedAt = entry.run.completedAt;
        }
      }
      recovered = true;
    }
    if (recovered) await this.write(this.entries);
  }

  list(): RunHistorySummary[] {
    return structuredClone(this.entries.map(({ run, metrics }) => ({ run, metrics })));
  }

  get(id: string): RunHistoryEntry | null {
    const entry = this.entries.find((candidate) => candidate.run.id === id);
    return entry ? structuredClone(entry) : null;
  }

  sessionIds(): Partial<Record<AgentId, string>> {
    const sessions: Partial<Record<AgentId, string>> = {};
    for (const entry of this.entries) {
      for (const [id, agent] of Object.entries(entry.agents) as Array<[AgentId, RunHistoryEntry['agents'][AgentId]]>) {
        if (!sessions[id] && agent.sessionId) sessions[id] = agent.sessionId;
      }
    }
    return sessions;
  }

  save(entry: RunHistoryEntry): Promise<void> {
    const saved = structuredClone(entry);
    this.entries = [saved, ...this.entries.filter((candidate) => candidate.run.id !== saved.run.id)];
    const snapshot = this.entries;
    this.writeQueue = this.writeQueue.then(() => this.write(snapshot)).catch((error: unknown) => {
      console.error('Не удалось сохранить историю запусков:', error);
    });
    return this.writeQueue;
  }

  private async write(entries: RunHistoryEntry[]): Promise<void> {
    const directory = path.dirname(historyPath);
    await mkdir(directory, { recursive: true });
    const temporaryPath = `${historyPath}.${process.pid}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(entries, null, 2)}\n`, 'utf8');
    await rename(temporaryPath, historyPath);
  }
}

function isHistoryEntry(value: unknown): value is RunHistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<RunHistoryEntry>;
  return Boolean(
    entry.run && typeof entry.run.id === 'string' && typeof entry.run.goal === 'string'
    && entry.agents && typeof entry.agents === 'object'
    && Array.isArray(entry.events)
    && entry.metrics && typeof entry.metrics === 'object',
  );
}
