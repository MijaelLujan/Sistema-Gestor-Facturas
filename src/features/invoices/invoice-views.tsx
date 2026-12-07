'use client';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { useResource } from '@/features/common/use-resource';
import { invoiceSchema, summarySchema, calculationSchema } from '@/shared/contracts';
import { Heading, useAccount } from '@/components/layout/app-shell';
import {
  ActionLink,
  Button,
  Badge,
  Empty,
  ErrorState,
  Loading,
  Notice,
  TextLink,
  Tooltip,
} from '@/components/ui/ui';
import { InvoiceCard } from '@/components/ui/invoice-card';
import { money, period, civilDate, comparison, months } from '@/shared/lib/format';
import { safeReturn, withReturn } from '@/shared/lib/navigation';
import { downloadInvoiceSummary } from './summary-export';
import { PdfReportDemo } from './pdf-report-demo';
import { Pagination } from '@/components/ui/pagination';
import { paginate } from '@/shared/lib/pagination';
const invoicesSchema = z.array(invoiceSchema);
export function InvoicesView() {
  const account = useAccount();
  const invoices = useResource('invoices', invoicesSchema);
  const balance = useResource('account/summary', summarySchema);
  const params = useSearchParams();
  const filter = params.get('status');
  const rows = invoices.state.status === 'success' ? invoices.state.data : [];
  const pendingCount = rows.filter((invoice) => invoice.paymentStatus === 'pending').length;
  const activeFilter = ['pending', 'paid', 'all'].includes(filter ?? '')
    ? filter!
    : pendingCount
      ? 'pending'
      : 'all';
  const visible = rows.filter(
    (invoice) => activeFilter === 'all' || invoice.paymentStatus === activeFilter,
  );
  const pagination = paginate(visible, params.get('page'));
  const origin = `/facturas?${params}`;
  function setFilter(status: string) {
    const next = new URLSearchParams(params);
    next.set('status', status);
    next.delete('page');
    window.history.pushState(null, '', `/facturas?${next}`);
  }
  return (
    <>
      <Heading
        title="Mis facturas"
        description={`Cuenta del servicio · ${account.serviceNumber} · Celular +591 ${account.phone}`}
      />
      <div className="account-summary">
        {balance.state.status === 'loading' ? (
          <Loading label="Cargando saldo…" />
        ) : balance.state.status === 'error' ? (
          <ErrorState message={balance.state.error.message} retry={balance.retry} />
        ) : (
          <section className="card stack" aria-label="Estado de cuenta">
            <div className="between">
              <h2>Estado de cuenta</h2>
              <span
                className="small"
                style={{
                  color: balance.state.data.pendingCount ? 'var(--warning)' : 'var(--success)',
                }}
              >
                {balance.state.data.pendingCount ? 'Con deuda' : 'Al día'}
              </span>
            </div>
            <p className="amount">
              <small>Bs </small>
              {money(balance.state.data.balanceMinor).slice(3)}
            </p>
            <p className="small muted">
              {balance.state.data.pendingCount
                ? `Tienes ${balance.state.data.pendingCount} factura${balance.state.data.pendingCount > 1 ? 's' : ''} pendiente${balance.state.data.pendingCount > 1 ? 's' : ''}.`
                : 'No tienes facturas pendientes.'}
            </p>
          </section>
        )}
      </div>
      <section className="stack recent-invoices" aria-labelledby="recent">
        <h2 id="recent">Tus facturas</h2>
        {invoices.state.status === 'loading' ? (
          <Loading label="Cargando facturas…" />
        ) : invoices.state.status === 'error' ? (
          <ErrorState message={invoices.state.error.message} retry={invoices.retry} />
        ) : invoices.state.data.length ? (
          <>
            <div className="view-options" role="group" aria-label="Estado de las facturas">
              <Button
                variant={activeFilter === 'pending' ? 'primary' : 'secondary'}
                aria-pressed={activeFilter === 'pending'}
                onClick={() => setFilter('pending')}
              >
                Por pagar ({pendingCount})
              </Button>
              <Button
                variant={activeFilter === 'paid' ? 'primary' : 'secondary'}
                aria-pressed={activeFilter === 'paid'}
                onClick={() => setFilter('paid')}
              >
                Pagadas ({rows.length - pendingCount})
              </Button>
              <Button
                variant={activeFilter === 'all' ? 'primary' : 'secondary'}
                aria-pressed={activeFilter === 'all'}
                onClick={() => setFilter('all')}
              >
                Todas ({rows.length})
              </Button>
            </div>
            <p className="muted" aria-live="polite">
              {activeFilter === 'pending'
                ? 'Facturas por pagar'
                : activeFilter === 'paid'
                  ? 'Facturas pagadas'
                  : 'Todas las facturas'}{' '}
              · {visible.length}
            </p>
            {!visible.length && <p>No hay facturas en este grupo.</p>}
            {pagination.items.map((invoice) => (
              <InvoiceCard key={invoice.id} invoice={invoice} from={origin} />
            ))}
            <Pagination
              {...pagination}
              label="facturas"
              onPageChange={(page) => {
                const next = new URLSearchParams(params);
                next.set('status', activeFilter);
                next.set('page', String(page));
                window.history.pushState(null, '', `/facturas?${next}`);
              }}
            />
            <TextLink href="/buscar">Buscar por mes o año</TextLink>
            <Button
              variant="secondary"
              onClick={() => downloadInvoiceSummary(account.serviceNumber, rows)}
            >
              Descargar resumen CSV
            </Button>
            <p className="help-text">
              Incluye todos los meses de la cuenta, su consumo, importe y estado de pago. Puedes
              abrirlo en una hoja de cálculo e imprimirlo. No sustituye un comprobante de pago.
            </p>
            <PdfReportDemo serviceNumber={account.serviceNumber} />
          </>
        ) : (
          <Empty title="Aún no hay facturas">
            Las facturas de tu cuenta aparecerán aquí cuando estén disponibles.
          </Empty>
        )}
      </section>
      <p className="small muted workspace-note">
        Datos de evaluación · Importes y tarifas de ejemplo.
      </p>
    </>
  );
}
export function DetailView({ id, from }: { id: string; from: string }) {
  const account = useAccount();
  const { state, retry } = useResource(`invoices/${encodeURIComponent(id)}`, invoiceSchema);
  const back = safeReturn(from);
  const label = back.startsWith('/buscar')
    ? 'Resultados'
    : back.startsWith('/historial')
      ? 'Historial'
      : 'Facturas';
  if (state.status === 'loading')
    return (
      <>
        <Heading title="Detalle de factura" back={back} backLabel={label} />
        <Loading />
      </>
    );
  if (state.status === 'error')
    return (
      <>
        <Heading title="Detalle de factura" back={back} backLabel={label} />
        <ErrorState message={state.error.message} retry={retry} />
      </>
    );
  const invoice = state.data;
  return (
    <>
      <Heading
        title="Detalle de factura"
        description={`${period(invoice)} · Cuenta ${account.serviceNumber}`}
        back={back}
        backLabel={label}
      />
      <section className="card stack">
        <div className="between">
          <h2>Total de la factura</h2>
          <Badge kind={invoice.paymentStatus} />
        </div>
        <p className="amount">
          <small>Bs </small>
          {money(invoice.totalMinor).slice(3)}
        </p>
        <p className="small muted">Vencimiento · {civilDate(invoice.dueDate)}</p>
      </section>
      <section className="card stack">
        <h2>Consumo del mes</h2>
        <dl className="data-list">
          <div>
            <dt>Volumen consumido</dt>
            <dd>{invoice.volumeM3} m³</dd>
          </div>
          <div>
            <dt>Tarifa por m³</dt>
            <dd>{money(invoice.rateMinorPerM3)}</dd>
          </div>
          <div>
            <dt>Mes anterior</dt>
            <dd>
              {invoice.previousVolumeM3 === null ? 'Sin datos' : `${invoice.previousVolumeM3} m³`}
            </dd>
          </div>
        </dl>
      </section>
      <Notice title="Comparación mensual">
        {comparison(invoice.volumeM3, invoice.previousVolumeM3)}
      </Notice>
      <ActionLink href={withReturn(`/facturas/${invoice.id}/calculo`, back)}>
        Ver cómo se calcula
      </ActionLink>
      <PdfReportDemo serviceNumber={account.serviceNumber} invoiceId={invoice.id} />
    </>
  );
}
export function CalculationView({ id, from }: { id: string; from: string }) {
  const { state, retry } = useResource(
    `invoices/${encodeURIComponent(id)}/calculation`,
    calculationSchema,
  );
  const back = withReturn(`/facturas/${id}`, safeReturn(from));
  if (state.status === 'loading')
    return (
      <>
        <Heading title="Cálculo del consumo" back={back} backLabel="Detalle de factura" />
        <Loading />
      </>
    );
  if (state.status === 'error')
    return (
      <>
        <Heading title="Cálculo del consumo" back={back} backLabel="Detalle de factura" />
        <ErrorState message={state.error.message} retry={retry} />
      </>
    );
  const { invoice, comparison: rows } = state.data;
  return (
    <>
      <Heading
        title="Cálculo del consumo"
        description={period(invoice)}
        back={back}
        backLabel="Detalle de factura"
      />
      <section className="formula">
        <h2>1 · Consumo del mes</h2>
        <p className="small muted">Lectura actual − lectura anterior</p>
        <strong>
          {invoice.currentReadingM3} − {invoice.previousReadingM3} = {invoice.volumeM3} m³
        </strong>
        <details>
          <summary>Lecturas del medidor</summary>
          <div className="stack">
            <dl className="data-list">
              <div>
                <dt>Lectura actual</dt>
                <dd>{invoice.currentReadingM3} m³</dd>
              </div>
              <div>
                <dt>Lectura anterior</dt>
                <dd>{invoice.previousReadingM3} m³</dd>
              </div>
            </dl>
            <p className="help-text">
              La lectura anterior es el valor del medidor registrado al cierre del mes pasado.
              <Tooltip label="Acerca de la lectura anterior">
                Se resta de la lectura actual para obtener el consumo del periodo.
              </Tooltip>
            </p>
          </div>
        </details>
      </section>
      <Notice title="¿Qué significa m³?">
        Un metro cúbico equivale a 1.000 litros de agua. En esta factura se registraron{' '}
        {invoice.volumeM3} m³: {new Intl.NumberFormat('es-BO').format(invoice.volumeM3 * 1000)}{' '}
        litros. Cada m³ cuesta {money(invoice.rateMinorPerM3)}.
      </Notice>
      <section className="formula">
        <h2>2 · Importe por consumo</h2>
        <p className="small muted">Consumo × tarifa por m³</p>
        <strong>
          {invoice.volumeM3} m³ × {money(invoice.rateMinorPerM3)} = {money(invoice.totalMinor)}
        </strong>
      </section>
      <section className="card stack">
        <h2>Comparación por mes</h2>
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Consumo, tarifa e importe de {invoice.year}</caption>
            <thead>
              <tr>
                <th scope="col">Mes</th>
                <th scope="col">m³</th>
                <th scope="col">Bs/m³</th>
                <th scope="col">Importe (Bs)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.month} aria-current={row.month === invoice.month ? 'true' : undefined}>
                  <th scope="row">{months[row.month - 1]}</th>
                  <td>{row.volumeM3}</td>
                  <td>{money(row.rateMinorPerM3).slice(3)}</td>
                  <td>{money(row.totalMinor).slice(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="help-text">
          La tarifa del ejemplo es de Bs 4,00 por m³. Este cálculo no incluye otros cargos.
        </p>
      </section>
    </>
  );
}
