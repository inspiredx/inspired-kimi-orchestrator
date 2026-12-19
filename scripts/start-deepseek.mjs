import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const configDirectory = path.join(projectRoot, '.tools', 'kimi-deepseek');
const configPath = path.join(configDirectory, 'config.toml');
const config = `default_model = "deepseek-flash"
telemetry = false

[providers.deepseek]
type = "openai"
base_url = "https://api.deepseek.com"
api_key_env = "DEEPSEEK_API_KEY"

[models.deepseek-flash]
provider = "deepseek"
model = "deepseek-flash"
max_context_size = 131072
max_output_size = 2048
`;

if (!process.env.DEEPSEEK_API_KEY?.trim()) {
  console.error('Добавьте DEEPSEEK_API_KEY в deepseek.local (пример: deepseek.local.example).');
  process.exit(1);
}

if (!existsSync(configPath)) {
  mkdirSync(configDirectory, { recursive: true });
  writeFileSync(configPath, config, { encoding: 'utf8', flag: 'wx' });
}

const child = spawn(process.execPath, ['server/dist/index.js'], {
  cwd: projectRoot,
  env: { ...process.env, KIMI_CODE_HOME: configDirectory },
  stdio: 'inherit',
  windowsHide: true,
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('error', (error) => {
  console.error(`Не удалось запустить оркестратор: ${error.message}`);
  process.exit(1);
});
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
