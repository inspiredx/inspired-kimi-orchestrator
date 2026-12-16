import type { AgentId } from '@agent-command-center/shared';
import type { LucideIcon } from 'lucide-react';
import { Blocks, BrainCircuit, Hammer, ScanSearch, Search, ShieldQuestion } from 'lucide-react';

const AGENT_ICONS: Record<AgentId, LucideIcon> = {
  coordinator: BrainCircuit,
  pragmatic: Hammer,
  researcher: Search,
  skeptic: ShieldQuestion,
  reviewer: ScanSearch,
  integrator: Blocks,
};

interface AgentIconProps {
  agentId: AgentId;
  size?: number;
}

export function AgentIcon({ agentId, size = 20 }: AgentIconProps) {
  const Icon = AGENT_ICONS[agentId];
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true" />;
}
