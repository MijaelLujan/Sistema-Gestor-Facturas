import { describe, it, expect } from 'vitest';
import { consumption, amountMinor } from './billing';
import { phoneSchema, reportInput, queryInput, consumptionInput } from '@/shared/contracts';
import { safeReturn, withReturn } from '@/shared/lib/navigation';
import { civilDate, money } from '@/shared/lib/format';
describe('Facturación y contratos', () => {
  it('calcula mayo y abril en metros cúbicos y centavos', () => {
    expect(consumption(262, 250)).toBe(12);
    expect(amountMinor(12, 400)).toBe(4800);
    expect(consumption(250, 232)).toBe(18);
    expect(amountMinor(18, 400)).toBe(7200);
  });
  it('rechaza lecturas negativas o fraccionarias', () => {
    expect(() => consumption(250, 262)).toThrow();
    expect(() => consumption(1.5, 0)).toThrow();
    expect(() => amountMinor(-1, 400)).toThrow();
  });
  it('normaliza el celular y valida los ocho dígitos', () => {
    expect(phoneSchema.parse('+591 7000 0000')).toBe('70000000');
    expect(phoneSchema.safeParse('700000').success).toBe(false);
  });
  it('valida el reporte incluyendo su límite y clave de envío', () => {
    const base = { invoiceId: 'demo-main-2026-4', submissionKey: crypto.randomUUID() };
    expect(reportInput.safeParse({ ...base, description: '  ' }).success).toBe(false);
    expect(reportInput.safeParse({ ...base, description: 'x'.repeat(301) }).success).toBe(false);
    expect(reportInput.parse({ ...base, description: ' Revisar lectura. ' }).description).toBe(
      'Revisar lectura.',
    );
  });
  it('valida filtros y rangos de meses', () => {
    expect(queryInput.safeParse({ sort: 'random' }).success).toBe(false);
    expect(consumptionInput.safeParse({ from: '2026-05', to: '2026-03' }).success).toBe(false);
  });
  it('formatea dinero y vencimientos civiles sin cambiar de día', () => {
    expect(money(4800)).toBe('Bs 48,00');
    expect(civilDate('2026-06-10')).toBe('10 jun 2026');
  });
});
describe('Retorno de navegación', () => {
  it('conserva consultas internas', () => {
    const path = '/buscar?q=mayo&status=pending&sort=oldest';
    expect(safeReturn(path)).toBe(path);
    expect(withReturn('/facturas/a', path)).toContain(encodeURIComponent(path));
  });
  it.each([
    'https://evil.test',
    '//evil.test',
    '/\\evil.test',
    '/api/auth/logout',
    '/acceso',
    '/historial\nLocation: x',
  ])('rechaza destinos inesperados: %s', (value) => {
    expect(safeReturn(value)).toBe('/facturas');
  });
});
