import { z } from 'zod';
import { failureSchema } from '@/shared/contracts';
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
    public fields?: Record<string, string[]>,
  ) {
    super(message);
  }
}
export async function request<T>(path: string, schema: z.ZodType<T>, options: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      ...options,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(
      'NETWORK',
      'Sin conexión. Conservamos tus datos; revisa tu conexión e intenta de nuevo.',
    );
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new ApiError(
      'INVALID_RESPONSE',
      'No pudimos leer la respuesta. Intenta de nuevo.',
      response.status,
    );
  }
  if (!response.ok) {
    const parsed = failureSchema.safeParse(json);
    if (!parsed.success)
      throw new ApiError(
        'SERVER',
        'No pudimos completar la solicitud. Intenta de nuevo.',
        response.status,
      );
    const { code, message, fieldErrors } = parsed.data.error;
    throw new ApiError(code, message, response.status, fieldErrors);
  }
  const parsed = z.object({ data: schema }).safeParse(json);
  if (!parsed.success)
    throw new ApiError(
      'INVALID_RESPONSE',
      'La respuesta está incompleta. Intenta cargar de nuevo.',
    );
  return parsed.data.data;
}
export const post = <T>(path: string, schema: z.ZodType<T>, data: unknown) =>
  request(path, schema, { method: 'POST', body: JSON.stringify(data) });
