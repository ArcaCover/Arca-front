# Estado — Arca-front

Última actualización: 2026-12-31, siniestros (DN-15 en Arca-back). Protocolo en `CLAUDE.md` ("Protocolo entre
sesiones"). Lo permanente va en `CLAUDE.md`.

## Siniestros — 2026-12-31

- Rama `feat/claims` en los dos repos. Diseño y orden de publicación: DN-15 en Arca-back. Contratos `0.8.0-dev.1`.
- Páginas de la firma en `/app/claims`, consola de Arca en `/app/admin/claims`, avisos en la campana. Todo oculto y sin peticiones hasta
  que `/me` diga `claimsEnabled`: el front se publica antes que el back.
- Quien entra sin sesión al enlace de un correo vuelve a ese caso después de identificarse (`next` en `/app/login`).
- Pregunta antes de perder un texto sin guardar, salvo con el botón Atrás del navegador, que Next no permite detener.
- Recorrido en Chromium de dos casos completos: `npm run test:browser:claims`, con el stack en mock.
- En pilot desde el 2026-12-31 (PR #75). Producción espera a que Jesús lo diga: PR #76, abierta.
- Falta: publicar en producción con el tag final `contracts-v0.8.0`. Un member sí aporta documentos a un
  siniestro: al publicar, corregir la regla de `CLAUDE.md` §6.5.

## Microinteracciones — 2026-12-15

- Rama `feat/micro-interactions`, sale de `main`; primero PR a `dev` para evaluarla y después PR de la misma rama a `main`
  (no lleva nada del modo demo).
- Trae los skeletons que solo estaban en `dev` y seis efectos: tick de casillas, dígitos, check de éxito, skeleton con aparición,
  avisos que entran y salen, y sacudida de los campos rechazados.
- Falta: `/checkout/mock-payment`, adonde el back en mock manda el pago de una póliza, no existe en el front (404).

## Ramas y PRs

- Rama `claude/gracious-lovelace-99shor`, PR a `main` (abierto, lo fusiona el fundador). Gemela a `dev`: ver abajo.
- Instala `@arca/contracts` 0.7.0 final.

## Hecho

- `/app/coverage`, el Overview y `/app/documents` leen `GET /orgs/:id/policies`: la póliza se ve desde cualquier pestaña,
  dispositivo o día; una vencida se sigue viendo; sin pólizas, todo queda como antes.
- `/checkout` con sesión y organización: adjunta el análisis a la organización existente y abre Stripe, sin alta ni
  organización nueva. El pre-checkout queda para quien no tiene cuenta.
- `/app/documents`: "Policy declaration" descargable en PDF (`@react-pdf/renderer`, generado en el navegador).
- Verificado: typecheck, lint (sin warnings nuevos), 1189 tests, build de producción con check-no-debug (0 secretos, 0
  fugas). En Chromium a 1440 y 390 contra una API interceptada: póliza activa, vencida y sin póliza en las tres pantallas, sin
  scroll horizontal; la descarga produce un PDF de una página (revisado como imagen).

## Lo que falta o queda a medias

- La compra con sesión iniciada se probó con tests y no en el navegador contra el back real.
- **Modo demo (solo en `dev`):** la grabación sigue siendo de 0.6; además de lo que ya faltaba, necesita `GET /orgs/:id/policies`.
- Las descargas de informes de análisis de `/app/documents` siguen deshabilitadas.

## Qué hace falta de una persona

- **Fundador:** revisar la preview y fusionar el PR. Probar la descarga del PDF en un navegador real.
- **Jesús:** `POST /orgs/:id/analyses` exige acceso pagado (`payment: true`). Una organización sin plan ni póliza vigente que
  quiera comprar una póliza recibe 402 y el front la manda a Billing. Si debe poder comprar igual, el back tendría que dejar
  adjuntar sin pago cuando es para comprar una póliza.
