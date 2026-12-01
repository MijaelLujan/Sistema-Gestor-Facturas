import { describe, expect, it } from 'vitest';
import { isAllowedOrigin } from './origin';
const domain = 'https://sistema-gestor-facturas.vercel.app';
describe('Origen de las mutaciones', () => {
  it('acepta el dominio que sirve la aplicación aunque APP_ORIGIN conserve un valor local', () => {
    expect(isAllowedOrigin(domain, `${domain}/api/auth/challenges`, 'http://127.0.0.1:3000')).toBe(
      true,
    );
  });
  it('acepta el origen canónico configurado detrás de un proxy', () => {
    expect(isAllowedOrigin(domain, 'http://internal:3000/api/auth/challenges', `${domain}/`)).toBe(
      true,
    );
  });
  it.each([null, 'null', 'https://invalid.example', `${domain}.invalid.example`])(
    'rechaza un origen ajeno: %s',
    (origin) => {
      expect(isAllowedOrigin(origin, `${domain}/api/reports`, domain)).toBe(false);
    },
  );
});
