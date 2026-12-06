import { describe, expect, it } from 'vitest';
import type { InvoiceDto } from '@/shared/contracts';
import { invoiceSummaryCsv } from './summary-export';

const invoice: InvoiceDto = {
  id: 'private-id',
  year: 2026,
  month: 5,
  previousReadingM3: 250,
  currentReadingM3: 262,
  volumeM3: 12,
  rateMinorPerM3: 400,
  totalMinor: 4800,
  paymentStatus: 'pending',
  dueDate: '2026-06-10',
  isAtypical: false,
  previousVolumeM3: 18,
};
describe('resumen descargable', () => {
  it('exporta todos los meses y distingue pago de deuda sin tratarlo como comprobante', () => {
    const csv = invoiceSummaryCsv('001234', [
      invoice,
      { ...invoice, month: 4, paymentStatus: 'paid' },
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(3);
    expect(csv).toContain('"Mayo 2026";"12";"48,00";"Por pagar"');
    expect(csv).toContain('"Abril 2026";"12";"48,00";"Pagada"');
    expect(csv).not.toContain('private-id');
  });
  it('escapa las comillas y admite una cuenta sin facturas', () => {
    expect(invoiceSummaryCsv('Cuenta "A"', [invoice])).toContain('"Cuenta ""A"""');
    expect(invoiceSummaryCsv('001234', []).split('\r\n')).toHaveLength(1);
  });
});
