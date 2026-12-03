# Estado — Arca-front

Última actualización: 2026-12-03, cierre de sesión (Prompt 22 + Parte 2, fusionados). Protocolo en `CLAUDE.md` ("Protocolo entre sesiones"). Lo permanente
va en `CLAUDE.md`.

## Ramas y PRs

- Prompt 22 (checkout de la póliza con Stripe) y Parte 2 (alta pre-llenada desde `prefill`): **fusionados** en `main`
  (ArcaCover/Arca-front#61) y en `dev` (ArcaCover/Arca-front#62, con el atajo del modo demo). Instalan
  `@arca/contracts` 0.7.0-dev.1.
- No queda nada sin commitear ni sin subir. La rama `claude/happy-thompson-hahcpf` solo lleva este cierre de docs.
- `main` está protegida: todo cambio, también de docs, va por PR con el check `checks` en verde.

## Hecho (ya en main y dev)

- Compra: "Get coverage" en la cotización → `/checkout` → Stripe → `/checkout/confirmation` → `/app/coverage`. El detalle
  está en `CLAUDE.md` ("El flujo de compra") y el copy en `docs/copy-deck.md` §13.
- Alta de 3 pasos para comprar; las dos altas abren pre-llenadas desde `prefill`. Con `attorneyCountSource: "assessment"`,
  el número de abogados es de solo lectura.
- `ClaimResponse.prefill` se acepta ausente: un back en 0.6 no lo manda, y el front se despliega primero.
- `/quote?expired=1` dice que la sesión terminó.
- `availableFrom` es un día (`YYYY-MM-DD`, America/New_York) y ahora se imprime ese mismo día en cualquier zona horaria.
  Antes, en EE. UU. salía el día anterior.
- `/app/coverage`, la tarjeta Coverage del Overview y la FAQ de `/app/help` ya no dicen que Arca no puede emitir pólizas.
- Verificado:
  - typecheck, lint (sin warnings nuevos), 1173 tests, y build de producción con check-no-debug: 0 secretos, 0 fugas.
  - En Chromium a 1440 y 390 contra una API interceptada: el CTA redirige al `checkoutUrl` y el cancel vuelve sin
    error; la confirmación emitida no usa palabras de cobro; "processing" sale a los 14.6 s; no hay scroll horizontal.

## Lo que falta o queda a medias

- **Modo demo:** la grabación (`lib/demo/recording.json`) es de 0.6 y no trae `paymentOptions`, así que en demo el CTA
  de compra no aparece. El atajo (demo → confirmación sin Stripe) está en el código, pero no se ve hasta regrabar con el
  stack mock del back en 0.7. Además hay que añadir al grabador el paso de compra y el `GET /assessment/:id/policy` emitido.
- **La póliza en `/app`** solo se ve en la pestaña que compró: falta un endpoint de pólizas por organización en el back.
- **Pre-checkout para comprar con sesión ya iniciada:** si la persona ya tiene cuenta y organización, igualmente pasa por
  el alta y crea otra organización. Mejora posible: adjuntar el análisis a la que ya tiene.
- **Acceso a `/app` tras comprar:** depende de que el back dé acceso (`paidAccess`) a una organización con póliza y sin
  suscripción. Si no lo da, `/app/coverage` cae en "Choose a plan".
- Typeahead para `multi_select` con más de 8 opciones: diferido a su propio prompt.

## Qué hace falta de una persona

- **Fundador:** probar la compra en la preview de `dev` y en producción (Stripe en modo test).
- **Jesús:**
  - confirmar las URLs de Stripe: `success_url` = `/checkout/confirmation?session_id={CHECKOUT_SESSION_ID}` y
    `cancel_url` = `/checkout`;
  - confirmar que una póliza emitida da `paidAccess` a la organización;
  - publicar `contracts-v0.7.0` final cuando toque;
  - regrabar la demo con el back en 0.7.
- **Jesús:** no activar `prefill` ni las respuestas nuevas en producción antes de que este PR esté en producción.
- PR #49 nunca se verificó contra el stack mock real, solo contra una API simulada.
