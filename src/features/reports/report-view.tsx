'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import {
  invoiceSchema,
  reportSchema,
  reportInput,
  type InvoiceDto,
  type ReportDto,
} from '@/shared/contracts';
import { useResource } from '@/features/common/use-resource';
import { useAccount, Heading } from '@/components/layout/app-shell';
import { post, ApiError } from '@/shared/lib/http';
import { safeReturn } from '@/shared/lib/navigation';
import { period, comparison } from '@/shared/lib/format';
import {
  ActionLink,
  Badge,
  Button,
  ErrorState,
  Icon,
  Loading,
  Modal,
  Notice,
} from '@/components/ui/ui';
const draftSchema = z.object({
  description: z.string(),
  submissionKey: z.uuid(),
  attempted: z.boolean().default(false),
  reportId: z.string().optional(),
});
type Draft = z.infer<typeof draftSchema>;
export function ReportView({
  id,
  from,
  reportId,
}: {
  id: string;
  from: string;
  reportId?: string;
}) {
  const back = safeReturn(from, '/historial');
  return reportId ? (
    <ReportConfirmation id={reportId} invoiceId={id} back={back} />
  ) : (
    <ReportLoader id={id} back={back} />
  );
}
function ReportLoader({ id, back }: { id: string; back: string }) {
  const { state, retry } = useResource(`invoices/${encodeURIComponent(id)}`, invoiceSchema);
  if (state.status === 'loading')
    return (
      <>
        <Heading title="Reportar consumo" back={back} backLabel="Historial" />
        <Loading />
      </>
    );
  if (state.status === 'error')
    return (
      <>
        <Heading title="Reportar consumo" back={back} backLabel="Historial" />
        <ErrorState message={state.error.message} retry={retry} />
      </>
    );
  return <ReportForm invoice={state.data} back={back} />;
}
function ReportForm({ invoice, back }: { invoice: InvoiceDto; back: string }) {
  const account = useAccount();
  const router = useRouter();
  const storageKey = `codesoft:report:${account.id}:${invoice.id}`;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [step, setStep] = useState<'edit' | 'review'>('edit');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [touched, setTouched] = useState(false);
  const [restored, setRestored] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      let saved: Draft | null = null;
      try {
        const value = sessionStorage.getItem(storageKey);
        if (value) {
          const parsed = draftSchema.safeParse(JSON.parse(value));
          if (parsed.success) saved = parsed.data;
        }
      } catch {
        setStorageError(true);
      }
      if (saved?.reportId) {
        router.replace(
          `/reportar/${invoice.id}?from=${encodeURIComponent(back)}&report=${encodeURIComponent(saved.reportId)}`,
        );
        return;
      }
      const value = saved ?? {
        description: '',
        submissionKey: crypto.randomUUID(),
        attempted: false,
      };
      setDraft(value);
      setRestored(Boolean(saved?.description));
      if (value.attempted) setStep('review');
    });
    return () => {
      cancelled = true;
    };
  }, [storageKey, invoice.id, back, router]);
  useEffect(() => {
    if (!draft) return;
    if (!draft.description) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [draft, storageKey]);
  function persist(value: Draft) {
    setDraft(value);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      setStorageError(true);
    }
  }
  if (!draft) return <Loading label="Recuperando borrador…" />;
  const currentDraft = draft;
  const valid = reportInput.safeParse({ invoiceId: invoice.id, ...draft }).success;
  function cancel() {
    if (busy) return;
    if (currentDraft.description.trim() || currentDraft.attempted) setDiscard(true);
    else router.push(back);
  }
  function review(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    persist({ ...currentDraft, description: currentDraft.description.trim() });
    setError('');
    setStep('review');
  }
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError('');
    const payload = { ...currentDraft, attempted: true };
    persist(payload);
    try {
      const report = await post('reports', reportSchema, {
        invoiceId: invoice.id,
        description: payload.description,
        submissionKey: payload.submissionKey,
      });
      // Save the confirmation ID before changing URL; a reload can recover it.
      persist({ ...payload, reportId: report.id });
      router.replace(
        `/reportar/${invoice.id}?from=${encodeURIComponent(back)}&report=${encodeURIComponent(report.id)}`,
      );
    } catch (error) {
      const failure =
        error instanceof ApiError
          ? error
          : new ApiError('UNKNOWN', 'No pudimos confirmar el envío. Intenta de nuevo.');
      setError(failure.message);
      setBusy(false);
      if (failure.status === 400) persist({ ...payload, attempted: false });
      if (failure.status === 401)
        router.push(
          `/acceso?next=${encodeURIComponent(`/reportar/${invoice.id}?from=${encodeURIComponent(back)}`)}`,
        );
    }
  }
  return (
    <>
      <div className="stack report-heading">
        <Button className="cancel-report" variant="ghost" disabled={busy} onClick={cancel}>
          Cancelar
        </Button>
        <Heading
          title="Reportar consumo"
          description={
            step === 'edit'
              ? 'Describe qué dato necesita una revisión.'
              : 'Revisa los datos antes de enviar.'
          }
        />
      </div>
      <section className={`month-detail ${invoice.isAtypical ? 'atypical' : ''}`}>
        <div className="between">
          <h2>{period(invoice)}</h2>
          {invoice.isAtypical && <Badge kind="atypical" />}
        </div>
        <p>
          {invoice.volumeM3} m³ · {comparison(invoice.volumeM3, invoice.previousVolumeM3)}
        </p>
      </section>
      {restored && <Notice>Recuperamos tu borrador de este dispositivo.</Notice>}
      {storageError && (
        <Notice tone="warning">
          No pudimos guardar el borrador en este dispositivo. El texto se conservará mientras esta
          pantalla esté abierta.
        </Notice>
      )}
      {step === 'edit' ? (
        <form className="stack" onSubmit={review} noValidate>
          <div>
            <label className="form-label" htmlFor="description">
              Descripción del problema · Obligatorio
            </label>
            <textarea
              id="description"
              maxLength={300}
              value={draft.description}
              placeholder="Ej. El consumo subió y quiero revisar la lectura."
              aria-invalid={touched && !valid}
              aria-describedby="description-help description-count"
              onBlur={() => setTouched(true)}
              onChange={(e) => {
                persist({ ...currentDraft, description: e.target.value });
                setError('');
              }}
            />
            <div className="between">
              <p id="description-help" className={touched && !valid ? 'error-text' : 'help-text'}>
                {touched && !valid
                  ? 'Escribe una descripción para continuar.'
                  : 'Explica qué necesitas revisar. El mes y el consumo ya están incluidos.'}
              </p>
              <span id="description-count" className="small muted">
                {draft.description.length}/300
              </span>
            </div>
          </div>
          <Button disabled={!valid} type="submit">
            Revisar reporte
          </Button>
        </form>
      ) : (
        <section className="stack" aria-label="Revisión del reporte">
          <div className="card stack">
            <h2>Descripción del problema</h2>
            <p className="description-text">{draft.description}</p>
          </div>
          {!draft.attempted && (
            <Button variant="secondary" onClick={() => setStep('edit')}>
              Editar descripción
            </Button>
          )}
          <Notice title={draft.attempted ? 'Recuperar confirmación' : 'Revisa antes de enviar'}>
            {draft.attempted
              ? 'Reintenta con los mismos datos. Si el reporte ya fue guardado, recuperaremos su confirmación sin crear otro.'
              : `El reporte quedará asociado a ${period(invoice).toLowerCase()}.`}
          </Notice>
          {error && (
            <Notice tone="error" focus title="No pudimos confirmar el envío">
              {error}
            </Notice>
          )}
          <Button busy={busy} onClick={submit}>
            {busy ? 'Enviando reporte…' : draft.attempted ? 'Reintentar envío' : 'Enviar reporte'}
          </Button>
        </section>
      )}
      {discard && (
        <Modal
          title={draft.attempted ? '¿Volver al historial?' : '¿Descartar este reporte?'}
          onClose={() => setDiscard(false)}
        >
          <p className="muted">
            {draft.attempted
              ? 'El envío pudo haberse guardado. Conservaremos el borrador y la clave de envío para recuperar la confirmación al regresar.'
              : 'La descripción escrita se perderá al volver al historial.'}
          </p>
          <Button variant="secondary" onClick={() => setDiscard(false)}>
            {draft.attempted ? 'Continuar con el reporte' : 'Seguir editando'}
          </Button>
          <Button
            variant={draft.attempted ? 'primary' : 'danger'}
            onClick={() => {
              if (!currentDraft.attempted) {
                try {
                  sessionStorage.removeItem(storageKey);
                } catch {
                  /* Nothing stored. */
                }
              }
              router.push(back);
            }}
          >
            {draft.attempted ? 'Volver al historial' : 'Descartar reporte'}
          </Button>
        </Modal>
      )}
    </>
  );
}
function ReportConfirmation({
  id,
  invoiceId,
  back,
}: {
  id: string;
  invoiceId: string;
  back: string;
}) {
  const { state, retry } = useResource(`reports/${encodeURIComponent(id)}`, reportSchema);
  if (state.status === 'loading') return <Loading label="Consultando confirmación…" />;
  if (state.status === 'error')
    return (
      <>
        <Heading title="Confirmación del reporte" back={back} backLabel="Historial" />
        <ErrorState message={state.error.message} retry={retry} />
      </>
    );
  if (state.data.invoiceId !== invoiceId)
    return (
      <>
        <Heading title="Reporte de otro periodo" />
        <Notice tone="error">Este reporte corresponde a otra factura.</Notice>
        <ActionLink href={back}>Volver al historial</ActionLink>
      </>
    );
  return <Confirmation report={state.data} back={back} />;
}
function Confirmation({ report, back }: { report: ReportDto; back: string }) {
  const account = useAccount();
  useEffect(() => {
    try {
      sessionStorage.removeItem(`codesoft:report:${account.id}:${report.invoiceId}`);
    } catch {
      /* The server confirmation is already persistent and independent of browser storage. */
    }
  }, [account.id, report.invoiceId]);
  return (
    <div className="report-confirmation">
      <div className="confirmation-heading">
        <span className="success-mark">
          <Icon name="check" size={32} />
        </span>
        <Heading
          title="Reporte enviado"
          description={`Se recibió tu solicitud de revisión del consumo de ${period(report.invoice).toLowerCase()}.`}
        />
      </div>
      <section className="card stack">
        <h2>Confirmación de recepción</h2>
        <dl className="data-list">
          <div>
            <dt>Periodo reportado</dt>
            <dd>{period(report.invoice)}</dd>
          </div>
          <div>
            <dt>Consumo</dt>
            <dd>{report.invoice.volumeM3} m³</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>Recibido</dd>
          </div>
        </dl>
        <hr className="rule" />
        <p className="description-text">{report.description}</p>
      </section>
      <div className="confirmation-actions stack-lg">
        <Notice tone="success">
          Tu reporte quedó guardado. La recepción de la solicitud no significa que la revisión ya se
          haya resuelto.
        </Notice>
        <ActionLink href={back}>Volver al historial</ActionLink>
      </div>
    </div>
  );
}
