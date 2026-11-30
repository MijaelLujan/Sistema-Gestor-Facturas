import { test, expect, type Page } from '@playwright/test';
import { createDatabaseClient } from '../../src/server/db/create-client';
import { testEnvironment } from '../../scripts/test-environment';
async function login(page: Page, phone = '70000000') {
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/acceso');
  await page.getByLabel('Número de celular').fill(phone);
  await page.getByRole('button', { name: 'Solicitar código de demostración', exact: true }).click();
  await page.getByLabel('Código de verificación').fill('246816');
  await page.getByRole('button', { name: 'Verificar código', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mis facturas', exact: true })).toBeVisible();
}
async function failure(page: Page, operation: string, phase: 'before' | 'after') {
  const response = await page.request.post('/api/evaluation', {
    headers: {
      Origin: 'http://127.0.0.1:3100',
      'x-evaluation-secret': process.env.EVALUATION_SECRET ?? '',
    },
    data: { operation, failure: phase, delayMs: 0 },
  });
  expect(response.status()).toBe(200);
}
test('flujo completo, retorno, validación, borrador y reintento sin duplicados', async ({
  page,
}, testInfo) => {
  await login(page);
  await expect(page.getByText('Bs 48,00', { exact: false }).first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('facturas-mobile.png'), fullPage: true });
  await failure(page, 'invoices', 'before');
  await page.reload();
  await expect(
    page.getByRole('alert').filter({ hasText: 'No pudimos cargar los datos' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.getByRole('link', { name: /Mayo 2026/ })).toBeVisible();
  await page.getByRole('link', { name: 'Buscar', exact: true }).click();
  await page.getByLabel('Mes o año').fill('mayo');
  await page.getByRole('button', { name: 'Ver resultados', exact: true }).click();
  await expect(page.getByRole('link', { name: /Mayo 2025/ })).toBeVisible();
  await page.getByLabel('Ordenar por').selectOption('oldest');
  await page.getByRole('button', { name: 'Filtros', exact: true }).click();
  await page.getByLabel('Pendiente', { exact: true }).check();
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  await expect(page.getByText('1 resultado · Pendientes')).toBeVisible();
  await page.getByRole('link', { name: /Mayo 2026/ }).click();
  await page.getByRole('link', { name: 'Ver cómo se calcula' }).click();
  await expect(page.getByText('262 − 250 = 12 m³', { exact: true })).toBeVisible();
  await page.getByText('Lecturas del medidor', { exact: true }).click();
  await expect(page.getByText('Lectura anterior', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('calculo-mobile.png'), fullPage: true });
  await page.getByRole('link', { name: 'Detalle de factura', exact: true }).click();
  await page.getByRole('link', { name: 'Resultados', exact: true }).click();
  await expect(page.getByLabel('Mes o año')).toHaveValue('mayo');
  await expect(page.getByLabel('Ordenar por')).toHaveValue('oldest');
  await expect(page.getByText('1 resultado · Pendientes')).toBeVisible();
  await page.getByRole('link', { name: 'Historial', exact: true }).click();
  await page.getByRole('switch').click();
  await page.getByLabel('Elegir mes').selectOption('2026-04');
  await page.screenshot({ path: testInfo.outputPath('historial-mobile.png'), fullPage: true });
  await page.getByRole('link', { name: 'Reportar consumo', exact: true }).click();
  const description = `Revisar lectura de abril. Prueba ${Date.now()}`;
  await page.getByLabel('Descripción del problema').fill(description);
  await page.getByRole('button', { name: 'Revisar reporte', exact: true }).click();
  await page.getByRole('button', { name: 'Editar descripción' }).click();
  await expect(page.getByLabel('Descripción del problema')).toHaveValue(description);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await page.reload();
  await expect(page.getByLabel('Descripción del problema')).toHaveValue(description);
  await page.getByRole('button', { name: 'Revisar reporte', exact: true }).click();
  await failure(page, 'report', 'after');
  await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'No pudimos confirmar el envío' }),
  ).toBeVisible();
  await expect(page.getByText(description, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reintentar envío' }).click();
  await expect(page.getByRole('heading', { name: 'Reporte enviado', exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Object.keys(sessionStorage).filter((key) => key.startsWith('codesoft:report:')).length,
      ),
    )
    .toBe(0);
  const db = createDatabaseClient(testEnvironment().DATABASE_URL);
  try {
    expect(await db.consumptionReport.count({ where: { description } })).toBe(1);
  } finally {
    await db.$disconnect();
  }
  await page.screenshot({ path: testInfo.outputPath('confirmacion-mobile.png'), fullPage: true });
  const confirmation = page.url();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Reporte enviado', exact: true })).toBeVisible();
  expect(page.url()).toBe(confirmation);
  await page.getByRole('link', { name: 'Volver al historial' }).click();
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Elegir mes')).toHaveValue('2026-04');
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: testInfo.outputPath('historial-320.png'), fullPage: true });
});
test('cuentas al día y sin facturas, cierre de sesión y protección', async ({ page }) => {
  await login(page, '70000001');
  await expect(page.getByText('No tienes facturas pendientes.')).toBeVisible();
  expect((await page.request.get('/api/invoices/demo-main-2026-5')).status()).toBe(404);
  expect(
    (
      await page.request.post('/api/reports', {
        headers: { Origin: 'https://invalid.example' },
        data: {},
      })
    ).status(),
  ).toBe(403);
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cerrar sesión', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Tu cuenta, a mano' })).toBeVisible();
  await login(page, '70000002');
  await expect(page.getByRole('heading', { name: 'Aún no hay facturas' })).toBeVisible();
});

test('acceso adaptable, teclado, tipografía y destino protegido', async ({ page }, testInfo) => {
  await page.goto('/facturas/demo-main-2026-5');
  await expect(page).toHaveURL(/\/acceso\?next=/);
  await expect(page.getByRole('heading', { name: 'Tu cuenta, a mano' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Ir al contenido' })).toBeFocused();
  await expect(
    page.getByRole('button', { name: 'Solicitar código de demostración', exact: true }),
  ).toBeDisabled();
  await page.getByLabel('Número de celular').fill('700');
  await page.getByLabel('Número de celular').blur();
  await expect(
    page.getByText('Completa los 8 dígitos del celular, empezando por 6 o 7.'),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: testInfo.outputPath('acceso-320.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  expect(
    await page.getByRole('heading', { level: 1 }).evaluate((el) => getComputedStyle(el).fontSize),
  ).toBe('28px');
  expect(await page.evaluate(() => document.fonts.check('16px "Instrument Sans"'))).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('acceso-desktop.png'), fullPage: true });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect((await page.request.get('/api/invoices')).status()).toBe(401);
});
