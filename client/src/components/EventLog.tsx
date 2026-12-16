import type { AgentId, DashboardEvent, DashboardEventType } from '@agent-command-center/shared';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Inbox, ListFilter, Radio } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AGENT_NAMES, AGENT_ORDER, EVENT_TYPE_LABELS, formatTime } from '../utils/agents';

type AgentFilter = 'all' | AgentId;
type EventFilter = 'all' | DashboardEventType;
const EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as DashboardEventType[];

function eventAgent(event: DashboardEvent): string {
  if (event.agentId) return AGENT_NAMES[event.agentId];
  if (event.targetAgentId) return AGENT_NAMES[event.targetAgentId];
  return 'Система';
}

interface EventLogProps { events: DashboardEvent[]; }

export function EventLog({ events }: EventLogProps) {
  const [agentFilter, setAgentFilter] = useState<AgentFilter>('all');
  const [typeFilter, setTypeFilter] = useState<EventFilter>('all');
  const filteredEvents = useMemo(() => events.filter((event) => agentFilter === 'all' || event.agentId === agentFilter || event.targetAgentId === agentFilter).filter((event) => typeFilter === 'all' || event.type === typeFilter).slice().reverse(), [events, agentFilter, typeFilter]);

  return (
    <section className="panel event-log" aria-labelledby="events-title">
      <div className="panel-heading event-log-heading">
        <div><div className="section-kicker"><Radio size={14} /> Телеграф / защищённый канал</div><h2 id="events-title">Журнал передач <span>{events.length}</span></h2></div>
        <div className="event-filters"><ListFilter size={15} aria-hidden="true" />
          <label><span className="sr-only">Фильтр по агенту</span><select value={agentFilter} onChange={(event) => setAgentFilter(event.target.value as AgentFilter)}><option value="all">Весь отдел</option>{AGENT_ORDER.map((id) => <option value={id} key={id}>{AGENT_NAMES[id]}</option>)}</select></label>
          <label><span className="sr-only">Фильтр по типу события</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as EventFilter)}><option value="all">Все телеграммы</option>{EVENT_TYPES.map((type) => <option value={type} key={type}>{EVENT_TYPE_LABELS[type]}</option>)}</select></label>
        </div>
      </div>
      <div className="event-list-wrap">
        {filteredEvents.length > 0 ? (
          <motion.ul className="event-list" layout><AnimatePresence initial={false}>{filteredEvents.map((event) => (
            <motion.li className={`event-item event-item--${event.type.replace('.', '-')}`} key={`${event.runId}-${event.id}`} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <span className="event-index">{String(event.id).padStart(3, '0')}</span><time dateTime={new Date(event.timestamp).toISOString()}>{formatTime(event.timestamp)}</time><span className={`event-marker event-marker--${event.type.replace('.', '-')}`} aria-hidden="true" />
              <div className="event-copy"><div className="event-meta"><strong>{EVENT_TYPE_LABELS[event.type]}</strong><span>{eventAgent(event)}</span>{event.agentId && event.targetAgentId && <ArrowRight size={12} />}{event.agentId && event.targetAgentId && <span>{AGENT_NAMES[event.targetAgentId]}</span>}</div><p>{event.message}</p></div>
            </motion.li>
          ))}</AnimatePresence></motion.ul>
        ) : <div className="empty-state event-empty"><Inbox size={26} /><strong>Телеграмм нет</strong><p>{events.length ? 'Измените фильтры, чтобы увидеть другие записи.' : 'Журнал начнёт работу вместе с новым заданием.'}</p></div>}
      </div>
    </section>
  );
}
