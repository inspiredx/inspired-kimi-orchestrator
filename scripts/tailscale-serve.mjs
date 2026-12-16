import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const localPort = Number(process.env.PORT || 4173);
const httpsPort = Number(process.env.TAILSCALE_HTTPS_PORT || 443);
const command = process.argv[2] || 'start';
const executable = findTailscale();

if (!Number.isInteger(localPort) || localPort < 1 || localPort > 65535
  || !Number.isInteger(httpsPort) || httpsPort < 1 || httpsPort > 65535) {
  fail('PORT и TAILSCALE_HTTPS_PORT должны быть номерами портов от 1 до 65535.');
}

if (!['start', 'stop', 'status'].includes(command)) {
  fail('Использование: npm run tailscale -- [start|stop|status]');
}

let status = getStatus();
if (command === 'status') {
  run(['serve', 'status']);
  printAddress(status);
  process.exit(0);
}

if (status.BackendState !== 'Running') {
  console.log('Подключите Tailscale в открывшемся окне браузера.');
  run(['up']);
  status = getStatus();
}

if (status.BackendState !== 'Running') {
  fail(`Tailscale не подключён (состояние: ${status.BackendState || 'unknown'}).`);
}

if (command === 'stop') {
  run(['serve', '--yes', `--https=${httpsPort}`, 'off']);
  console.log(`Tailscale Serve отключён для порта ${httpsPort}.`);
  process.exit(0);
}

run([
  'serve',
  '--bg',
  '--yes',
  `--https=${httpsPort}`,
  `https+insecure://127.0.0.1:${localPort}`,
]);
console.log(`Локальное приложение: https://localhost:${localPort}`);
console.log('Если приложение не запущено, выполните npm start в отдельном терминале.');
printAddress(getStatus());

function findTailscale() {
  const candidates = [process.env.TAILSCALE_CLI_PATH];
  if (process.platform === 'win32') {
    candidates.push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Tailscale', 'tailscale.exe'));
  }
  candidates.push('tailscale');

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (candidate.includes(path.sep) || candidate.includes('/')) {
      if (existsSync(candidate)) return candidate;
      continue;
    }
    const result = spawnSync(candidate, ['version'], { encoding: 'utf8' });
    if (!result.error) return candidate;
  }
  fail('Tailscale не найден. Установите https://tailscale.com/download или задайте TAILSCALE_CLI_PATH.');
}

function getStatus() {
  const result = spawnSync(executable, ['status', '--json'], { encoding: 'utf8' });
  if (result.error) fail(`Не удалось запустить Tailscale: ${result.error.message}`);
  if (result.status !== 0) fail(result.stderr || 'Не удалось получить состояние Tailscale.');
  try {
    return JSON.parse(result.stdout);
  } catch {
    fail('Tailscale вернул неожиданный ответ на команду status --json.');
  }
}

function run(args) {
  const result = spawnSync(executable, args, { stdio: 'inherit' });
  if (result.error) fail(`Не удалось запустить Tailscale: ${result.error.message}`);
  if (result.status !== 0) process.exit(result.status || 1);
}

function printAddress(status) {
  const hostname = status.Self?.DNSName?.replace(/\.$/, '');
  if (!hostname) return;
  const port = httpsPort === 443 ? '' : `:${httpsPort}`;
  console.log(`Доступ внутри tailnet: https://${hostname}${port}`);
}

function fail(message) {
  console.error(message.trim());
  process.exit(1);
}
