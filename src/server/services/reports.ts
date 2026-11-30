import 'server-only';
import type { z } from 'zod';
import { db } from '@/server/db/client';
import type { reportInput } from '@/shared/contracts';
import { getInvoice } from './invoices';
import { AppError } from './errors';
export async function getReport(accountId: string, id: string) {
  const row = await db.consumptionReport.findFirst({ where: { id, accountId } });
  if (!row)
    throw new AppError(404, 'REPORT_NOT_FOUND', 'No encontramos este reporte en tu cuenta.');
  return {
    id: row.id,
    invoiceId: row.invoiceId,
    description: row.description,
    status: 'received' as const,
    createdAt: row.createdAt.toISOString(),
    invoice: await getInvoice(accountId, row.invoiceId),
  };
}
export async function createReport(accountId: string, input: z.infer<typeof reportInput>) {
  await getInvoice(accountId, input.invoiceId);
  // PostgreSQL handles simultaneous retries atomically with ON CONFLICT DO NOTHING.
  // An ORM upsert with an empty update can use a read/create fallback and race.
  await db.consumptionReport.createMany({ data: { accountId, ...input }, skipDuplicates: true });
  const row = await db.consumptionReport.findUniqueOrThrow({
    where: { accountId_submissionKey: { accountId, submissionKey: input.submissionKey } },
  });
  if (row.invoiceId !== input.invoiceId || row.description !== input.description)
    throw new AppError(
      409,
      'SUBMISSION_CONFLICT',
      'Este envío ya fue registrado con otros datos. Recarga su confirmación antes de iniciar otro.',
    );
  return getReport(accountId, row.id);
}
