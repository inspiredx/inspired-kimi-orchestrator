import type { DashboardState, ServerMessage } from '@agent-command-center/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRun, fetchDashboardState, getErrorMessage, resetContextRequest, stopRunRequest } from '../utils/api';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
export type PendingAction = 'start' | 'stop' | 'reset' | null;

const MAX_EVENTS = 300;
const MAX_RECONNECT_DELAY = 15_000;

function webSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function useDashboard() {
  const [dashboard, setDashboard] = useState<DashboardState | null>(null);
  const [connection, setConnection] = useState<ConnectionStatus>('connecting');
  const [loading, setLoading] = useState(true);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [attempt, setAttempt] = useState(0);
  const receivedLiveState = useRef(false);

  useEffect(() => {
    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let retryCount = 0;
    const abortController = new AbortController();

    receivedLiveState.current = false;
    setLoading(true);
    setInitialError(null);
    setConnection('connecting');

    const connect = () => {
      if (disposed) return;
      setConnection(retryCount === 0 ? 'connecting' : 'reconnecting');
      socket = new WebSocket(webSocketUrl());

      socket.onopen = () => {
        if (disposed) return;
        retryCount = 0;
        setConnection('connected');
      };

      socket.onmessage = (message: MessageEvent<string>) => {
        if (disposed) return;
        try {
          const data = JSON.parse(message.data) as ServerMessage;
          receivedLiveState.current = true;
          if (data.type === 'snapshot') {
            setDashboard({ ...data.state, events: data.state.events.slice(-MAX_EVENTS) });
          } else if (data.type === 'event') {
            setDashboard((current) => ({
              ...data.state,
              events: [...(current?.events ?? []), data.event].slice(-MAX_EVENTS),
            }));
          }
          setLoading(false);
          setInitialError(null);
        } catch {
          setInitialError('Сервер отправил данные в неизвестном формате.');
        }
      };

      socket.onerror = () => {
        socket?.close();
      };

      socket.onclose = () => {
        if (disposed) return;
        setConnection('reconnecting');
        const delay = Math.min(MAX_RECONNECT_DELAY, 1000 * 2 ** retryCount);
        retryCount += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };
    };

    fetchDashboardState(abortController.signal)
      .then((state) => {
        if (disposed || receivedLiveState.current) return;
        setDashboard({ ...state, events: state.events.slice(-MAX_EVENTS) });
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (disposed || receivedLiveState.current) return;
        setInitialError(getErrorMessage(error));
        setLoading(false);
        setConnection((current) => (current === 'connected' ? current : 'disconnected'));
      });

    connect();

    return () => {
      disposed = true;
      abortController.abort();
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const startRun = useCallback(async (goal: string): Promise<boolean> => {
    setPendingAction('start');
    setRequestError(null);
    try {
      const run = await createRun(goal);
      setDashboard((current) => (current ? { ...current, run } : current));
      return true;
    } catch (error) {
      setRequestError(getErrorMessage(error));
      return false;
    } finally {
      setPendingAction(null);
    }
  }, []);

  const stopRun = useCallback(async (runId: string): Promise<boolean> => {
    setPendingAction('stop');
    setRequestError(null);
    try {
      await stopRunRequest(runId);
      return true;
    } catch (error) {
      setRequestError(getErrorMessage(error));
      return false;
    } finally {
      setPendingAction(null);
    }
  }, []);

  const resetContext = useCallback(async (): Promise<boolean> => {
    setPendingAction('reset');
    setRequestError(null);
    try {
      await resetContextRequest();
      return true;
    } catch (error) {
      setRequestError(getErrorMessage(error));
      return false;
    } finally {
      setPendingAction(null);
    }
  }, []);

  const clearRequestError = useCallback(() => setRequestError(null), []);

  return {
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
  };
}
