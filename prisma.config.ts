import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';
config({ path: process.env.ENV_FILE ?? '.env.local', quiet: true });
export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: env('DIRECT_URL') },
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
});
