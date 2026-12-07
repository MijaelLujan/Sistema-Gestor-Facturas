'use client';
import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { invoiceSchema, queryInput } from '@/shared/contracts';
import { useResource } from '@/features/common/use-resource';
import { Heading } from '@/components/layout/app-shell';
import { Button, Empty, ErrorState, Field, Icon, Loading, Modal } from '@/components/ui/ui';
import { InvoiceCard } from '@/components/ui/invoice-card';
import { period } from '@/shared/lib/format';
import { Pagination } from '@/components/ui/pagination';
import { paginate } from '@/shared/lib/pagination';
const listSchema = z.array(invoiceSchema);
export function SearchView() {
  const params = useSearchParams();
  const pathname = usePathname();
  const parsed = queryInput.safeParse(Object.fromEntries(params));
  const query = parsed.success
    ? parsed.data
    : { q: '', status: 'all' as const, sort: 'newest' as const };
  const [text, setText] = useState(query.q);
  const [filters, setFilters] = useState(false);
  const [draft, setDraft] = useState(query.status);
  const [suggestions, setSuggestions] = useState(false);
  const apiParams = new URLSearchParams(query);
  const resource = useResource(`invoices?${apiParams}`, listSchema);
  const pagination = paginate(
    resource.state.status === 'success' ? resource.state.data : [],
    params.get('page'),
  );
  const origin = `${pathname}?${params.toString()}`;
  function update(patch: Record<string, string>, replace = false) {
    const next = new URLSearchParams(window.location.search);
    if (!('page' in patch)) next.delete('page');
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const url = `/buscar?${next}`;
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text !== query.q) {
        const next = new URLSearchParams(window.location.search);
        next.delete('page');
        if (text.trim()) next.set('q', text.trim());
        else next.delete('q');
        window.history.replaceState(null, '', `/buscar?${next}`);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [text, query.q, params]);
  // Remount the text field on Back/Forward through the outer page key, while preserving it during typing.
  useEffect(() => {
    const sync = () => setText(new URLSearchParams(location.search).get('q') ?? '');
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  function selectSuggestion(value: string) {
    setText(value);
    setSuggestions(false);
    update({ q: value });
  }
  return (
    <>
      <Heading title="Buscar facturas" description="Encuentra una factura por mes o año." />
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          setSuggestions(false);
          update({ q: text.trim() });
        }}
      >
        <Field
          label="Mes o año"
          placeholder="Ej. mayo 2026"
          value={text}
          maxLength={80}
          onFocus={() => setSuggestions(true)}
          onChange={(e) => {
            setText(e.target.value);
            setSuggestions(true);
          }}
          help="Escribe un mes, un año o ambos."
        />
        {text && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setText('');
              update({ q: '' });
              setSuggestions(false);
            }}
          >
            Borrar búsqueda
          </Button>
        )}
        <Button type="submit">
          <Icon name="search" size={19} />
          Ver resultados
        </Button>
      </form>
      {!query.q ? (
        <section className="stack">
          <h2>Meses sugeridos</h2>
          <div className="two-actions">
            <Button variant="secondary" onClick={() => selectSuggestion('mayo 2026')}>
              Mayo 2026
            </Button>
            <Button variant="secondary" onClick={() => selectSuggestion('mayo 2025')}>
              Mayo 2025
            </Button>
          </div>
        </section>
      ) : suggestions && resource.state.status === 'success' && resource.state.data.length > 0 ? (
        <section className="card stack" aria-label="Sugerencias">
          <h2>Sugerencias</h2>
          {resource.state.data.slice(0, 3).map((invoice) => (
            <Button
              key={invoice.id}
              variant="ghost"
              onClick={() => selectSuggestion(period(invoice).toLowerCase())}
            >
              {period(invoice)}
            </Button>
          ))}
        </section>
      ) : null}
      <div className="search-results stack-lg">
        <div className="query-controls">
          <Button
            variant="secondary"
            onClick={() => {
              setDraft(query.status);
              setFilters(true);
            }}
          >
            <Icon name="filter" size={18} />
            Filtros{query.status !== 'all' ? ' (1)' : ''}
          </Button>
          <label>
            Ordenar por
            <select value={query.sort} onChange={(e) => update({ sort: e.target.value })}>
              <option value="newest">Más recientes</option>
              <option value="oldest">Más antiguas</option>
            </select>
          </label>
        </div>
        {resource.state.status === 'loading' ? (
          <Loading label="Buscando facturas…" />
        ) : resource.state.status === 'error' ? (
          <ErrorState message={resource.state.error.message} retry={resource.retry} />
        ) : resource.state.data.length ? (
          <section className="stack" aria-label="Resultados de búsqueda">
            <p className="small muted" aria-live="polite">
              {resource.state.data.length} resultado{resource.state.data.length === 1 ? '' : 's'}
              {query.status !== 'all'
                ? ` · ${query.status === 'pending' ? 'Pendientes' : 'Pagadas'}`
                : ''}
            </p>
            {pagination.items.map((invoice) => (
              <InvoiceCard key={invoice.id} invoice={invoice} from={origin} />
            ))}
            <Pagination
              {...pagination}
              label="resultados"
              onPageChange={(page) => update({ page: String(page) })}
            />
          </section>
        ) : (
          <Empty
            title="No hay coincidencias"
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setText('');
                  update({ q: '', status: 'all', sort: 'newest' });
                }}
              >
                Limpiar búsqueda y filtros
              </Button>
            }
          >
            No encontramos facturas con estos criterios. Prueba otro mes o cambia los filtros.
          </Empty>
        )}
      </div>
      {filters && (
        <Modal title="Filtrar facturas" sheet onClose={() => setFilters(false)}>
          <fieldset>
            <legend>Estado de la factura</legend>
            {(
              [
                { value: 'all', label: 'Todas' },
                { value: 'pending', label: 'Pendiente' },
                { value: 'paid', label: 'Pagada' },
              ] as const
            ).map((option) => (
              <label key={option.value} className="check-row">
                <input
                  type="radio"
                  name="status"
                  value={option.value}
                  checked={draft === option.value}
                  onChange={() => setDraft(option.value)}
                />
                {option.label}
              </label>
            ))}
          </fieldset>
          <div className="two-actions">
            <Button variant="secondary" onClick={() => setDraft('all')}>
              Limpiar
            </Button>
            <Button
              onClick={() => {
                update({ status: draft });
                setFilters(false);
              }}
            >
              Aplicar filtros
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
