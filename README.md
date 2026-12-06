# Codesoft · Consulta de facturas de agua

Prototipo funcional para la Guía 5 de Interacción Humano Computador. Next.js App Router, React, TypeScript estricto, CSS Modules, Prisma y PostgreSQL. Diseño mobile first basado en los HTML de alta fidelidad de la carpeta superior, con Instrument Sans local.

## Desarrollo con PostgreSQL local

Requisitos: Node.js 24 y Docker Desktop con contenedores Linux.

1. Copiar `.env.example` a `.env.local` si aún no existe. Generar un `AUTH_SECRET` aleatorio de al menos 32 caracteres. Conservarlo para que las sesiones no se invaliden entre reinicios.
2. Ejecutar:

```powershell
npm ci
npm run docker:db
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Abrir **http://127.0.0.1:3000**. Esa dirección coincide con `APP_ORIGIN`; utilizar el mismo origen para las mutaciones.

PostgreSQL local escucha en `127.0.0.1:54329`, base `codesoft`, esquema `codesoft`, usuario `codesoft`, contraseña local `codesoft_local_dev`. El puerto evita conflictos con otros PostgreSQL. El volumen `codesoft_pgdata` conserva facturas, sesiones y reportes. El seed es idempotente, crea datos faltantes y no borra ni sobrescribe reportes.

## Aplicación completa en Docker

Con `.env.local` preparado:

```powershell
docker compose up --build -d
docker compose ps
docker compose logs app
docker compose down
```

Compose inicia `db`, espera su healthcheck, ejecuta `prepare` (migraciones y seed) y luego `app` en http://127.0.0.1:3000. La aplicación corre como usuario sin privilegios en una imagen multietapa. Las credenciales no entran en el contexto de construcción. `docker compose down` conserva el volumen; no utilizar `down -v` si se quieren conservar los datos.

Para desarrollar con recarga rápida, levantar solo `db` y ejecutar Next.js en el host. Para comprobar la imagen de entrega, levantar todos los servicios. No ejecutar simultáneamente Next.js del host y el contenedor en el puerto 3000.

## Acceso de evaluación

| Celular  | Escenario                                 | Código |
| -------- | ----------------------------------------- | ------ |
| 70000000 | Cuenta 001234, una factura pendiente      | 246816 |
| 70000001 | Cuenta 001235, todas las facturas pagadas | 246816 |
| 70000002 | Cuenta 001236, sin facturas               | 246816 |

El celular acepta espacios y prefijo +591. El código permite pegado. Hay un máximo de 5 intentos por desafío, espera de 30 segundos entre solicitudes y un límite de 10 solicitudes por cuenta en una hora. Reenviar invalida el desafío anterior. Sin recordar dispositivo, la sesión vence en 8 horas; con la casilla, en 30 días. Códigos y tokens se guardan mediante HMAC con secreto del servidor. La cookie es HttpOnly, SameSite=Lax y Secure cuando `APP_ORIGIN` usa HTTPS.

## Recorridos

1. Acceder, buscar `mayo`, filtrar por Pendiente, ordenar y abrir mayo de 2026. Abrir el cálculo y desplegar lecturas. Regresar conserva la consulta y el orden.
2. Abrir Historial, seleccionar abril de 2026 y Reportar consumo. Escribir, revisar y editar. Enviar y recargar la confirmación: se consulta el reporte persistido. Regresar conserva mes, periodo y filtro.
3. Buscar `enero 2022` para ver ausencia de resultados. Usar la cuenta sin facturas y la cuenta al día para comprobar estados reales.
4. En Historial, cambiar el periodo a mayo 2026 y activar atípicos para ver el vacío del filtro.
5. Cancelar una descripción escrita: el diálogo permite seguir editando o descartarla. Una recarga recupera el borrador por cuenta y factura cuando sessionStorage está disponible.

Los criterios de consulta viven en la URL. Se validan las rutas de retorno internas. Las respuestas antiguas de búsqueda se cancelan para que no sustituyan resultados recientes.

## Fallas controladas

Desactivadas por defecto. Para evaluación local, configurar `EVALUATION_ENABLED=true` y un `EVALUATION_SECRET` aleatorio, y reiniciar el servidor. Nunca habilitar estas rutas en la versión pública. No hay controles de diagnóstico dentro del recorrido del participante.

Con una sesión iniciada, las pruebas llaman a `POST /api/evaluation` con el encabezado `x-evaluation-secret`, el Origin de la aplicación y JSON:

```json
{ "operation": "report", "delayMs": 0, "failure": "after" }
```

Operaciones: `summary`, `invoices`, `history`, `detail`, `calculation`, `report`, `confirmation`. `delayMs` admite 0–5000; `failure` admite `before`, `after` o `null`. El control se asocia a la sesión y a la operación. La falla se consume una sola vez; se puede restaurar con `failure:null` y `delayMs:0`. Sin la configuración y el secreto, la ruta devuelve 404.

- Carga: red lenta en herramientas del navegador o `delayMs`.
- Error de lectura: `failure:before`; Reintentar consulta PostgreSQL realmente.
- Error antes de guardar: `operation:report`, `failure:before`; el texto permanece.
- Respuesta fallida tras guardar: `operation:report`, `failure:after`; reintentar recupera la misma fila por clave única de envío.
- Tras un envío de resultado incierto, primero se recupera su confirmación con el mismo contenido y clave. No se permite editar ese intento y generar silenciosamente un segundo reporte.

Si se vuelve al historial durante un resultado incierto, el borrador y su clave se conservan. Un ID confirmado también se guarda antes de cambiar de URL para recuperar la confirmación tras una interrupción.

## Pruebas técnicas

```powershell
npm run typecheck
npm run lint
npm test
npm run test:prepare
npm run test:integration
npx playwright install chromium
npm run test:e2e
npm run build
```

`test:prepare` deriva una conexión al esquema aislado `codesoft_test`, aplica migraciones y crea datos de evaluación. Para otra base, definir `TEST_DATABASE_URL` cuyo esquema cumpla `codesoft_*test`. Las pruebas rechazan el esquema principal. La integración utiliza PostgreSQL real y cuentas temporales propias; no utiliza mocks para la persistencia. Playwright compila e inicia un servidor de producción en el puerto 3100, habilita fallas solo en ese servidor y conserva trazas de fallos. Así se comprueba el comportamiento de entrega sin los montajes repetidos de efectos del modo estricto de desarrollo. Ejecutar `test:prepare` antes de las pruebas de integración y navegador.

Cubren cálculo, autorización, límites del código, sesión, búsqueda, filtros, orden, historial, revisión, edición, descarte, borrador, respuesta perdida, reintentos, confirmación persistente y retorno. Las pruebas de componentes comprueban errores asociados y bloqueo durante envío. Verificar adicionalmente teclado, foco, zoom 200 %, texto ampliado y ancho 320 px.

## Cambios derivados de las entrevistas

La consulta separa las facturas en Por pagar, Pagadas y Todas, con contadores. El resumen descargable en CSV incluye todos los meses de la cuenta, consumo, importe, estado y vencimiento; se puede abrir e imprimir desde una hoja de cálculo y no sustituye un comprobante de pago.

El historial abre con una tabla de texto de tamaño general y permite alternar con el gráfico conservando el mes seleccionado. El cálculo explica la equivalencia entre metros cúbicos y litros y el precio por unidad. Los códigos de acceso tienen cinco minutos de vigencia; se conservan los límites de intentos y reenvío. La entrega de WhatsApp continúa identificada como demostración.

## Reporte PDF y WhatsApp de demostración

En Mis facturas o en el detalle, Preparar reporte PDF abre la selección de una factura o de todas las de la cuenta. Se muestran el contenido y el destino Responsable de facturación. Simular descarga y envío presenta los pasos de preparación, descarga y envío automático por WhatsApp, seguidos de una confirmación explícitamente simulada.

Este recorrido no genera un PDF, no descarga archivos, no abre WhatsApp, no usa un websocket y no envía mensajes ni crea registros de envío. Puede cancelarse cerrando la ventana. El resumen CSV es una función independiente y conserva su descarga real con ese formato indicado en el botón.

## Organización y diseño

`src/app`: rutas y composición; `features`: formularios y vistas; `components`: controles y estructura; `shared/contracts`: schemas y DTO; `server/controllers`: HTTP; `server/services`: reglas y autorización; `server/db`: Prisma; `prisma`: modelo, migraciones y seed.

La interfaz conserva los colores y la escala documentada de Instrument Sans. Fuentes locales 400/500/600/700 con su licencia en `public/fonts/OFL.txt`. Las acciones principales miden al menos 50 px, controles secundarios 44 px, se usa semántica HTML, foco visible, diálogos nativos, estados anunciados y alternativa textual al gráfico. Se respeta movimiento reducido. Los estados de factura y consumo incluyen texto además del color.
