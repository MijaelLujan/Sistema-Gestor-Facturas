import 'server-only';
import { db } from '@/server/db/client';
import { digest, matches, randomToken } from '@/server/auth/crypto';
import { AppError } from './errors';
import { ACCESS_CODE_VALIDITY_SECONDS } from '@/shared/domain/access-policy';

export async function createChallenge(phone: string) {
  if (process.env.AUTH_PROVIDER !== 'demo')
    throw new AppError(
      503,
      'PROVIDER_UNAVAILABLE',
      'El acceso no está disponible. Intenta más tarde.',
    );
  const code = process.env.DEMO_CODE;
  if (!code || !/^\d{6}$/.test(code)) throw new Error('Configure DEMO_CODE');
  const account = await db.account.findUnique({ where: { phone } });
  if (!account)
    throw new AppError(
      400,
      'PHONE_NOT_FOUND',
      'No encontramos ese celular. Revisa el número registrado en tu cuenta.',
    );
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`codesoft:challenge:${account.id}`}, 0))::text`;
      const now = new Date();
      const recent = await tx.accessChallenge.findFirst({
        where: { accountId: account.id },
        orderBy: { createdAt: 'desc' },
      });
      if (recent && now.getTime() - recent.createdAt.getTime() < 30000)
        throw new AppError(
          429,
          'RESEND_LIMIT',
          'Espera 30 segundos antes de solicitar otro código.',
        );
      const count = await tx.accessChallenge.count({
        where: { accountId: account.id, createdAt: { gte: new Date(now.getTime() - 3600000) } },
      });
      if (count >= 10)
        throw new AppError(
          429,
          'CHALLENGE_LIMIT',
          'Solicitaste varios códigos. Vuelve a intentar en una hora.',
        );
      await tx.accessChallenge.updateMany({
        where: { accountId: account.id, consumedAt: null },
        data: { consumedAt: now },
      });
      const id = randomToken();
      const expiresAt = new Date(now.getTime() + ACCESS_CODE_VALIDITY_SECONDS * 1000);
      await tx.accessChallenge.create({
        data: { id, accountId: account.id, codeDigest: digest(`${id}:${code}`), expiresAt },
      });
      return {
        id,
        expiresAt: expiresAt.toISOString(),
        resendAt: new Date(now.getTime() + 30000).toISOString(),
        phone,
        provider: 'demo' as const,
      };
    },
    { timeout: 15000, maxWait: 10000 },
  );
}
export async function verifyChallenge(id: string, code: string, remember: boolean) {
  const owner = await db.accessChallenge.findUnique({ where: { id }, select: { accountId: true } });
  // Commit failed attempts too: throwing inside this transaction would roll them back.
  const result = await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`codesoft:challenge:${owner?.accountId ?? id}`}, 0))::text`;
      const challenge = await tx.accessChallenge.findUnique({ where: { id } });
      if (!challenge || challenge.consumedAt)
        return {
          error: new AppError(
            400,
            'CODE_INVALID',
            'El código ya no es válido. Solicita otro para continuar.',
          ),
        };
      if (challenge.expiresAt <= new Date())
        return {
          error: new AppError(
            400,
            'CODE_EXPIRED',
            'El código venció. Solicita otro para continuar.',
          ),
        };
      if (challenge.attempts >= 5)
        return {
          error: new AppError(
            429,
            'CODE_ATTEMPTS',
            'Alcanzaste los 5 intentos. Solicita otro código.',
          ),
        };
      if (!matches(`${id}:${code}`, challenge.codeDigest)) {
        await tx.accessChallenge.update({ where: { id }, data: { attempts: { increment: 1 } } });
        return {
          error: new AppError(
            400,
            'CODE_INCORRECT',
            'El código es incorrecto. Revisa los 6 dígitos e intenta de nuevo.',
            { code: ['Revisa el código e intenta de nuevo.'] },
          ),
        };
      }
      await tx.accessChallenge.update({ where: { id }, data: { consumedAt: new Date() } });
      const token = randomToken();
      const expiresAt = new Date(Date.now() + (remember ? 30 * 86400000 : 8 * 3600000));
      await tx.session.create({
        data: { accountId: challenge.accountId, tokenDigest: digest(token), expiresAt },
      });
      return { token, expiresAt };
    },
    { timeout: 15000, maxWait: 10000 },
  );
  if ('error' in result) throw result.error;
  return result;
}
export async function getSession(token: string | undefined) {
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenDigest: digest(token) },
    include: { account: true },
  });
  return session && session.expiresAt > new Date() ? session : null;
}
export async function logout(token: string | undefined) {
  if (token) await db.session.deleteMany({ where: { tokenDigest: digest(token) } });
}
