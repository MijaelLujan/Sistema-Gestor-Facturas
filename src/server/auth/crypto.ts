import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
export const randomToken = () => randomBytes(32).toString('hex');
export function digest(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('AUTH_SECRET must have at least 32 characters');
  return createHmac('sha256', secret).update(value).digest('hex');
}
export function matches(value: string, expected: string) {
  const actual = Buffer.from(digest(value), 'hex');
  const target = Buffer.from(expected, 'hex');
  return actual.length === target.length && timingSafeEqual(actual, target);
}
