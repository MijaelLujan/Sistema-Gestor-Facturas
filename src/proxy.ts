import { NextRequest, NextResponse } from 'next/server';
export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set('x-codesoft-path', req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}
export const config = {
  matcher: ['/facturas/:path*', '/buscar', '/historial', '/reportar/:path*'],
};
