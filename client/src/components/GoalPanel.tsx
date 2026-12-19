import type { DashboardState } from '@agent-command-center/shared';
import { motion } from 'motion/react';
import { ArrowRight, CircleAlert, LoaderCircle, Play, RotateCcw, Square, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { PendingAction } from '../hooks/useDashboard';

const MIN_GOAL_LENGTH = 8;
const MAX_GOAL_LENGTH = 4000;

interface GoalPanelProps {
  run: DashboardState['run'];
  cliAvailable: boolean;
  pendingAction: PendingAction;
  requestError: string | null;
  onStart: (goal: string) => Promise<boolean>;
  onStop: (runId: string) => Promise<boolean>;
  onResetContext: () => Promise<boolean>;
  onClearError: () => void;
}

export function GoalPanel({ run, cliAvailable, pendingAction, requestError, onStart, onStop, onResetContext, onClearError }: GoalPanelProps) {
  const [goal, setGoal] = useState('');
  const [showValidation, setShowValidation] = useState(false);
  const trimmedGoal = goal.trim();
  const isValid = trimmedGoal.length >= MIN_GOAL_LENGTH;
  const isRunning = run?.status === 'running';
  const isStarting = pendingAction === 'start';
  const isStopping = pendingAction === 'stop';
  const isResetting = pendingAction === 'reset';
  const startDisabled = !isValid || !cliAvailable || Boolean(isRunning) || pendingAction !== null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowValidation(true);
    if (startDisabled) return;
    const started = await onStart(trimmedGoal);
    if (started) {
      setGoal('');
      setShowValidation(false);
    }
  };

  return (
    <motion.section className="panel goal-panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} aria-labelledby="goal-title">
      <div className="goal-index" aria-hidden="true">01</div>
      <div className="goal-intro">
        <div className="section-kicker">Бланк задания / вход 01</div>
        <h1 id="goal-title">Шесть мнений.<br /><em>Один работающий ответ.</em></h1>
        <p>Оператор ставит цель. Отдел исследует её с трёх независимых позиций, проверяет и сдаёт единый результат.</p>
        <div className="goal-sequence" aria-label="Последовательность работы">
          <span>Цель</span><ArrowRight size={13} /><span>Разбор</span><ArrowRight size={13} /><span>Синтез</span>
        </div>
      </div>

      <form className="goal-form" onSubmit={submit} noValidate>
        <div className="goal-form-heading">
          <label htmlFor="goal">Что поручим отделу?</label>
          {run && <span className={`run-state run-state--${run.status}`}>{isRunning ? 'Задание в работе' : 'Форма готова'}</span>}
        </div>
        <div className={`textarea-shell ${showValidation && !isValid ? 'textarea-shell--invalid' : ''}`}>
          <textarea
            id="goal"
            value={goal}
            maxLength={MAX_GOAL_LENGTH}
            rows={5}
            onChange={(event) => {
              setGoal(event.target.value);
              if (requestError) onClearError();
            }}
            onBlur={() => setShowValidation(true)}
            placeholder="Например: разберите продуктовую идею, найдите слабые места и соберите практичный план проверки за две недели."
            aria-invalid={showValidation && !isValid}
            aria-describedby="goal-hint"
          />
          <span className="character-count">{goal.length} / {MAX_GOAL_LENGTH}</span>
        </div>
        <div className="goal-form-footer">
          <div id="goal-hint" className={`goal-hint ${showValidation && !isValid ? 'goal-hint--error' : ''}`}>
            {!cliAvailable ? 'Запуск недоступен: Kimi Code CLI не найден.' : showValidation && !isValid ? `Нужно не меньше ${MIN_GOAL_LENGTH} символов.` : 'Enter — новая строка. Отправка — кнопкой.'}
          </div>
          <div className="goal-actions">
            {!isRunning && (
              <button className="button button--secondary" type="button" title="Начать следующие запросы с чистого контекста" disabled={pendingAction !== null} onClick={() => void onResetContext()}>
                {isResetting ? <LoaderCircle className="spin" size={16} /> : <RotateCcw size={15} />}
                {isResetting ? 'Сброс…' : 'Новый контекст'}
              </button>
            )}
            {isRunning && run && (
              <button className="button button--danger" type="button" disabled={pendingAction !== null} onClick={() => void onStop(run.id)}>
                {isStopping ? <LoaderCircle className="spin" size={17} /> : <Square size={15} fill="currentColor" />}
                {isStopping ? 'Стоп…' : 'Стоп'}
              </button>
            )}
            <button className="button button--primary" type="submit" disabled={startDisabled}>
              {isStarting ? <LoaderCircle className="spin" size={18} /> : <Play size={17} fill="currentColor" />}
              {isStarting ? 'Передаём…' : isRunning ? 'Отдел занят' : 'Передать в работу'}
            </button>
          </div>
        </div>
        {requestError && (
          <motion.div className="request-error" role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
            <CircleAlert size={17} /><span>{requestError}</span>
            <button type="button" onClick={onClearError} aria-label="Закрыть сообщение об ошибке"><X size={16} /></button>
          </motion.div>
        )}
      </form>
    </motion.section>
  );
}
