import type { RunState } from '@agent-command-center/shared';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, CircleAlert, FileCheck2, Hourglass } from 'lucide-react';

interface ResultPanelProps { run: RunState | null; }

export function ResultPanel({ run }: ResultPanelProps) {
  const hasResult = Boolean(run?.result);
  return (
    <section className={`panel result-panel ${hasResult ? 'result-panel--ready' : ''}`} aria-labelledby="result-title">
      <div className="result-stamp" aria-hidden="true">05<br /><span>ИТОГ</span></div>
      <div className="panel-heading">
        <div><div className="section-kicker"><FileCheck2 size={14} /> Сводный отчёт / на выдачу</div><h2 id="result-title">Согласованное решение</h2></div>
        {run?.status === 'completed' && <span className="result-ready"><CheckCircle2 size={15} /> Сдано</span>}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {hasResult ? (
          <motion.pre className="result-content" key={`${run?.id}-result`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>{run?.result}</motion.pre>
        ) : (
          <motion.div className="empty-state result-empty" key={run?.id ?? 'empty'} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {run?.status === 'failed' ? <CircleAlert size={28} /> : <Hourglass size={28} />}
            <strong>{run?.status === 'failed' ? 'Отчёт не сформирован' : 'Отчёт ещё в производстве'}</strong>
            <p>{run?.error || (run?.status === 'running' ? 'Интегратор опубликует выдачу после завершения всех стадий.' : 'Передайте задание, чтобы получить общий ответ отдела.')}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
