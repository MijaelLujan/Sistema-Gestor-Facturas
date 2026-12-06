// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfReportDemo } from './pdf-report-demo';

vi.mock('@/features/common/use-resource', () => ({
  useResource: () => ({
    state: {
      status: 'success',
      data: [
        { id: 'may', year: 2026, month: 5, totalMinor: 4800 },
        { id: 'apr', year: 2026, month: 4, totalMinor: 7200 },
      ],
    },
    retry: vi.fn(),
  }),
}));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('reporte PDF de demostración', () => {
  it('simula los tres pasos, bloquea duplicados y explica que no descarga ni envía realmente', async () => {
    const external = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<PdfReportDemo serviceNumber="001234" />);
    fireEvent.click(screen.getByRole('button', { name: 'Preparar reporte PDF' }));
    expect(
      (
        screen.getByRole('radio', {
          name: 'Todas las facturas de la cuenta (2)',
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Simular descarga y envío' }));
    expect(
      (screen.getByRole('button', { name: 'Preparando PDF…' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    for (let step = 0; step < 3; step++)
      await act(async () => {
        vi.advanceTimersByTime(600);
      });
    expect(screen.getByRole('heading', { name: 'Simulación completada' })).toBeTruthy();
    expect(screen.getByText(/No se generó un archivo ni se envió un mensaje real/)).toBeTruthy();
    expect(document.querySelector('a[download]')).toBeNull();
    expect(external).not.toHaveBeenCalled();
  });
  it('abre desde el detalle con esa factura seleccionada', () => {
    render(<PdfReportDemo serviceNumber="001234" invoiceId="apr" />);
    fireEvent.click(screen.getByRole('button', { name: 'Preparar reporte PDF' }));
    expect((screen.getByRole('radio', { name: 'Una factura' }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect((screen.getByLabelText('Factura a incluir') as HTMLSelectElement).value).toBe('apr');
    expect(screen.getByText('Abril 2026')).toBeTruthy();
  });
  it('cancela los pasos al cerrar la ventana', async () => {
    const cancelTimer = vi.spyOn(globalThis, 'clearTimeout');
    render(<PdfReportDemo serviceNumber="001234" />);
    fireEvent.click(screen.getByRole('button', { name: 'Preparar reporte PDF' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simular descarga y envío' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(cancelTimer).toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByRole('heading', { name: 'Simulación completada' })).toBeNull();
  });
});
