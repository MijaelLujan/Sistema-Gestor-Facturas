/** Accept the actual serving origin, plus an explicitly configured canonical origin. */
export function isAllowedOrigin(origin: string | null, requestUrl: string, canonical?: string) {
  if (!origin || origin === 'null') return false;
  const allowed = new Set([new URL(requestUrl).origin]);
  if (canonical) {
    try {
      allowed.add(new URL(canonical.trim()).origin);
    } catch {
      /* Same-origin requests still work with a malformed optional canonical URL. */
    }
  }
  return allowed.has(origin);
}
