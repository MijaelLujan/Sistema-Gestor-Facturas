const allowed =
  /^\/(facturas(?:\/[a-zA-Z0-9_-]+(?:\/calculo)?)?|buscar|historial|reportar\/[a-zA-Z0-9_-]+)$/;
export function safeReturn(value: string | null | undefined, fallback = '/facturas'): string {
  if (
    !value ||
    value.length > 1500 ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\r\n]/.test(value)
  )
    return fallback;
  try {
    const url = new URL(value, 'http://internal');
    return url.origin === 'http://internal' && allowed.test(url.pathname)
      ? `${url.pathname}${url.search}`
      : fallback;
  } catch {
    return fallback;
  }
}
export const withReturn = (path: string, from: string) =>
  `${path}?from=${encodeURIComponent(safeReturn(from))}`;
