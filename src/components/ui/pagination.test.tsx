// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InvoicesView } from '@/features/invoices/invoice-views';
import { SearchView } from '@/features/search/search-view';
import { HistoryView } from '@/features/consumption/history-view';
import { paginate } from '@/shared/lib/pagination';

const fixtures = vi.hoisted(() => ({
  invoices: Array.from({ length: 15 }, (_, index) => ({
    id: `invoice-${index + 1}`,
    year: 2025 + Math.floor(index / 12),
    month: (index % 12) + 1,
    paymentStatus: index < 8 ? 'pending' : 'paid',
    volumeM3: 10 + index,
    previousVolumeM3: 10,
    totalMinor: 4000,
    rateMinorPerM3: 400,
    dueDate: '2026-06-10',
    isAtypical: index === 14,
  })),
}));
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    usePathname: () => '/buscar',
    useSearchParams: () => {
      const query = useSyncExternalStore(
        (listener) => {
          window.addEventListener('popstate', listener);
          return () => window.removeEventListener('popstate', listener);
        },
        () => window.location.search,
      );
      return new URLSearchParams(query);
    },
  };
});
vi.mock('@/components/layout/app-shell', () => ({
  useAccount: () => ({ serviceNumber: '001234', phone: '70000000' }),
  Heading: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock('@/features/common/use-resource', () => ({
  useResource: (path: string) => {
    const query = new URLSearchParams(path.split('?')[1]);
    let data = fixtures.invoices;
    if (query.get('status') && query.get('status') !== 'all')
      data = data.filter((row) => row.paymentStatus === query.get('status'));
    if (query.get('atypicalOnly') === 'true') data = data.filter((row) => row.isAtypical);
    return {
      state: {
        status: 'success',
        data: path === 'account/summary' ? { pendingCount: 8, balanceMinor: 32000 } : data,
      },
      retry: vi.fn(),
    };
  },
}));

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  const push = window.history.pushState.bind(window.history);
  vi.spyOn(window.history, 'pushState').mockImplementation((...args) => {
    push(...args);
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('paginación de los recorridos', () => {
  it('limita páginas inválidas y conserva todos los registros entre páginas', () => {
    expect(paginate([], '99')).toMatchObject({ page: 1, start: 0, end: 0, items: [] });
    for (const input of ['-2', '1.5', 'abc', 'Infinity', '999999999999999999999'])
      expect(paginate(fixtures.invoices, input).page).toBe(1);
    expect(paginate(fixtures.invoices, '99').page).toBe(3);
    expect([1, 2, 3].flatMap((page) => paginate(fixtures.invoices, String(page)).items)).toEqual(
      fixtures.invoices,
    );
  });

  it('pagina también las facturas pendientes y vuelve al inicio al cambiar de grupo', () => {
    render(<InvoicesView />);
    expect((screen.getByRole('button', { name: 'Anterior' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.getByRole('status').textContent).toContain('1–5 de 8');
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('status').textContent).toContain('6–8 de 8');
    expect(screen.getByRole('link', { name: /Junio 2025/ }).getAttribute('href')).toContain(
      'page%3D2',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Pagadas (7)' }));
    expect(screen.getByRole('status').textContent).toContain('1–5 de 7');
    expect(location.search).not.toContain('page=');
  });

  it('mantiene filtros y origen en búsqueda y reinicia la página al ordenar', () => {
    window.history.replaceState(null, '', '/buscar?status=all');
    render(<SearchView />);
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('status').textContent).toContain('6–10 de 15');
    expect(screen.getByRole('link', { name: /Junio 2025/ }).getAttribute('href')).toContain(
      'page%3D2',
    );
    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'oldest' } });
    expect(screen.getByRole('status').textContent).toContain('1–5 de 15');
    expect(location.search).toContain('status=all');
    expect(location.search).toContain('sort=oldest');
    expect(location.search).not.toContain('page=');
  });

  it('pagina tabla y gráfico y lleva a la página del mes elegido', () => {
    render(<HistoryView />);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('status').textContent).toContain('7–12 de 15');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2026-03' } });
    expect(screen.getByRole('status').textContent).toContain('13–15 de 15');
    expect(screen.getByRole('heading', { name: 'Marzo 2026' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Gráfico' }));
    expect(document.querySelectorAll('.chart-button')).toHaveLength(3);
    expect((screen.getByRole('button', { name: 'Siguiente' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('status').textContent).toContain('1–1 de 1');
    expect(location.search).not.toContain('page=');
    expect(location.search).not.toContain('month=');
  });
});
