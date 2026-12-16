import type { AgentState } from '@agent-command-center/shared';
import { AnimatePresence, motion } from 'motion/react';
import { CircleAlert, Clock3, FileText, Fingerprint, Inbox } from 'lucide-react';
import { AGENT_NAMES, AGENT_ORDER, AGENT_ROLES, formatDuration, getAgentDuration } from '../utils/agents';
import { AgentIcon } from './AgentIcon';
import { StatusBadge } from './StatusBadge';

interface AgentDetailProps { agent: AgentState; now: number; }

export function AgentDetail({ agent, now }: AgentDetailProps) {
  const duration = getAgentDuration(agent, now);
  const index = AGENT_ORDER.indexOf(agent.id) + 1;
  return (
    <section className="panel agent-detail" aria-labelledby="agent-detail-title">
      <div className="agent-detail-number" aria-hidden="true">0{index}</div>
      <div className="panel-heading">
        <div><div className="section-kicker"><FileText size={14} /> Рабочая заметка / 0{index}</div><h2 id="agent-detail-title">Ответ специалиста</h2></div>
        <StatusBadge status={agent.status} />
      </div>
      <div className="agent-detail-identity"><div className={`agent-avatar agent-avatar--${agent.id}`}><AgentIcon agentId={agent.id} size={23} /></div><div><h3>{AGENT_NAMES[agent.id]}</h3><p>{AGENT_ROLES[agent.id]}</p></div></div>
      <div className="agent-detail-meta"><span><Clock3 size={14} /> {duration === null ? 'Не запускался' : formatDuration(duration)}</span><span title={agent.sessionId ?? undefined}><Fingerprint size={14} /> {agent.sessionId ? agent.sessionId : 'Сеанс не создан'}</span></div>
      {agent.error && <div className="agent-error" role="alert"><CircleAlert size={17} /><div><strong>Ошибка агента</strong><p>{agent.error}</p></div></div>}
      <div className="agent-output">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={agent.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.16 }}>
            {agent.output ? <pre>{agent.output}</pre> : <div className="empty-state empty-state--output"><Inbox size={28} /><strong>{agent.status === 'running' ? 'Специалист пишет ответ' : 'Запись пока пуста'}</strong><p>{agent.status === 'running' ? 'Текст появится после ответа Kimi Code.' : 'Выберите другого специалиста или передайте новое задание.'}</p></div>}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
