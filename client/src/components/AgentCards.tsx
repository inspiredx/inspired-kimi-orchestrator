import type { AgentId, DashboardState } from '@agent-command-center/shared';
import { motion } from 'motion/react';
import { ArrowUpRight, CircleAlert, Clock3 } from 'lucide-react';
import { AGENT_NAMES, AGENT_ORDER, AGENT_ROLES, formatDuration, getAgentDuration } from '../utils/agents';
import { AgentIcon } from './AgentIcon';
import { StatusBadge } from './StatusBadge';

interface AgentCardsProps {
  agents: DashboardState['agents'];
  selectedId: AgentId;
  now: number;
  onSelect: (agentId: AgentId) => void;
}

export function AgentCards({ agents, selectedId, now, onSelect }: AgentCardsProps) {
  return (
    <section className="agents-section" aria-labelledby="agents-title">
      <div className="section-heading">
        <div><div className="section-kicker">Штатное расписание / состояние</div><h2 id="agents-title">Реестр специалистов</h2></div>
        <span>Строка открывает полный ответ</span>
      </div>
      <div className="agent-registry-head" aria-hidden="true"><span>№</span><span>Специалист</span><span>Статус</span><span>Последняя запись</span><span>Время</span></div>
      <div className="agent-card-grid">
        {AGENT_ORDER.map((id, index) => {
          const agent = agents[id];
          const duration = getAgentDuration(agent, now);
          const selected = id === selectedId;
          return (
            <motion.button type="button" className={`agent-card agent-card--${agent.status} ${selected ? 'agent-card--selected' : ''}`} key={id} onClick={() => onSelect(id)} aria-pressed={selected} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: index * 0.035 }} layout>
              <span className="agent-number">0{index + 1}</span>
              <div className="agent-card-title"><div className={`agent-avatar agent-avatar--${id}`}><AgentIcon agentId={id} /></div><div><h3>{AGENT_NAMES[id]}</h3><p>{AGENT_ROLES[id]}</p></div></div>
              <StatusBadge status={agent.status} />
              <div className={`agent-preview ${agent.error ? 'agent-preview--error' : ''}`}>{agent.error ? <CircleAlert size={14} /> : null}<p>{agent.error || agent.preview || 'Записей ещё нет.'}</p></div>
              <div className="agent-card-footer"><span><Clock3 size={13} /> {duration === null ? '—' : formatDuration(duration)}</span><ArrowUpRight size={18} aria-hidden="true" /></div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
