import 'server-only';
import { db } from '@/server/db/client';
import { AppError } from '@/server/services/errors';
export async function evaluation(sessionId: string, operation: string, phase: 'before' | 'after') {
  if (process.env.EVALUATION_ENABLED !== 'true') return;
  const where = { sessionId_operation: { sessionId, operation } };
  const control = await db.evaluationControl.findUnique({ where });
  if (!control) return;
  if (phase === 'before' && control.delayMs)
    await new Promise((resolve) => setTimeout(resolve, Math.min(5000, control.delayMs)));
  if (control.failure === phase) {
    const taken = await db.evaluationControl.updateMany({
      where: { sessionId, operation, failure: phase },
      data: { failure: null },
    });
    if (taken.count)
      throw new AppError(
        503,
        'EVALUATION_FAILURE',
        phase === 'after'
          ? 'No pudimos confirmar la respuesta. Reintenta el mismo envío para recuperar su confirmación.'
          : 'No pudimos completar la solicitud. Conservamos tus datos; vuelve a intentar.',
      );
  }
}
