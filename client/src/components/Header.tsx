import type { DashboardState } from '@agent-command-center/shared';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Command, Cpu, LockKeyhole, Radio, UsersRound, WifiOff } from 'lucide-react';
import { useState } from 'react';
import type { ConnectionStatus } from '../hooks/useDashboard';
import { AGENT_NAMES, AGENT_ORDER, AGENT_ROLES } from '../utils/agents';

interface HeaderProps {
  connection: ConnectionStatus;
  cli: DashboardState['cli'] | null;
}

const CONNECTION_LABELS: Record<ConnectionStatus, string> = {
  connecting: 'Настройка канала',
  connected: 'Канал в эфире',
  reconnecting: 'Восстановление',
  disconnected: 'Канал недоступен',
};

export function Header({ connection, cli }: HeaderProps) {
  const [teamOpen, setTeamOpen] = useState(false);
  const connected = connection === 'connected';

  return (
    <header className="app-header">
      <div className="header-topline">
        <span>ЛОКАЛЬНОЕ БЮРО СОГЛАСОВАННЫХ РЕШЕНИЙ</span>
        <span>ВЫПУСК 01 / УЗЕЛ 127.0.0.1</span>
      </div>
      <div className="header-inner">
        <div className="brand" aria-label="Kimi, отдел 06">
          <div className="brand-mark"><Command size={25} strokeWidth={2.4} aria-hidden="true" /></div>
          <div>
            <div className="brand-name">KIMI <span>/</span> ОТДЕЛ 06</div>
            <div className="brand-subtitle">Коллективный интеллект под наблюдением оператора</div>
          </div>
        </div>

        <div className="header-edition" aria-hidden="true">
          <span>ПУЛЬТ</span>
          <strong>06</strong>
          <small>6 АГЕНТОВ<br />1 ЗАДАЧА</small>
        </div>

        <div className="header-statuses">
          <div className="security-chip"><LockKeyhole size={14} /><span>HTTPS / WSS</span></div>
          <div className={`connection-chip connection-chip--${connection}`} title="Состояние защищённого WebSocket-соединения">
            {connected ? <Radio size={15} /> : <WifiOff size={15} />}
            <span>{CONNECTION_LABELS[connection]}</span>
            <i className="connection-dot" aria-hidden="true" />
          </div>
          <div className={`cli-chip ${cli?.available ? 'cli-chip--ready' : 'cli-chip--unavailable'}`}>
            <Cpu size={15} aria-hidden="true" />
            <span>Kimi Code</span>
            <strong>{cli === null ? 'Проверка…' : cli.available ? cli.version ?? 'Доступен' : 'Недоступен'}</strong>
          </div>
          <div className="team-control">
            <button className="icon-text-button" type="button" onClick={() => setTeamOpen((value) => !value)} aria-expanded={teamOpen} aria-controls="team-popover">
              <UsersRound size={16} aria-hidden="true" />
              <span>Личный состав</span>
              <ChevronDown className={teamOpen ? 'rotate-180' : undefined} size={14} aria-hidden="true" />
            </button>
            <AnimatePresence>
              {teamOpen && (
                <motion.div id="team-popover" className="team-popover" initial={{ opacity: 0, y: -8, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                  <div className="popover-kicker">Штатное расписание / 06</div>
                  <h2>Специалисты отдела</h2>
                  <div className="team-popover-list">
                    {AGENT_ORDER.map((id, index) => (
                      <div className="team-popover-item" key={id}>
                        <span>{String(index + 1).padStart(2, '0')}</span>
                        <div><strong>{AGENT_NAMES[id]}</strong><small>{AGENT_ROLES[id]}</small></div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}
