'use client';
import { Button } from './ui';

export function Pagination({
  page,
  totalPages,
  total,
  start,
  end,
  label,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  start: number;
  end: number;
  label: string;
  onPageChange: (page: number) => void;
}) {
  if (!total) return null;
  return (
    <nav className="pagination" aria-label={`Paginación de ${label}`}>
      <p className="small muted" role="status">
        Mostrando {start}–{end} de {total}
        {totalPages > 1 && ` · Página ${page} de ${totalPages}`}
      </p>
      {totalPages > 1 && (
        <div className="pagination-actions">
          <Button
            type="button"
            variant="secondary"
            disabled={page === 1}
            onClick={() => onPageChange(page - 1)}
          >
            Anterior
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={page === totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Siguiente
          </Button>
        </div>
      )}
    </nav>
  );
}
