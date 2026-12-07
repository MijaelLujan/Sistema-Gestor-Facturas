'use client';
import { useState, type CSSProperties } from 'react';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { invoiceSchema, periodSchema } from '@/shared/contracts';
import { useResource } from '@/features/common/use-resource';
import { Heading } from '@/components/layout/app-shell';
import { ActionLink, Badge, Button, Empty, ErrorState, Loading } from '@/components/ui/ui';
import { period, monthKey, months, comparison } from '@/shared/lib/format';
import { withReturn } from '@/shared/lib/navigation';
import { Pagination } from '@/components/ui/pagination';
import { paginate } from '@/shared/lib/pagination';
const listSchema = z.array(invoiceSchema);
export function HistoryView() {
  const [view, setView] = useState<'table' | 'chart'>('table');
  const params = useSearchParams();
  const from = periodSchema.safeParse(params.get('from')).success ? params.get('from')! : '2026-03';
  const to = periodSchema.safeParse(params.get('to')).success ? params.get('to')! : '2026-05';
  const atypical = params.get('atypical') === 'true';
  const month = params.get('month') ?? '';
  const api = new URLSearchParams({ from, to, atypicalOnly: String(atypical) });
  const { state, retry } = useResource(`consumption?${api}`, listSchema);
  function update(patch: Record<string, string>) {
    const next = new URLSearchParams(window.location.search);
    if ('from' in patch || 'to' in patch || 'atypical' in patch) {
      next.delete('page');
      next.delete('month');
    }
    if ('page' in patch) next.delete('month');
    if (patch.month) {
      const index = rows.findIndex((invoice) => monthKey(invoice) === patch.month);
      if (index >= 0) next.set('page', String(Math.floor(index / 6) + 1));
    }
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    window.history.pushState(null, '', `/historial?${next}`);
  }
  const rows = state.status === 'success' ? state.data : [];
  const pagination = paginate(rows, params.get('page'), 6);
  const selected = rows.find((i) => monthKey(i) === month);
  const origin = `/historial?${params}`;
  return (
    <>
      <Heading title="Historial de consumo" description="Compara el consumo de cada mes." />
      <div className="switch-row">
        <div>
          <span id="atypical-label">Solo consumos atípicos</span>
          <p className="small muted">{atypical ? 'Activado' : 'Desactivado'}</p>
        </div>
        <button
          className="switch"
          role="switch"
          aria-checked={atypical}
          aria-labelledby="atypical-label"
          onClick={() => update({ atypical: String(!atypical) })}
        >
          <span />
        </button>
      </div>
      <details className="history-range">
        <summary>Cambiar periodo</summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            update({ from: String(form.get('from')), to: String(form.get('to')), month: '' });
          }}
          key={`${from}:${to}`}
        >
          <div className="two-actions">
            <label className="stack">
              Desde
              <input type="month" name="from" defaultValue={from} max={to} required />
            </label>
            <label className="stack">
              Hasta
              <input type="month" name="to" defaultValue={to} min={from} required />
            </label>
          </div>
          <Button type="submit" variant="secondary">
            Aplicar periodo
          </Button>
        </form>
      </details>
      {state.status === 'loading' ? (
        <Loading label="Cargando consumos…" />
      ) : state.status === 'error' ? (
        <ErrorState message={state.error.message} retry={retry} />
      ) : !rows.length ? (
        <Empty
          title={atypical ? 'Sin consumos atípicos' : 'Sin consumos en este periodo'}
          action={
            <Button
              variant="secondary"
              onClick={() =>
                update(atypical ? { atypical: 'false' } : { from: '2026-03', to: '2026-05' })
              }
            >
              {atypical ? 'Ver todos los meses' : 'Ver periodo de ejemplo'}
            </Button>
          }
        >
          {atypical
            ? 'No hay consumos marcados como atípicos en este periodo.'
            : 'Cambia las fechas para consultar otro periodo.'}
        </Empty>
      ) : (
        <>
          <label className="stack">
            <span className="form-label">Elegir mes</span>
            <select
              value={selected ? monthKey(selected) : ''}
              onChange={(e) => update({ month: e.target.value })}
            >
              <option value="">Selecciona un mes</option>
              {rows.map((invoice) => (
                <option key={invoice.id} value={monthKey(invoice)}>
                  {period(invoice)} · {invoice.volumeM3} m³{invoice.isAtypical ? ' · Atípico' : ''}
                </option>
              ))}
            </select>
          </label>
          <section className="card stack" aria-labelledby="chart-title">
            <div className="between">
              <h2 id="chart-title">Consumo mensual</h2>
              <span className="small muted">m³</span>
            </div>
            <div className="view-options" role="group" aria-label="Presentación del historial">
              <Button
                variant={view === 'table' ? 'primary' : 'secondary'}
                aria-pressed={view === 'table'}
                onClick={() => setView('table')}
              >
                Tabla
              </Button>
              <Button
                variant={view === 'chart' ? 'primary' : 'secondary'}
                aria-pressed={view === 'chart'}
                onClick={() => setView('chart')}
              >
                Gráfico
              </Button>
            </div>
            {view === 'chart' ? (
              <>
                <div className="chart" aria-label="Selecciona un mes para consultar su consumo">
                  {pagination.items.map((invoice) => (
                    <button
                      key={invoice.id}
                      className="chart-button"
                      aria-pressed={selected?.id === invoice.id}
                      aria-label={`${period(invoice)}, ${invoice.volumeM3} metros cúbicos${invoice.isAtypical ? ', consumo atípico' : ''}`}
                      onClick={() => update({ month: monthKey(invoice) })}
                    >
                      <strong>{invoice.volumeM3} m³</strong>
                      <span
                        className={`bar ${invoice.isAtypical ? 'atypical' : ''}`}
                        style={
                          {
                            '--bar-ratio': Math.max(
                              0.08,
                              invoice.volumeM3 / Math.max(...rows.map((r) => r.volumeM3)),
                            ),
                          } as CSSProperties
                        }
                      />
                      <span className="month">
                        {months[invoice.month - 1].slice(0, 3)}
                        {from.slice(0, 4) !== to.slice(0, 4) ? ` ${invoice.year}` : ''}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="small muted">Las barras con rayas indican consumo atípico.</p>
              </>
            ) : (
              <div className="table-wrap">
                <table className="history-table">
                  <caption className="sr-only">Consumos del periodo consultado</caption>
                  <thead>
                    <tr>
                      <th scope="col">Periodo</th>
                      <th scope="col">Consumo</th>
                      <th scope="col">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagination.items.map((i) => (
                      <tr key={i.id} aria-current={selected?.id === i.id ? 'true' : undefined}>
                        <th scope="row">
                          <button
                            className="month-choice"
                            aria-pressed={selected?.id === i.id}
                            onClick={() => update({ month: monthKey(i) })}
                          >
                            {period(i)}
                          </button>
                        </th>
                        <td>{i.volumeM3} m³</td>
                        <td>{i.isAtypical ? 'Atípico' : 'Habitual'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="help-text">Selecciona el nombre de un mes para abrir su detalle.</p>
              </div>
            )}
            <Pagination
              {...pagination}
              label="consumos"
              onPageChange={(page) => update({ page: String(page) })}
            />
          </section>
          {selected ? (
            <section
              className={`month-detail ${selected.isAtypical ? 'atypical' : ''}`}
              aria-label="Detalle del mes seleccionado"
            >
              <div className="between">
                <h2>{period(selected)}</h2>
                {selected.isAtypical ? (
                  <Badge kind="atypical" />
                ) : (
                  <span className="small">Seleccionado</span>
                )}
              </div>
              <p className="volume">{selected.volumeM3} m³</p>
              <p className="small">{comparison(selected.volumeM3, selected.previousVolumeM3)}</p>
              {selected.isAtypical && (
                <>
                  <p className="help-text">
                    Este mes está marcado para revisión en los datos del ejemplo. La marca por sí
                    sola no indica una fuga.
                  </p>
                  <ActionLink href={withReturn(`/reportar/${selected.id}`, origin)}>
                    Reportar consumo
                  </ActionLink>
                </>
              )}
              <ActionLink secondary href={withReturn(`/facturas/${selected.id}`, origin)}>
                Ver factura de {months[selected.month - 1].toLowerCase()}
              </ActionLink>
            </section>
          ) : (
            <p className="small muted">
              Selecciona un mes en el gráfico o en la lista para ver su detalle.
            </p>
          )}
        </>
      )}
    </>
  );
}
