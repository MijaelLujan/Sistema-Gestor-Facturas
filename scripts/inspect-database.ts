import { config } from 'dotenv';
config({ path: process.env.ENV_FILE ?? '.env.local', quiet: true });
import { createDatabaseClient } from '../src/server/db/create-client';
async function main() {
  const db = createDatabaseClient(process.env.DIRECT_URL);
  try {
    const rows = await db.$queryRaw<
      { schema_name: string }[]
    >`SELECT schema_name FROM information_schema.schemata WHERE schema_name IN ('public','codesoft','codesoft_test') ORDER BY schema_name`;
    const tables = await db.$queryRaw<
      { table_schema: string; table_name: string }[]
    >`SELECT table_schema,table_name FROM information_schema.tables WHERE table_schema IN ('public','codesoft','codesoft_test') ORDER BY table_schema,table_name`;
    const schema=new URL(process.env.DIRECT_URL!).searchParams.get('schema')??'codesoft';
    const hasApp=tables.some(table=>table.table_schema===schema&&table.table_name==='Account');
    const counts=hasApp?await Promise.all([db.account.count(),db.invoice.count(),db.historicalConsumption.count(),db.consumptionReport.count()]):null;
    console.log(JSON.stringify({ schemas: rows, tables, ...(counts?{records:{accounts:counts[0],invoices:counts[1],historicalConsumptions:counts[2],reports:counts[3]}}:{}) }, null, 2));
  } catch (error: unknown) {
    const url = new URL(process.env.DIRECT_URL!);
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(
      'No se pudo conectar a PostgreSQL:',
      message
        .replaceAll(process.env.DIRECT_URL!, '[connection]')
        .replaceAll(decodeURIComponent(url.password), '[password]'),
    );
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}
void main();
