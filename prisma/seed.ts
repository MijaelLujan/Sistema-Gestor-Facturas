import { config } from 'dotenv';
config({ path: process.env.ENV_FILE ?? '.env.local', quiet: true });
import type { PrismaClient } from '@prisma/client';
import { createDatabaseClient } from '../src/server/db/create-client';

// January 2025 through November 2026. Keep the original May/April/March case
// and continuous meter readings: May 2025 = 110 → 119, May 2026 = 250 → 262.
const periods = [
  { year: 2025, volumes: [8, 9, 8, 10, 9, 11, 12, 10, 13, 15, 14, 11] },
  { year: 2026, volumes: [9, 8, 10, 18, 12, 11, 13, 24, 14, 12, 10] },
] as const;
const pendingPeriods = new Set(['2026-5', '2026-8', '2026-10', '2026-11']);
// Explicit example labels, not the result of a leak-detection algorithm.
const atypicalPeriods = new Set(['2025-10', '2026-4', '2026-8']);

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
    let reading = 75;
    const invoices = periods.flatMap(({ year, volumes }) =>
      volumes.map((volume, index) => {
        const month = index + 1;
        const previousReadingM3 = reading;
        reading += volume;
        return {
          id: `${id}-${year}-${month}`,
          accountId: id,
          year,
          month,
          previousReadingM3,
          currentReadingM3: reading,
          rateMinorPerM3: 400,
          totalMinor: volume * 400,
          paymentStatus: !paid && pendingPeriods.has(`${year}-${month}`)
            ? ('pending' as const) : ('paid' as const),
          dueDate: new Date(Date.UTC(year, month, 10)),
          isAtypical: atypicalPeriods.has(`${year}-${month}`),
        };
      }),
    );
    // Add only missing invoices. Existing invoices and their linked reports stay intact.
    await client.invoice.createMany({ data: invoices, skipDuplicates: true });
    for (const row of [
      { year: 2024, month: 12, volumeM3: 7 },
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
