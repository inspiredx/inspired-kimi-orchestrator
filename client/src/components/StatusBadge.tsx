import type { AgentStatus } from '@agent-command-center/shared';
import { Check, Circle, CircleAlert, Clock3, Hourglass, LoaderCircle, Square } from 'lucide-react';
import { AGENT_STATUS_LABELS } from '../utils/agents';

const STATUS_ICONS = {
  idle: Circle,
  queued: Clock3,
  running: LoaderCircle,
  waiting: Hourglass,
  done: Check,
  error: CircleAlert,
  stopped: Square,
} as const;

interface StatusBadgeProps {
  status: AgentStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const Icon = STATUS_ICONS[status];
  return (
    <span className={`status-badge status-badge--${status}`}>
      <Icon className={status === 'running' ? 'spin' : undefined} size={13} aria-hidden="true" />
      {AGENT_STATUS_LABELS[status]}
    </span>
  );
}
