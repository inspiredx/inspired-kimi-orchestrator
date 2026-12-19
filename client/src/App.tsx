import { AnimatePresence, motion } from 'motion/react';
import { Activity, CircleAlert, LoaderCircle, RefreshCw, ServerOff, WifiOff } from 'lucide-react';
import { useState } from 'react';
import type { AgentId } from '@agent-command-center/shared';
import { AgentCards } from './components/AgentCards';
import { AgentDetail } from './components/AgentDetail';
import { AgentGraph } from './components/AgentGraph';
import { EventLog } from './components/EventLog';
import { GoalPanel } from './components/GoalPanel';
import { Header } from './components/Header';
import { HistoryPanel } from './components/HistoryPanel';
import { OperationsPanel } from './components/OperationsPanel';
import { ResultPanel } from './components/ResultPanel';
import { useDashboard } from './hooks/useDashboard';
import { useNow } from './hooks/useNow';

export default function App() {
  const {
    dashboard,
    connection,
    loading,
    initialError,
    requestError,
    pendingAction,
    startRun,
    stopRun,
    resetContext,
    clearRequestError,
    retry,
  } = useDashboard();
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId>('coordinator');
  const now = useNow(dashboard?.run?.status === 'running');

  return (
    <div className="app-shell">
      <div className="side-notation side-notation--left" aria-hidden="true">LOCAL NODE // SECURE CHANNEL // 4173</div>
      <div className="side-notation side-notation--right" aria-hidden="true">SIX MINDS / ONE OBJECTIVE</div>
      <Header connection={connection} cli={dashboard?.cli ?? null} />

      <main className="main-content">
        {loading && !dashboard ? (
          <div className="panel startup-state">
            <div className="startup-orbit"><LoaderCircle className="spin" size={30} /></div>
            <div><span className="section-kicker">Установление канала</span><h1>Подключаем отдел</h1><p>Получаем состояние команды и открываем защищённый поток событий.</p></div>
          </div>
        ) : !dashboard ? (
          <div className="panel startup-state startup-state--error">
            <ServerOff size={34} />
            <div><span className="section-kicker">Канал не отвечает</span><h1>Пульт недоступен</h1><p>{initialError || 'Сервер не вернул текущее состояние.'}</p></div>
            <button type="button" className="button button--secondary" onClick={retry}><RefreshCw size={16} /> Повторить подключение</button>
          </div>
        ) : (
          <>
            <AnimatePresence>
              {connection !== 'connected' && (
                <motion.div className="connection-banner" role="status" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <WifiOff size={16} />
                  <span>Канал восстанавливается. На пульте сохранены последние полученные данные.</span>
                  <Activity size={15} className="soft-pulse" />
                </motion.div>
              )}
              {initialError && (
                <motion.div className="connection-banner connection-banner--error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <CircleAlert size={16} /><span>{initialError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mission-grid">
              <GoalPanel
                run={dashboard.run}
                cliAvailable={dashboard.cli.available}
                pendingAction={pendingAction}
                requestError={requestError}
                onStart={startRun}
                onStop={stopRun}
                onResetContext={resetContext}
                onClearError={clearRequestError}
              />
              <OperationsPanel run={dashboard.run} metrics={dashboard.metrics} now={now} />
            </div>
            <div className="workspace-grid">
              <AgentGraph agents={dashboard.agents} run={dashboard.run} selectedId={selectedAgentId} onSelect={setSelectedAgentId} />
              <AgentDetail agent={dashboard.agents[selectedAgentId]} now={now} />
            </div>
            <AgentCards agents={dashboard.agents} selectedId={selectedAgentId} now={now} onSelect={setSelectedAgentId} />
            <ResultPanel run={dashboard.run} />
            <HistoryPanel currentRun={dashboard.run} />
            <EventLog events={dashboard.events} />
          </>
        )}
      </main>

      <footer className="app-footer">
        <span>KIMI / ОТДЕЛ 06</span>
        <span>Локальный контур · Kimi Code CLI · HTTPS / WSS</span>
        <span>Конец пульта / 2026</span>
      </footer>
    </div>
  );
}
