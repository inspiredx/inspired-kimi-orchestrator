import https from 'node:https';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { HealthResponse, RunRequest, ServerMessage } from '@agent-command-center/shared';
import { projectRoot } from './agents.js';
import { Orchestrator } from './orchestrator.js';

const port = Number(process.env.PORT || 4173);
const host = '127.0.0.1';
const orchestrator = new Orchestrator();
await orchestrator.initialize();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_request, response) => {
  const health: HealthResponse = {
    ok: orchestrator.getSnapshot().cli.available,
    cliAvailable: orchestrator.getSnapshot().cli.available,
    cliVersion: orchestrator.getSnapshot().cli.version,
    activeRunId: orchestrator.activeId,
  };
  response.json(health);
});

app.get('/api/state', (_request, response) => {
  response.json(orchestrator.getSnapshot());
});

app.get('/api/history', (_request, response) => {
  response.json(orchestrator.getHistory());
});

app.get('/api/history/:id', (request, response) => {
  const entry = orchestrator.getHistoryEntry(request.params.id);
  if (!entry) {
    response.status(404).json({ error: 'Запуск не найден в истории' });
    return;
  }
  response.json(entry);
});

app.post('/api/runs', (request, response) => {
  const body = request.body as Partial<RunRequest>;
  const goal = typeof body.goal === 'string' ? body.goal.trim() : '';
  if (!goal) {
    response.status(400).json({ error: 'Введите непустую цель запуска' });
    return;
  }
  if (goal.length > 12_000) {
    response.status(400).json({ error: 'Цель не должна превышать 12 000 символов' });
    return;
  }

  try {
    const run = orchestrator.start(goal);
    response.status(201).json({ run });
  } catch (error) {
    response.status(409).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

app.post('/api/runs/:id/stop', (request, response) => {
  if (!orchestrator.stop(request.params.id)) {
    response.status(404).json({ error: 'Активный запуск с таким идентификатором не найден' });
    return;
  }
  response.status(202).json({ ok: true });
});

app.post('/api/context/reset', (_request, response) => {
  try {
    orchestrator.resetContext();
    response.json({ ok: true });
  } catch (error) {
    response.status(409).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

const clientDist = path.join(projectRoot, 'client', 'dist');
app.use(express.static(clientDist));
app.use((request, response, next) => {
  if (request.method === 'GET' && !request.path.startsWith('/api/')) {
    response.sendFile(path.join(clientDist, 'index.html'), (error) => {
      if (error) next(error);
    });
    return;
  }
  next();
});

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  console.error(error);
  if (response.headersSent) return;
  response.status(500).json({ error: 'Внутренняя ошибка локального сервера' });
});

const server = https.createServer({
  cert: readFileSync(path.join(projectRoot, 'certs', 'localhost-cert.pem')),
  key: readFileSync(path.join(projectRoot, 'certs', 'localhost-key.pem')),
}, app);
const sockets = new WebSocketServer({ server, path: '/ws' });

sockets.on('connection', (socket) => {
  const snapshot: ServerMessage = { type: 'snapshot', state: orchestrator.getSnapshot() };
  socket.send(JSON.stringify(snapshot));
});

orchestrator.on('event', (message: ServerMessage) => {
  const data = JSON.stringify(message);
  for (const client of sockets.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(data);
  }
});

const heartbeat = setInterval(() => {
  for (const socket of sockets.clients) {
    if (socket.readyState === WebSocket.OPEN) socket.ping();
  }
}, 30_000);
heartbeat.unref();

server.listen(port, host, () => {
  const cli = orchestrator.getSnapshot().cli;
  console.log(`Kimi Command Center: https://localhost:${port}`);
  console.log(cli.available ? `Kimi Code CLI ${cli.version}` : 'Kimi Code CLI не найден');
});

function shutdown(): void {
  if (orchestrator.activeId) orchestrator.stop(orchestrator.activeId);
  clearInterval(heartbeat);
  for (const socket of sockets.clients) socket.terminate();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
