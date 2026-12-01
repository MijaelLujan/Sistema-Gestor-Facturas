import { test, expect, type Page } from '@playwright/test';

test.use({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
  isMobile: false,
  hasTouch: false,
});

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('las ocho vistas aprovechan escritorio y el formulario permanece a la derecha', async ({
  page,
}, testInfo) => {
  page.on('dialog', (dialog) => dialog.accept());
  async function capture(name: string) {
    await page.evaluate(() => document.fonts.ready);
    await noOverflow(page);
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
  }
  await page.goto('/acceso');
  const phone = page.getByLabel('Número de celular');
  await expect(phone).toBeVisible();
  const bounds = await phone.boundingBox();
  expect(bounds!.x).toBeGreaterThan(720);
  expect(bounds!.y + bounds!.height).toBeLessThan(1000);
  await capture('01-acceso-desktop');
  await phone.fill('70000000');
  await page.getByRole('button', { name: 'Solicitar código de demostración', exact: true }).click();
  await expect(page.getByLabel('Código de verificación')).toBeVisible();
  expect((await page.getByLabel('Código de verificación').boundingBox())!.x).toBeGreaterThan(720);
  await capture('02-verificacion-desktop');
  await page.getByLabel('Código de verificación').fill('246816');
  await page.getByRole('button', { name: 'Verificar código', exact: true }).click();
  await expect(page.getByRole('link', { name: /Mayo 2026/ })).toBeVisible();
  const summary = await page.getByRole('region', { name: 'Estado de cuenta' }).boundingBox();
  const invoices = await page.getByRole('region', { name: 'Facturas recientes' }).boundingBox();
  expect(summary!.x + summary!.width).toBeLessThanOrEqual(invoices!.x);
  await capture('03-facturas-desktop');
  await page.getByRole('link', { name: /Mayo 2026/ }).click();
  await expect(page.getByRole('link', { name: 'Ver cómo se calcula' })).toBeVisible();
  await capture('04-detalle-desktop');
  await page.getByRole('link', { name: 'Ver cómo se calcula' }).click();
  await expect(page.getByText('262 − 250 = 12 m³', { exact: true })).toBeVisible();
  await page.getByText('Lecturas del medidor', { exact: true }).click();
  await capture('05-calculo-desktop');
  await page.getByRole('link', { name: 'Buscar', exact: true }).click();
  await page.getByLabel('Mes o año').fill('mayo');
  await page.getByRole('button', { name: 'Ver resultados', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Resultados de búsqueda' })).toBeVisible();
  await capture('06-busqueda-desktop');
  await page.getByRole('link', { name: 'Historial', exact: true }).click();
  await page.getByLabel('Elegir mes').selectOption('2026-04');
  await expect(page.getByRole('link', { name: 'Reportar consumo', exact: true })).toBeVisible();
  await capture('07-historial-desktop');
  await page.getByRole('link', { name: 'Reportar consumo', exact: true }).click();
  await page
    .getByLabel('Descripción del problema')
    .fill('Revisar la lectura de abril. Comprobación de distribución de escritorio.');
  await capture('08-reporte-desktop');
  await page.getByRole('button', { name: 'Revisar reporte', exact: true }).click();
  await capture('09-revision-desktop');
  await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Reporte enviado', exact: true })).toBeVisible();
  await capture('10-confirmacion-desktop');
  await page.goto('/acceso');
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(phone).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Consulta de tu servicio de agua' }),
  ).toBeHidden();
  await capture('11-acceso-mobile');
});
