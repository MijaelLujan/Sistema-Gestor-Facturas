import 'server-only';
import type { PrismaClient } from '@prisma/client';
import { createDatabaseClient } from './create-client';
const globalDb = globalThis as unknown as { codesoftDb?: PrismaClient };
let instance: PrismaClient | undefined;
function getClient() {
  instance ??= globalDb.codesoftDb ?? createDatabaseClient();
  if (process.env.NODE_ENV !== 'production') globalDb.codesoftDb = instance;
  return instance;
}
// Lazy initialization keeps build-time module analysis independent of database secrets.
export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value: unknown = Reflect.get(client, property);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
