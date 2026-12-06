import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { testEnvironment } from '../scripts/test-environment';
async function main() {
  Object.assign(process.env, testEnvironment());
  const { db } = await import('../src/server/db/client');
  const auth = await import('../src/server/services/auth');
  const invoices = await import('../src/server/services/invoices');
  const reports = await import('../src/server/services/reports');
  const { evaluation } = await import('../src/server/testing/evaluation');
  const { AppError } = await import('../src/server/services/errors');
  const id = `integration-${randomUUID()}`;
  let reportId = '';
  try {
    // Dedicated test users: tests never consume a participant's challenge or data.
    const account = await db.account.create({
      data: { id, phone: `7${String(Date.now()).slice(-7)}`, serviceNumber: id },
    });
    const other = await db.account.create({
      data: {
        id: `${id}-other`,
        phone: `6${String(Date.now()).slice(-7)}`,
        serviceNumber: `${id}-other`,
      },
    });
    const invoice = await db.invoice.create({
      data: {
        accountId: account.id,
        year: 2026,
        month: 5,
        previousReadingM3: 250,
        currentReadingM3: 262,
        rateMinorPerM3: 400,
        totalMinor: 4800,
        paymentStatus: 'pending',
        dueDate: new Date('2026-06-10Z'),
      },
    });
    const challenge = await auth.createChallenge(account.phone);
    assert.ok(
      Date.parse(challenge.expiresAt) - Date.now() > 290000,
      'El código debe ofrecer cinco minutos de vigencia.',
    );
    await assert.rejects(
      () => auth.createChallenge(account.phone),
      (e: unknown) => e instanceof AppError && e.status === 429,
    );
    await assert.rejects(
      () => auth.verifyChallenge(challenge.id, '000000', false),
      (e: unknown) => e instanceof AppError && e.code === 'CODE_INCORRECT',
    );
    assert.equal(
      (await db.accessChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).attempts,
      1,
    );
    const verified = await auth.verifyChallenge(challenge.id, '246816', true);
    const session = await auth.getSession(verified.token);
    assert.equal(session?.accountId, id);
    await assert.rejects(() => auth.verifyChallenge(challenge.id, '246816', false));
    assert.equal((await invoices.summary(id)).balanceMinor, 4800);
    assert.equal((await invoices.getInvoice(id, invoice.id)).volumeM3, 12);
    await assert.rejects(
      () => invoices.getInvoice(other.id, invoice.id),
      (e: unknown) => e instanceof AppError && e.status === 404,
    );
    const payload = {
      invoiceId: invoice.id,
      description: 'Revisar la lectura del mes.',
      submissionKey: randomUUID(),
    };
    await assert.rejects(() => reports.createReport(other.id, payload));
    const copies = await Promise.all([
      reports.createReport(id, payload),
      reports.createReport(id, payload),
    ]);
    reportId = copies[0].id;
    assert.equal(copies[0].id, copies[1].id);
    assert.equal(await db.consumptionReport.count({ where: { accountId: id } }), 1);
    assert.equal((await reports.getReport(id, reportId)).description, payload.description);
    await assert.rejects(() => reports.getReport(other.id, reportId));
    await assert.rejects(
      () => reports.createReport(id, { ...payload, description: 'Texto diferente.' }),
      (e: unknown) => e instanceof AppError && e.status === 409,
    );
    await db.evaluationControl.create({
      data: { sessionId: session!.id, operation: 'report', failure: 'after' },
    });
    await assert.rejects(() => evaluation(session!.id, 'report', 'after'));
    await evaluation(session!.id, 'report', 'after');
    const retry = await reports.createReport(id, payload);
    assert.equal(retry.id, reportId);
    await db.accessChallenge.update({
      where: { id: challenge.id },
      data: { createdAt: new Date(Date.now() - 31000) },
    });
    const expired = await auth.createChallenge(account.phone);
    await db.accessChallenge.update({
      where: { id: expired.id },
      data: { expiresAt: new Date(Date.now() - 1), createdAt: new Date(Date.now() - 31000) },
    });
    await assert.rejects(
      () => auth.verifyChallenge(expired.id, '246816', false),
      (e: unknown) => e instanceof AppError && e.code === 'CODE_EXPIRED',
    );
    const resent = await auth.createChallenge(account.phone);
    await assert.rejects(() => auth.verifyChallenge(expired.id, '246816', false));
    for (let i = 0; i < 5; i++)
      await assert.rejects(() => auth.verifyChallenge(resent.id, '000000', false));
    await assert.rejects(
      () => auth.verifyChallenge(resent.id, '246816', false),
      (e: unknown) => e instanceof AppError && e.code === 'CODE_ATTEMPTS',
    );
    await auth.logout(verified.token);
    assert.equal(await auth.getSession(verified.token), null);
    const seeded = await invoices.listInvoices('demo-main', {
      q: 'mayo',
      status: 'all',
      sort: 'oldest',
    });
    assert.deepEqual(
      seeded.map((i) => i.year),
      [2025, 2026],
    );
    const pending = await invoices.listInvoices('demo-main', {
      q: 'mayo',
      status: 'pending',
      sort: 'newest',
    });
    assert.equal(pending.length, 1);
    assert.equal(
      (
        await invoices.history('demo-main', {
          from: '2026-03',
          to: '2026-05',
          atypicalOnly: 'true',
        })
      )[0].month,
      4,
    );
    assert.equal(
      (
        await invoices.history('demo-main', {
          from: '2026-05',
          to: '2026-05',
          atypicalOnly: 'true',
        })
      ).length,
      0,
    );
    console.log(
      'Integration passed: real PostgreSQL, auth limits, session, billing, authorization, search, history, persistent idempotent reports and retry.',
    );
  } finally {
    await db.consumptionReport.deleteMany({ where: { accountId: id } });
    await db.session.deleteMany({ where: { accountId: id } });
    await db.accessChallenge.deleteMany({ where: { accountId: id } });
    await db.invoice.deleteMany({ where: { accountId: id } });
    await db.account.deleteMany({ where: { id: { in: [id, `${id}-other`] } } });
    await db.$disconnect();
  }
}
main().catch((error: unknown) => {
  const url = new URL(process.env.DATABASE_URL!);
  const message = error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error';
  console.error(
    'Integration failed:',
    message
      .replaceAll(process.env.DATABASE_URL!, '[connection]')
      .replaceAll(decodeURIComponent(url.password), '[password]'),
  );
  process.exitCode = 1;
});
