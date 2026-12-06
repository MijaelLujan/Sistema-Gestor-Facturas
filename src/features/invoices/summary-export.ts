import type { InvoiceDto } from '@/shared/contracts';
import { civilDate, money, period } from '@/shared/lib/format';

export function invoiceSummaryCsv(serviceNumber: string, invoices: InvoiceDto[]) {
  const rows = [
    ['Cuenta', 'Periodo', 'Consumo (m³)', 'Importe (Bs)', 'Estado', 'Vencimiento'],
    ...invoices.map((invoice) => [
      serviceNumber,
      period(invoice),
      String(invoice.volumeM3),
      money(invoice.totalMinor).slice(3),
      invoice.paymentStatus === 'paid' ? 'Pagada' : 'Por pagar',
      civilDate(invoice.dueDate),
    ]),
  ];
  return (
    '\uFEFF' +
    rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(';')).join('\r\n')
  );
}

export function downloadInvoiceSummary(serviceNumber: string, invoices: InvoiceDto[]) {
  const url = URL.createObjectURL(
    new Blob([invoiceSummaryCsv(serviceNumber, invoices)], { type: 'text/csv;charset=utf-8' }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `resumen-facturas-${serviceNumber.replace(/[^a-z0-9-]/gi, '')}.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
