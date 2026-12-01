import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  challengeInput,
  verifyInput,
  reportInput,
  queryInput,
  consumptionInput,
} from '@/shared/contracts';
import { createChallenge, verifyChallenge, getSession, logout } from '@/server/services/auth';
import {
  listInvoices,
  getInvoice,
  summary,
  calculation,
  history,
} from '@/server/services/invoices';
import { createReport, getReport } from '@/server/services/reports';
import { AppError } from '@/server/services/errors';
import { evaluation } from '@/server/testing/evaluation';
import { db } from '@/server/db/client';
import { isAllowedOrigin } from '@/shared/lib/origin';

export const SESSION_COOKIE = 'codesoft_session';
export const CHALLENGE_COOKIE = 'codesoft_challenge';
const cookieOptions = (req: NextRequest) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  secure:
    req.nextUrl.protocol === 'https:' ||
    Boolean(process.env.APP_ORIGIN?.trim().startsWith('https://')),
});
const ok = (data: unknown, status = 200) =>
  NextResponse.json({ data }, { status, headers: { 'Cache-Control': 'no-store' } });
async function body(req: NextRequest) {
  if (Number(req.headers.get('content-length') ?? 0) > 8192)
    throw new AppError(400, 'BODY_TOO_LARGE', 'La solicitud es demasiado larga.');
  const text = await req.text();
  if (text.length > 8192)
    throw new AppError(400, 'BODY_TOO_LARGE', 'La solicitud es demasiado larga.');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'Revisa los datos e intenta de nuevo.');
  }
}
function originGuard(req: NextRequest) {
  if (!isAllowedOrigin(req.headers.get('origin'), req.url, process.env.APP_ORIGIN))
    throw new AppError(
      403,
      'ORIGIN_REJECTED',
      'Abre el sistema desde su dirección original e intenta de nuevo.',
    );
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    throw new AppError(400, 'CONTENT_TYPE', 'Envía los datos como JSON.');
}
export async function handleApi(req: NextRequest, path: string[]) {
  try {
    const route = path.join('/');
    const method = req.method;
    if (method === 'POST') originGuard(req);
    if (route === 'auth/challenges' && method === 'POST') {
      const { phone } = challengeInput.parse(await body(req));
      const { id, ...data } = await createChallenge(phone);
      const response = ok(data, 201);
      response.cookies.set(CHALLENGE_COOKIE, id, { ...cookieOptions(req), maxAge: 600 });
      return response;
    }
    if (route === 'auth/challenge' && method === 'GET') {
      const id = req.cookies.get(CHALLENGE_COOKIE)?.value;
      const challenge = id
        ? await db.accessChallenge.findUnique({ where: { id }, include: { account: true } })
        : null;
      if (!challenge || challenge.consumedAt)
        throw new AppError(401, 'NO_CHALLENGE', 'Ingresa tu celular para solicitar un código.');
      return ok({
        expiresAt: challenge.expiresAt.toISOString(),
        resendAt: new Date(challenge.createdAt.getTime() + 30000).toISOString(),
        phone: challenge.account.phone,
        provider: 'demo',
      });
    }
    if (route === 'auth/verify' && method === 'POST') {
      const input = verifyInput.parse(await body(req));
      const result = await verifyChallenge(
        req.cookies.get(CHALLENGE_COOKIE)?.value ?? '',
        input.code,
        input.remember,
      );
      const response = ok({ verified: true });
      response.cookies.set(SESSION_COOKIE, result.token, {
        ...cookieOptions(req),
        expires: result.expiresAt,
      });
      response.cookies.delete(CHALLENGE_COOKIE);
      return response;
    }
    if (route === 'auth/logout' && method === 'POST') {
      await logout(req.cookies.get(SESSION_COOKIE)?.value);
      const response = ok({ loggedOut: true });
      response.cookies.delete(SESSION_COOKIE);
      return response;
    }
    const session = await getSession(req.cookies.get(SESSION_COOKIE)?.value);
    if (!session)
      throw new AppError(
        401,
        'SESSION_REQUIRED',
        'Tu sesión terminó. Ingresa de nuevo para continuar.',
      );
    const accountId = session.accountId;
    if (route === 'auth/session' && method === 'GET') {
      const { id, phone, serviceNumber } = session.account;
      return ok({ id, phone, serviceNumber });
    }
    if (route === 'evaluation' && method === 'POST') {
      if (
        process.env.EVALUATION_ENABLED !== 'true' ||
        !process.env.EVALUATION_SECRET ||
        req.headers.get('x-evaluation-secret') !== process.env.EVALUATION_SECRET
      )
        throw new AppError(404, 'NOT_FOUND', 'No encontramos esta opción.');
      const input = z
        .object({
          operation: z.enum([
            'summary',
            'invoices',
            'history',
            'detail',
            'calculation',
            'report',
            'confirmation',
          ]),
          delayMs: z.number().int().min(0).max(5000).default(0),
          failure: z.enum(['before', 'after']).nullable().default(null),
        })
        .parse(await body(req));
      await db.evaluationControl.upsert({
        where: { sessionId_operation: { sessionId: session.id, operation: input.operation } },
        create: { sessionId: session.id, ...input },
        update: input,
      });
      return ok({ configured: true });
    }
    let operation: string;
    let execute: () => Promise<unknown>;
    let status = 200;
    if (route === 'account/summary' && method === 'GET') {
      operation = 'summary';
      execute = () => summary(accountId);
    } else if (route === 'invoices' && method === 'GET') {
      operation = 'invoices';
      const input = queryInput.parse(Object.fromEntries(req.nextUrl.searchParams));
      execute = () => listInvoices(accountId, input);
    } else if (path[0] === 'invoices' && path.length === 2 && method === 'GET') {
      operation = 'detail';
      execute = () => getInvoice(accountId, path[1]);
    } else if (
      path[0] === 'invoices' &&
      path.length === 3 &&
      path[2] === 'calculation' &&
      method === 'GET'
    ) {
      operation = 'calculation';
      execute = () => calculation(accountId, path[1]);
    } else if (route === 'consumption' && method === 'GET') {
      operation = 'history';
      const input = consumptionInput.parse(Object.fromEntries(req.nextUrl.searchParams));
      execute = () => history(accountId, input);
    } else if (route === 'reports' && method === 'POST') {
      operation = 'report';
      status = 201;
      const input = reportInput.parse(await body(req));
      execute = () => createReport(accountId, input);
    } else if (path[0] === 'reports' && path.length === 2 && method === 'GET') {
      operation = 'confirmation';
      execute = () => getReport(accountId, path[1]);
    } else throw new AppError(404, 'NOT_FOUND', 'No encontramos esta opción.');
    await evaluation(session.id, operation, 'before');
    const data = await execute();
    await evaluation(session.id, operation, 'after');
    return ok(data, status);
  } catch (error: unknown) {
    if (error instanceof z.ZodError)
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION',
            message: error.issues[0]?.message ?? 'Revisa los datos.',
            fieldErrors: z.flattenError(error).fieldErrors,
          },
        },
        { status: 400 },
      );
    if (error instanceof AppError)
      return NextResponse.json(
        { error: { code: error.code, message: error.message, fieldErrors: error.fieldErrors } },
        { status: error.status },
      );
    // Do not log connection strings, credentials, tokens, or user descriptions.
    console.error('Request failed', error instanceof Error ? error.name : 'UnknownError');
    return NextResponse.json(
      {
        error: {
          code: 'SERVER_ERROR',
          message: 'No pudimos completar la solicitud. Revisa la conexión e intenta de nuevo.',
        },
      },
      { status: 503 },
    );
  }
}
