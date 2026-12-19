export type AgentId =
  | 'coordinator'
  | 'pragmatic'
  | 'researcher'
  | 'skeptic'
  | 'reviewer'
  | 'integrator';

export type AgentStatus =
  | 'idle'
  | 'queued'
  | 'running'
  | 'waiting'
  | 'done'
  | 'error'
  | 'stopped';

export type RunStatus = 'idle' | 'running' | 'completed' | 'failed' | 'stopped';

export type RunStage =
  | 'idle'
  | 'planning'
  | 'solutions'
  | 'review'
  | 'synthesis'
  | 'completed'
  | 'failed'
  | 'stopped';

export type DashboardEventType =
  | 'agent.status'
  | 'agent.output'
  | 'message'
  | 'stage.changed'
  | 'run.started'
  | 'run.completed'
  | 'run.failed'
  | 'run.stopped';

export interface AgentState {
  id: AgentId;
  name: string;
  role: string;
  description: string;
  status: AgentStatus;
  startedAt: number | null;
  completedAt: number | null;
  output: string;
  preview: string;
  sessionId: string | null;
  error: string | null;
}

export interface RunState {
  id: string;
  goal: string;
  status: RunStatus;
  stage: RunStage;
  createdAt: number;
  startedAt: number;
  completedAt: number | null;
  result: string;
  error: string | null;
}

export interface DashboardEvent {
  id: number;
  runId: string;
  timestamp: number;
  type: DashboardEventType;
  agentId?: AgentId;
  targetAgentId?: AgentId;
  message: string;
}

export interface RunMetrics {
  activeAgents: number;
  completedAgents: number;
  messageCount: number;
  eventCount: number;
  elapsedMs: number;
}

export interface RunHistoryEntry {
  run: RunState;
  agents: Record<AgentId, AgentState>;
  events: DashboardEvent[];
  metrics: RunMetrics;
}

export interface RunHistorySummary {
  run: RunState;
  metrics: RunMetrics;
}

export interface DashboardState {
  agents: Record<AgentId, AgentState>;
  run: RunState | null;
  events: DashboardEvent[];
  metrics: RunMetrics;
  cli: {
    available: boolean;
    version: string | null;
  };
}

export type LiveState = Omit<DashboardState, 'events'>;

export type ServerMessage =
  | { type: 'snapshot'; state: DashboardState }
  | { type: 'event'; event: DashboardEvent; state: LiveState };

export interface HealthResponse {
  ok: boolean;
  cliAvailable: boolean;
  cliVersion: string | null;
  activeRunId: string | null;
}

export interface RunRequest {
  goal: string;
}

export interface RunResponse {
  run: RunState;
}
