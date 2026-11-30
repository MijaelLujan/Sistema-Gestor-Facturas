import { config } from 'dotenv';
config({ path: process.env.ENV_FILE ?? '.env.local', quiet: true });
import type { PrismaClient } from '@prisma/client';
import { createDatabaseClient } from '../src/server/db/create-client';
export async function seed(client: PrismaClient) {
  for (const [id, serviceNumber, phone, paid] of [
    ['demo-main', '001234', '70000000', false],
    ['demo-paid', '001235', '70000001', true],
    ['demo-empty', '001236', '70000002', false],
  ] as const) {
    await client.account.upsert({
      where: { id },
      create: { id, serviceNumber, phone },
      update: {},
    });
    if (id === 'demo-empty') continue;
    const data = [
      {
        year: 2026,
        month: 5,
        previousReadingM3: 250,
        currentReadingM3: 262,
        totalMinor: 4800,
        paymentStatus: paid ? ('paid' as const) : ('pending' as const),
        dueDate: new Date('2026-06-10T00:00:00Z'),
        isAtypical: false,
      },
      {
        year: 2026,
        month: 4,
        previousReadingM3: 232,
        currentReadingM3: 250,
        totalMinor: 7200,
        paymentStatus: 'paid' as const,
        dueDate: new Date('2026-05-10T00:00:00Z'),
        isAtypical: true,
      },
      {
        year: 2026,
        month: 3,
        previousReadingM3: 222,
        currentReadingM3: 232,
        totalMinor: 4000,
        paymentStatus: 'paid' as const,
        dueDate: new Date('2026-04-10T00:00:00Z'),
        isAtypical: false,
      },
      {
        year: 2025,
        month: 5,
        previousReadingM3: 110,
        currentReadingM3: 119,
        totalMinor: 3600,
        paymentStatus: 'paid' as const,
        dueDate: new Date('2025-06-10T00:00:00Z'),
        isAtypical: false,
      },
    ];
    for (const row of data)
      await client.invoice.upsert({
        where: { accountId_year_month: { accountId: id, year: row.year, month: row.month } },
        create: {
          id: `${id}-${row.year}-${row.month}`,
          accountId: id,
          rateMinorPerM3: 400,
          ...row,
        },
        update: {},
      });
    for (const row of [
      { year: 2026, month: 2, volumeM3: 8 },
      { year: 2025, month: 4, volumeM3: 10 },
    ])
      await client.historicalConsumption.upsert({
        where: { accountId_year_month: { accountId: id, year: row.year, month: row.month } },
        create: { accountId: id, ...row },
        update: {},
      });
  }
}
if (process.argv[1]?.replace(/\\/g, '/').endsWith('prisma/seed.ts')) {
  const db = createDatabaseClient();
  seed(db)
    .then(() =>
      console.log('Datos de evaluación disponibles. Los reportes existentes se conservaron.'),
    )
    .catch(() => {
      console.error('No se pudieron preparar los datos. Revisa la conexión.');
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
