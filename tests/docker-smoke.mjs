import assert from 'node:assert/strict';
import { config } from 'dotenv';
config({ path: process.env.ENV_FILE??'.env.local', quiet: true });
const base = process.env.SMOKE_ORIGIN??'http://127.0.0.1:3000';
const cookies = new Map();
async function call(path, data) {
  const response = await fetch(`${base}/api/${path}`, {
    method: data ? 'POST' : 'GET',
    headers: {
      Origin: base,
      'Content-Type': 'application/json',
      Cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; '),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(';')[0];
    const index = pair.indexOf('=');
    cookies.set(pair.slice(0, index), pair.slice(index + 1));
  }
  return { status: response.status, json: await response.json() };
}
assert.equal((await call('auth/session')).status, 401);
assert.equal((await call('auth/challenges', { phone: '70000000' })).status, 201);
assert.equal((await call('auth/verify', { code: process.env.DEMO_CODE, remember: false })).status, 200);
const account = await call('auth/session');
assert.equal(account.status, 200);
assert.equal(account.json.data.serviceNumber, '001234');
const invoices = await call('invoices?q=mayo&status=pending&sort=newest');
assert.equal(invoices.status, 200);
assert.equal(invoices.json.data.length, 1);
assert.equal(invoices.json.data[0].totalMinor, 4800);
const calculation = await call(`invoices/${invoices.json.data[0].id}/calculation`);
assert.equal(calculation.status, 200);
assert.equal(calculation.json.data.invoice.volumeM3, 12);
assert.equal((await call('evaluation', { operation: 'report' })).status, 404);
assert.equal((await call('auth/logout', {})).status, 200);
assert.equal((await call('auth/session')).status, 401);
console.log('Server smoke passed: real session, PostgreSQL reads, calculation and disabled evaluation.');
