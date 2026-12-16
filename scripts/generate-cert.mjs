import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const certDirectory = path.join(root, 'certs');
const cert = path.join(certDirectory, 'localhost-cert.pem');
const key = path.join(certDirectory, 'localhost-key.pem');
const config = path.join(certDirectory, 'openssl.cnf');
const force = process.argv.includes('--force');

if (existsSync(cert) && existsSync(key) && !force) {
  console.log('HTTPS-сертификат уже существует. Для пересоздания: npm run cert -- --force');
  process.exit(0);
}

function locateOpenSSL() {
  const candidates = [process.env.OPENSSL_PATH, 'openssl'].filter(Boolean);
  if (process.platform === 'win32') {
    const git = spawnSync('git', ['--exec-path'], { encoding: 'utf8' });
    if (git.status === 0) {
      candidates.push(path.resolve(git.stdout.trim(), '../../../usr/bin/openssl.exe'));
    }
    candidates.push('C:\\Program Files\\Git\\usr\\bin\\openssl.exe');
  }

  for (const candidate of candidates) {
    const check = spawnSync(candidate, ['version'], { stdio: 'ignore' });
    if (!check.error && check.status === 0) return candidate;
  }
  throw new Error('OpenSSL не найден. Установите его или задайте OPENSSL_PATH.');
}

const openssl = locateOpenSSL();
mkdirSync(certDirectory, { recursive: true });
const result = spawnSync(openssl, [
  'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
  '-keyout', key,
  '-out', cert,
  '-days', '825',
  '-config', config,
], { cwd: root, stdio: 'inherit' });

if (result.error || result.status !== 0) {
  throw result.error || new Error(`OpenSSL завершился с кодом ${result.status}`);
}

try {
  chmodSync(key, 0o600);
} catch {
}

const verification = spawnSync(openssl, ['x509', '-in', cert, '-noout', '-subject', '-ext', 'subjectAltName'], {
  cwd: root,
  stdio: 'inherit',
});
if (verification.status !== 0) throw new Error('Не удалось проверить созданный сертификат');
console.log('Локальный HTTPS-сертификат готов. Закрытый ключ исключён из Git.');
