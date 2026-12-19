import { useEffect, useState } from 'react';
import type { RunHistoryEntry, RunHistorySummary, RunState } from '@agent-command-center/shared';
import { ChevronRight, CircleAlert, Clock3, History, Inbox } from 'lucide-react';
import { AGENT_NAMES, AGENT_ORDER, AGENT_STATUS_LABELS, formatDuration, formatTime, RUN_STATUS_LABELS } from '../utils/agents';
import { fetchRunHistory, fetchRunHistoryEntry, getErrorMessage } from '../utils/api';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });

interface HistoryPanelProps {
  currentRun: RunState | null;
}

export function HistoryPanel({ currentRun }: HistoryPanelProps) {
  const [entries, setEntries] = useState<RunHistorySummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<RunHistoryEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const currentRunKey = currentRun ? `${currentRun.id}:${currentRun.status}` : 'idle';

  useEffect(() => {
    const controller = new AbortController();
    fetchRunHistory(controller.signal)
      .then((history) => {
        setEntries(history);
        setSelectedId((current) => current ?? history[0]?.run.id ?? null);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [currentRunKey]);

  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      return;
    }
    const controller = new AbortController();
    setSelected(null);
    fetchRunHistoryEntry(selectedId, controller.signal)
      .then(setSelected)
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(requestError));
      });
    return () => controller.abort();
  }, [selectedId, currentRunKey]);

  return (
    <section className="panel history-panel" aria-labelledby="history-title">
      <div className="panel-heading history-heading">
        <div><div className="section-kicker"><History size={14} /> Архив / сохранён на диске</div><h2 id="history-title">История запросов <span>{entries.length}</span></h2></div>
        <span>Переживает перезапуск сервера</span>
      </div>
      {error && <div className="history-error" role="alert"><CircleAlert size={16} />{error}</div>}
      {!loading && entries.length === 0 ? (
        <div className="empty-state"><Inbox size={28} /><strong>История пока пуста</strong><p>Запуски, ответы команды и журналы событий появятся здесь автоматически.</p></div>
      ) : (
        <div className="history-layout">
          <div className="history-list" aria-label="Сохранённые запуски">
            {entries.map(({ run, metrics }) => (
              <button type="button" className={`history-item ${selectedId === run.id ? 'history-item--selected' : ''}`} key={run.id} onClick={() => setSelectedId(run.id)} aria-pressed={selectedId === run.id}>
                <span className={`history-status history-status--${run.status}`}>{RUN_STATUS_LABELS[run.status]}</span>
                <strong>{run.goal}</strong>
                <span className="history-item-meta"><time dateTime={new Date(run.createdAt).toISOString()}>{dateFormatter.format(run.createdAt)}</time><span>{formatDuration(metrics.elapsedMs)}</span></span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="history-detail">
            {selected ? (
              <>
                <div className="history-detail-heading"><div><span className="section-kicker">Запрос / {selected.run.id.slice(0, 8).toUpperCase()}</span><h3>{selected.run.goal}</h3></div><span className={`history-status history-status--${selected.run.status}`}>{RUN_STATUS_LABELS[selected.run.status]}</span></div>
                <div className="history-detail-meta"><Clock3 size={14} />{dateFormatter.format(selected.run.createdAt)} · {formatDuration(selected.metrics.elapsedMs)}</div>
                {selected.run.error && <div className="history-error"><CircleAlert size={16} />{selected.run.error}</div>}
                {selected.run.result && <div><h4>Итоговый ответ</h4><pre className="history-result">{selected.run.result}</pre></div>}
                <details className="history-agents">
                  <summary>Ответы агентов</summary>
                  {AGENT_ORDER.map((id) => {
                    const agent = selected.agents[id];
                    return <details key={id}><summary>{AGENT_NAMES[id]} · {AGENT_STATUS_LABELS[agent.status]}</summary><pre>{agent.output || agent.error || 'Ответа нет'}</pre></details>;
                  })}
                </details>
                <details className="history-events">
                  <summary>Журнал событий · {selected.events.length}</summary>
                  <ul>{selected.events.map((event) => <li key={event.id}><time>{formatTime(event.timestamp)}</time><span>{event.message}</span></li>)}</ul>
                </details>
              </>
            ) : <div className="empty-state"><History size={26} /><strong>Выберите запуск</strong><p>Здесь появятся запрос, итог и полные ответы участников.</p></div>}
          </div>
        </div>
      )}
    </section>
  );
}
