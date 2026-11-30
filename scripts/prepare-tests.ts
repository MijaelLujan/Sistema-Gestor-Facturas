import { spawnSync } from 'node:child_process';
import { testEnvironment } from './test-environment';
const env = { ...process.env, ...testEnvironment() };
for (const args of [
  ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
  ['--import', 'tsx', 'prisma/seed.ts'],
]) {
  const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
