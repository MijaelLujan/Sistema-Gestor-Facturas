'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { request, ApiError } from '@/shared/lib/http';
import { safeReturn } from '@/shared/lib/navigation';
export type Resource<T> =
  { status: 'loading' } | { status: 'error'; error: ApiError } | { status: 'success'; data: T };
export function useResource<T>(path: string, schema: z.ZodType<T>) {
  const [result, setResult] = useState<{ path: string; state: Resource<T> }>({
    path,
    state: { status: 'loading' },
  });
  const [revision, setRevision] = useState(0);
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    request(path, schema, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, state: { status: 'success', data } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const failure =
          error instanceof ApiError
            ? error
            : new ApiError('UNKNOWN', 'No pudimos cargar los datos. Intenta de nuevo.');
        if (failure.status === 401) {
          router.replace(
            `/acceso?next=${encodeURIComponent(safeReturn(location.pathname + location.search))}`,
          );
          return;
        }
        setResult({ path, state: { status: 'error', error: failure } });
      });
    return () => controller.abort();
  }, [path, schema, revision, router]);
  // Tag loaded resources so an old response is never presented as the new query.
  const current = result.path === path ? result.state : ({ status: 'loading' } as Resource<T>);
  const retry = useCallback(() => {
    setResult({ path, state: { status: 'loading' } });
    setRevision((v) => v + 1);
  }, [path]);
  return { state: current, retry };
}
