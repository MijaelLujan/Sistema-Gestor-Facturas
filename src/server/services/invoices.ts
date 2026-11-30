import 'server-only';
import type { Invoice } from '@prisma/client';
import { db } from '@/server/db/client';
import { consumption } from '@/shared/domain/billing';
import { months, monthKey } from '@/shared/lib/format';
import type { InvoiceDto } from '@/shared/contracts';
import { AppError } from './errors';
export async function invoiceDto(invoice: Invoice): Promise<InvoiceDto> {
  const previous =
    invoice.month === 1
      ? { year: invoice.year - 1, month: 12 }
      : { year: invoice.year, month: invoice.month - 1 };
  const key = { accountId: invoice.accountId, ...previous };
  const previousInvoice = await db.invoice.findUnique({ where: { accountId_year_month: key } });
  const historical = previousInvoice
    ? null
    : await db.historicalConsumption.findUnique({ where: { accountId_year_month: key } });
  const {
    id,
    year,
    month,
    previousReadingM3,
    currentReadingM3,
    rateMinorPerM3,
    totalMinor,
    paymentStatus,
    isAtypical,
  } = invoice;
  return {
    id,
    year,
    month,
    previousReadingM3,
    currentReadingM3,
    rateMinorPerM3,
    totalMinor,
    paymentStatus,
    isAtypical,
    dueDate: invoice.dueDate.toISOString().slice(0, 10),
    volumeM3: consumption(currentReadingM3, previousReadingM3),
    previousVolumeM3: previousInvoice
      ? consumption(previousInvoice.currentReadingM3, previousInvoice.previousReadingM3)
      : (historical?.volumeM3 ?? null),
  };
}
export async function getInvoice(accountId: string, id: string) {
  const invoice = await db.invoice.findFirst({ where: { id, accountId } });
  if (!invoice)
    throw new AppError(
      404,
      'INVOICE_NOT_FOUND',
      'No encontramos esta factura en tu cuenta. Vuelve a tus facturas.',
    );
  return invoiceDto(invoice);
}
export async function listInvoices(
  accountId: string,
  query: { q: string; status: 'all' | 'pending' | 'paid'; sort: 'newest' | 'oldest' },
) {
  const rows = await db.invoice.findMany({
    where: { accountId, ...(query.status === 'all' ? {} : { paymentStatus: query.status }) },
    orderBy: [
      { year: query.sort === 'oldest' ? 'asc' : 'desc' },
      { month: query.sort === 'oldest' ? 'asc' : 'desc' },
    ],
  });
  const words = query.q.toLocaleLowerCase('es').split(/\s+/).filter(Boolean);
  return Promise.all(
    rows
      .filter((i) =>
        words.every((word) =>
          `${months[i.month - 1]} ${i.year} ${monthKey(i)}`.toLocaleLowerCase('es').includes(word),
        ),
      )
      .map(invoiceDto),
  );
}
export async function summary(accountId: string) {
  const [pending, invoiceCount] = await Promise.all([
    db.invoice.aggregate({
      where: { accountId, paymentStatus: 'pending' },
      _sum: { totalMinor: true },
      _count: true,
    }),
    db.invoice.count({ where: { accountId } }),
  ]);
  return { balanceMinor: pending._sum.totalMinor ?? 0, pendingCount: pending._count, invoiceCount };
}
export async function calculation(accountId: string, id: string) {
  const invoice = await getInvoice(accountId, id);
  const all = await db.invoice.findMany({
    where: { accountId, year: invoice.year },
    orderBy: { month: 'asc' },
  });
  return {
    invoice,
    comparison: all.map((i) => ({
      year: i.year,
      month: i.month,
      volumeM3: consumption(i.currentReadingM3, i.previousReadingM3),
      rateMinorPerM3: i.rateMinorPerM3,
      totalMinor: i.totalMinor,
    })),
  };
}
export async function history(
  accountId: string,
  query: { from: string; to: string; atypicalOnly: string },
) {
  const all = await db.invoice.findMany({
    where: { accountId, ...(query.atypicalOnly === 'true' ? { isAtypical: true } : {}) },
    orderBy: [{ year: 'asc' }, { month: 'asc' }],
  });
  return Promise.all(
    all.filter((i) => monthKey(i) >= query.from && monthKey(i) <= query.to).map(invoiceDto),
  );
}
