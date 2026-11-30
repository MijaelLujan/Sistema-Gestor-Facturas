import { config } from 'dotenv';
config({ path: '.env.local', quiet: true });
export function testEnvironment() {
  const original = process.env.DIRECT_URL;
  if (!original) throw new Error('Configure DIRECT_URL');
  const direct = new URL(process.env.TEST_DATABASE_URL || original);
  if (!process.env.TEST_DATABASE_URL) direct.searchParams.set('schema', 'codesoft_test');
  const schema = direct.searchParams.get('schema');
  if (!schema || !/^codesoft_[a-z0-9_]*test$/.test(schema))
    throw new Error('Tests require an isolated codesoft_*test schema');
  const runtime = new URL(direct);
  runtime.searchParams.delete('pgbouncer');
  return {
    DATABASE_URL: runtime.toString(),
    DIRECT_URL: direct.toString(),
    AUTH_PROVIDER: 'demo',
    DEMO_CODE: '246816',
    EVALUATION_ENABLED: 'true',
    APP_ORIGIN: 'http://127.0.0.1:3100',
  };
}
