// Sobe uma instância ISOLADA do backend para os testes E2E:
// banco e uploads em apps/e2e/.tmp, recriados do zero a cada execução.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const apiDir = resolve(here, '../../api');
const tmpDir = resolve(here, '../.tmp');
const port = process.env.E2E_API_PORT ?? '8001';

rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(tmpDir, { recursive: true });

const env = {
  ...process.env,
  DJANGO_DB_PATH: resolve(tmpDir, 'e2e.sqlite3'),
  DJANGO_MEDIA_ROOT: resolve(tmpDir, 'media'),
};
const python = (...args) => ['run', '--no-project', 'python', ...args];

for (const args of [python('manage.py', 'migrate', '-v', '0'), python('load.py')]) {
  const r = spawnSync('uv', args, { cwd: apiDir, env, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const server = spawn('uv', python('manage.py', 'runserver', port, '--noreload'), {
  cwd: apiDir,
  env,
  stdio: 'inherit',
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.kill(sig));
server.on('exit', (code) => process.exit(code ?? 0));
