import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { projectRoot } from './agents.js';

const execFileAsync = promisify(execFile);
const cliCommand = process.env.KIMI_CLI_PATH || 'kimi';
const agentTimeoutMs = Number(process.env.KIMI_AGENT_TIMEOUT_MS || 300_000);

interface RunKimiOptions {
  profilePath: string;
  prompt: string;
  sessionId: string | null;
  signal: AbortSignal;
  onOutput: (output: string) => void;
}

interface KimiResult {
  output: string;
  sessionId: string | null;
}

function abortError(): Error {
  const error = new Error('Запуск остановлен пользователем');
  error.name = 'AbortError';
  return error;
}

function extractText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part) => {
      if (typeof part === 'string') return part;
      if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') {
        return part.text;
      }
      return '';
    })
    .filter(Boolean)
    .join('\n');
}

function stopProcessTree(child: ChildProcess): void {
  if (child.exitCode !== null || child.signalCode !== null) return;

  if (process.platform === 'win32' && child.pid) {
    const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    killer.on('error', () => child.kill('SIGTERM'));
    return;
  }

  child.kill('SIGTERM');
  const forceKill = setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }, 3_000);
  forceKill.unref();
}

export async function getKimiVersion(): Promise<string> {
  const { stdout } = await execFileAsync(cliCommand, ['--version'], {
    timeout: 10_000,
    windowsHide: true,
    maxBuffer: 1024 * 1024,
  });
  return stdout.trim();
}

export async function runKimiAgent(options: RunKimiOptions): Promise<KimiResult> {
  const { profilePath, prompt, sessionId: resumeSessionId, signal, onOutput } = options;
  if (signal.aborted) throw abortError();

  const args = [
    '-p',
    prompt,
    ...(resumeSessionId ? ['--session', resumeSessionId] : ['--agent-file', profilePath]),
    '--output-format',
    'stream-json',
  ];

  const child = spawn(cliCommand, args, {
    cwd: projectRoot,
    env: process.env,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  let sessionId: string | null = resumeSessionId;
  let stderr = '';
  let timedOut = false;
  let settled = false;

  const abort = () => stopProcessTree(child);
  signal.addEventListener('abort', abort, { once: true });

  const timeout = setTimeout(() => {
    timedOut = true;
    stopProcessTree(child);
  }, agentTimeoutMs);

  child.stderr.on('data', (chunk: Buffer) => {
    stderr = `${stderr}${chunk.toString('utf8')}`.slice(-16_000);
  });

  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  lines.on('line', (line) => {
    if (!line.trim()) return;
    try {
      const event = JSON.parse(line) as Record<string, unknown>;
      if (event.type === 'session.resume_hint' && typeof event.session_id === 'string') {
        sessionId = event.session_id;
      }
      if (event.role === 'assistant' && !event.tool_calls) {
        const text = extractText(event.content);
        if (text) {
          output = text;
          onOutput(output);
        }
      }
    } catch {
      stderr = `${stderr}\nНекорректная строка stream-json: ${line.slice(0, 500)}`.slice(-16_000);
    }
  });

  try {
    await new Promise<void>((resolve, reject) => {
      child.once('error', (error) => {
        if (settled) return;
        settled = true;
        if ('code' in error && error.code === 'ENOENT') {
          reject(new Error('Kimi Code CLI не найден. Проверьте установку или KIMI_CLI_PATH.'));
          return;
        }
        reject(error);
      });

      child.once('close', (code) => {
        if (settled) return;
        settled = true;
        if (signal.aborted) {
          reject(abortError());
          return;
        }
        if (timedOut) {
          reject(new Error(`Агент превысил лимит ${Math.round(agentTimeoutMs / 1000)} секунд`));
          return;
        }
        if (code !== 0) {
          const detail = stderr.trim().split('\n').slice(-5).join('\n');
          reject(new Error(detail || `Kimi Code завершился с кодом ${code ?? 'unknown'}`));
          return;
        }
        if (!output.trim()) {
          reject(new Error('Kimi Code завершился без финального ответа'));
          return;
        }
        resolve();
      });
    });

    return { output, sessionId };
  } finally {
    settled = true;
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
    lines.close();
    if (child.exitCode === null && child.signalCode === null) stopProcessTree(child);
  }
}
