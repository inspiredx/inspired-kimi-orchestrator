import type { RunMetrics, RunState } from '@agent-command-center/shared';
import { motion } from 'motion/react';
import { Activity, Check, CheckCircle2, Clock3, ListTree, MessageSquareText } from 'lucide-react';
import { formatDuration, getRunElapsed, RUN_STATUS_LABELS, STAGES } from '../utils/agents';

interface OperationsPanelProps {
  run: RunState | null;
  metrics: RunMetrics;
  now: number;
}

export function OperationsPanel({ run, metrics, now }: OperationsPanelProps) {
  const currentStageIndex = run ? STAGES.findIndex((stage) => stage.id === run.stage) : -1;
  const runElapsed = run ? getRunElapsed(run.startedAt, run.completedAt, now) : metrics.elapsedMs;
  const metricItems = [
    { label: 'В работе', value: metrics.activeAgents, icon: Activity, tone: 'orange' },
    { label: 'Сдали', value: metrics.completedAgents, icon: CheckCircle2, tone: 'cobalt' },
    { label: 'Передачи', value: metrics.messageCount, icon: MessageSquareText, tone: 'lime' },
    { label: 'Записи', value: metrics.eventCount, icon: ListTree, tone: 'ink' },
  ];

  return (
    <motion.section className="panel operations-panel" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.06 }} aria-label="Ход выполнения">
      <div className="operations-topline">
        <div>
          <div className="section-kicker">Маршрут / четыре стадии</div>
          <h2>{run ? RUN_STATUS_LABELS[run.status] : 'Отдел готов к заданию'}</h2>
        </div>
        <div className={`elapsed-chip ${run?.status === 'running' ? 'elapsed-chip--active' : ''}`}>
          <Clock3 size={16} /><span>Хронометраж</span><strong>{formatDuration(runElapsed)}</strong>
        </div>
      </div>

      <div className="stage-track">
        {STAGES.map((stage, index) => {
          const completed = run?.status === 'completed' || (currentStageIndex >= 0 && index < currentStageIndex);
          const current = index === currentStageIndex && run?.status === 'running';
          const halted = index === currentStageIndex && (run?.status === 'failed' || run?.status === 'stopped');
          const state = completed ? 'complete' : current ? 'current' : halted ? 'halted' : 'upcoming';
          return (
            <div className={`stage-step stage-step--${state}`} key={stage.id}>
              <div className="stage-step-marker">{completed ? <Check size={15} /> : <span>{String(index + 1).padStart(2, '0')}</span>}</div>
              <div className="stage-step-copy"><strong>{stage.label}</strong><span>{stage.detail}</span></div>
              {index < STAGES.length - 1 && <div className="stage-connector" aria-hidden="true" />}
            </div>
          );
        })}
      </div>

      <div className="metrics-grid">
        {metricItems.map(({ label, value, icon: Icon, tone }, index) => (
          <div className={`metric metric--${tone}`} key={label}>
            <span className="metric-index">0{index + 1}</span>
            <Icon size={17} aria-hidden="true" />
            <span>{label}</span>
            <strong>{String(value).padStart(2, '0')}</strong>
          </div>
        ))}
      </div>
      <div className="operations-folio">НАРЯД {run ? run.id.slice(0, 8).toUpperCase() : '—'} / ТЕЛЕМЕТРИЯ В РЕАЛЬНОМ ВРЕМЕНИ</div>
    </motion.section>
  );
}
