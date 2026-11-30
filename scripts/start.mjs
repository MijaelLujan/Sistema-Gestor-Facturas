import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { config } from 'dotenv';

config({ path: process.env.ENV_FILE ?? '.env.local', quiet: true });
const portIndex = process.argv.indexOf('--port');
const port = portIndex >= 0 ? process.argv[portIndex + 1] : (process.env.PORT ?? '3000');
if (!/^\d+$/.test(port ?? '') || Number(port) < 1 || Number(port) > 65535) {
  throw new Error('Indica un puerto válido con --port.');
}
const root = resolve('.next/standalone');
if (!existsSync(resolve(root, 'server.js'))) throw new Error('Primero ejecuta npm run build.');
cpSync('public', resolve(root, 'public'), { recursive: true });
cpSync('.next/static', resolve(root, '.next/static'), { recursive: true });
cpSync('certs', resolve(root, 'certs'), { recursive: true });
const child = spawn(process.execPath, [resolve(root, 'server.js')], {
  stdio: 'inherit',
  env: { ...process.env, PORT: port, HOSTNAME: process.env.APP_HOST ?? '127.0.0.1' },
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
child.on('error', () => {
  console.error('No se pudo iniciar el servidor.');
  process.exitCode = 1;
});
