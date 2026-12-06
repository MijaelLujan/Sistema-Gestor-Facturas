'use client';

import { useEffect, useId, useState } from 'react';
import { z } from 'zod';
import { invoiceSchema } from '@/shared/contracts';
import { useResource } from '@/features/common/use-resource';
import { Button, Empty, ErrorState, Loading, Modal, Notice } from '@/components/ui/ui';
import { money, period } from '@/shared/lib/format';

const invoicesSchema = z.array(invoiceSchema);
type Stage = 'review' | 'preparing' | 'download' | 'send' | 'done';
const nextStage: Partial<Record<Stage, Stage>> = {
  preparing: 'download',
  download: 'send',
  send: 'done',
};

export function PdfReportDemo({
  serviceNumber,
  invoiceId,
}: {
  serviceNumber: string;
  invoiceId?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card stack" aria-label="Reporte para facturación">
      <h2>Reporte para facturación</h2>
      <p>
        Prepara un PDF de una factura o de toda la cuenta y compártelo con el responsable por
        WhatsApp.
      </p>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Preparar reporte PDF
      </Button>
      <p className="help-text">
        Demostración: la descarga y el envío se simulan. No se crean archivos ni se envían mensajes.
      </p>
      {open && (
        <ReportDialog
          serviceNumber={serviceNumber}
          initialInvoiceId={invoiceId}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

function ReportDialog({
  serviceNumber,
  initialInvoiceId,
  onClose,
}: {
  serviceNumber: string;
  initialInvoiceId?: string;
  onClose: () => void;
}) {
  const { state, retry } = useResource('invoices', invoicesSchema);
  const [scope, setScope] = useState<'all' | 'one'>(initialInvoiceId ? 'one' : 'all');
  const [chosenId, setChosenId] = useState(initialInvoiceId ?? '');
  const [stage, setStage] = useState<Stage>('review');
  const fieldId = useId();
  useEffect(() => {
    const next = nextStage[stage];
    if (!next) return;
    const timer = setTimeout(() => setStage(next), 600);
    return () => clearTimeout(timer);
  }, [stage]);
  const invoices = state.status === 'success' ? state.data : [];
  const selectedId = chosenId || invoices[0]?.id || '';
  const selected =
    scope === 'all' ? invoices : invoices.filter((invoice) => invoice.id === selectedId);
  const busy = stage !== 'review' && stage !== 'done';
  const description =
    scope === 'all'
      ? `Todas las facturas de la cuenta (${invoices.length})`
      : selected[0]
        ? period(selected[0])
        : 'Factura no disponible';
  const progress = { review: -1, preparing: 0, download: 1, send: 2, done: 3 }[stage];
  return (
    <Modal
      title={stage === 'done' ? 'Simulación completada' : 'Reporte PDF y envío por WhatsApp'}
      onClose={onClose}
    >
      <Notice title="Modo de demostración">
        Este recorrido no descarga un PDF ni contacta a una persona real.
      </Notice>
      {state.status === 'loading' ? (
        <Loading label="Consultando las facturas de tu cuenta…" />
      ) : state.status === 'error' ? (
        <ErrorState message={state.error.message} retry={retry} />
      ) : !invoices.length ? (
        <Empty title="No hay facturas para incluir">
          El reporte estará disponible cuando haya facturas en esta cuenta.
        </Empty>
      ) : (
        <>
          {stage === 'review' && (
            <>
              <fieldset>
                <legend>¿Qué quieres incluir?</legend>
                <label className="check-row">
                  <input
                    type="radio"
                    name={fieldId}
                    checked={scope === 'all'}
                    onChange={() => setScope('all')}
                  />
                  Todas las facturas de la cuenta ({invoices.length})
                </label>
                <label className="check-row">
                  <input
                    type="radio"
                    name={fieldId}
                    checked={scope === 'one'}
                    onChange={() => setScope('one')}
                  />
                  Una factura
                </label>
              </fieldset>
              {scope === 'one' && (
                <label className="stack" htmlFor={fieldId}>
                  Factura a incluir
                  <select
                    id={fieldId}
                    value={selectedId}
                    onChange={(event) => setChosenId(event.target.value)}
                  >
                    {invoices.map((invoice) => (
                      <option key={invoice.id} value={invoice.id}>
                        {period(invoice)} · {money(invoice.totalMinor)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          <dl className="data-list">
            <div>
              <dt>Cuenta</dt>
              <dd>{serviceNumber}</dd>
            </div>
            <div>
              <dt>Contenido</dt>
              <dd>{description}</dd>
            </div>
            <div>
              <dt>Destino</dt>
              <dd>Responsable de facturación</dd>
            </div>
            <div>
              <dt>Canal</dt>
              <dd>WhatsApp · simulación</dd>
            </div>
          </dl>
          {stage === 'review' && (
            <p className="help-text">
              El PDF incluirá los periodos, consumos, importes y estados de pago. El envío
              automático forma parte de esta demostración.
            </p>
          )}
          {stage !== 'review' && (
            <div role="status" aria-live="polite">
              <ol className="stack">
                {['Preparar el PDF', 'Descargar el reporte', 'Enviar por WhatsApp'].map(
                  (label, index) => (
                    <li key={label}>
                      {label}:{' '}
                      {index < progress
                        ? 'listo'
                        : index === progress
                          ? 'en curso…'
                          : 'a continuación'}
                    </li>
                  ),
                )}
              </ol>
            </div>
          )}
          {stage === 'done' && (
            <Notice tone="success" title="Descarga y envío completados">
              El reporte de {description.toLowerCase()} se marcó como descargado y enviado al
              responsable de facturación. No se generó un archivo ni se envió un mensaje real.
            </Notice>
          )}
          {stage !== 'done' ? (
            <Button disabled={!selected.length} busy={busy} onClick={() => setStage('preparing')}>
              {stage === 'review'
                ? 'Simular descarga y envío'
                : stage === 'preparing'
                  ? 'Preparando PDF…'
                  : stage === 'download'
                    ? 'Simulando descarga…'
                    : 'Simulando envío por WhatsApp…'}
            </Button>
          ) : (
            <Button onClick={onClose}>Volver a la consulta</Button>
          )}
          {busy && (
            <p className="help-text">Puedes cerrar esta ventana para cancelar la simulación.</p>
          )}
        </>
      )}
    </Modal>
  );
}
