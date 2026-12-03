# Estado — Arca-front

Última actualización: 2026-12-03. Protocolo en `CLAUDE.md` ("Protocolo entre sesiones"). Lo permanente va en `CLAUDE.md`.

## Ramas y PRs abiertos

- **PR #55** (`claude/happy-thompson-hahcpf` → `main`): `/quote` maneja `409 reassessment_locked` con `availableFrom`
  ("You can run a new one from {fecha}"). Hecho y verificado. Espera el merge del fundador.
- PR #49 (Prompts 14 y 15: tres desenlaces, cotización en firme sin avisos de provisionalidad): **fusionado**.

## A medias / bloqueado

- **Prompt 22 (checkout con Stripe, sustituye al 18)** y **la Parte 2 (pre-llenado del alta desde `prefill` de
  `POST /claims`, `attorneyCountSource`)**: sin empezar. Bloqueados por el contrato `contracts-v0.7.0-dev.x`, que no
  está publicado. Lo que tiene que traer: `Policy` (`status` `pending_payment | issued | cancelled`, `policyNumber`
  nullable), la respuesta de `POST /assessment/:id/policy` (`{ checkoutUrl, policyId, status }`), `paymentOptions`,
  `ScanErrorResponse.availableFrom` opcional, y `prefill` y `attorneyCountSource` en `ClaimResponse`, todo opcional.
- Twin PR a `dev` del checkout: va con el Prompt 22. En modo demo el CTA salta Stripe y va directo a una confirmación
  grabada; esa diferencia queda aislada al modo demo.
- Typeahead para `multi_select` con más de 8 opciones: diferido a su propio prompt.
- PR #49 no se verificó contra el stack mock real (solo contra una API simulada).

## Decisiones tomadas en estas sesiones (no permanentes)

- El mensaje de `reassessment_locked` nunca dice "declined" (cualquiera puede escribir cualquier dominio). Aun así, por
  implicación revela un rechazo: pendiente de decidir.
- Parte 2: el formulario no tiene campo "nombre de la organización", solo "Firm legal name". Sin decidir si se añade.

## Qué hace falta de una persona

- **Jesús:** publicar `contracts-v0.7.0-dev.x` con los campos de arriba, todos opcionales, y no activar `prefill` en
  producción antes de que el front tenga ese contrato (`ClaimResponse` es `.strict()`: rompería "Save your results").
- **Fundador:** merge de PR #55; decidir el destino de la confirmación de compra en `/app` (hoy `/app/coverage` dice que
  no se emiten pólizas); decidir el campo de nombre de la organización en el alta.
