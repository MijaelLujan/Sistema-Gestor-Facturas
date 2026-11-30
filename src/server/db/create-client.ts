// Shared only with Node CLI scripts. Browser code must use the protected client module.
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
export function createDatabaseClient(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('DATABASE_URL is required');
  const url = new URL(connectionString);
  const schema = url.searchParams.get('schema') ?? 'codesoft';
  const remote = url.hostname.endsWith('.supabase.com') || url.hostname.endsWith('.supabase.co');
  // pg URL SSL options would override the explicit verified CA configuration.
  if (remote) {
    for (const key of ['sslmode', 'sslcert', 'sslrootcert', 'sslaccept'])
      url.searchParams.delete(key);
  }
  const adapter = new PrismaPg(
    {
      connectionString: url.toString(),
      max: 5,
      connectionTimeoutMillis: 15000,
      ...(remote
        ? {
            ssl: {
              ca: readFileSync(join(process.cwd(), 'certs', 'supabase-prod-ca-2021.crt'), 'utf8'),
              rejectUnauthorized: true,
            },
          }
        : {}),
    },
    { schema },
  );
  return new PrismaClient({ adapter });
}
