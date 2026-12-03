# Estado — Arca-front

Última actualización: 2026-12-03 (cierre de sesión). Protocolo en `CLAUDE.md` ("Protocolo entre sesiones"). Lo permanente
va en `CLAUDE.md`.

## Ramas y PRs

- Nada abierto ni sin subir. Fusionados en esta tanda: #49 (tres desenlaces, cotización en firme), #55
  (`reassessment_locked` en `/quote`), #56 y #57 (CLAUDE.md alineado con el back), #58 ("My account" → `/app`, sin
  lenguaje provisional en `/app`, rechazos sin score ni tier en `/app/analyses`).
- `main` está protegida: todo cambio, también de docs, va por PR con el check `checks` en verde.

## Siguiente tarea (desbloqueada)

- **El contrato `contracts-v0.7.0-dev.1` ya está publicado** (comprobado: trae `Policy` con `pending_payment`,
  `policyNumber`, `checkoutUrl`, `paymentOptions`, `availableFrom`, y `prefill` + `attorneyCountSource` en la webapp).
  Hoy `main` instala 0.6.2.
- **Prompt 22 (checkout con Stripe, sustituye al 18)** + **Parte 2 (pre-llenado del alta desde `prefill`)**: sin
  empezar. Primer paso: subir la dependencia a 0.7.0-dev.1, `npm ci`, typecheck y tests, y revisar si el contrato
  `.strict()` rompe algo.
- Forma acordada del Prompt 22: `/checkout` → `POST /assessment/:id/policy` → redirección completa a `checkoutUrl` →
  `/checkout/confirmation?session_id=…` lee `GET /assessment/:id/policy` cada segundo hasta ~15 s (pendiente pasado el
  tope = "procesando", no error) → CTA a `/app`. Errores: 409 con póliza → confirmación; 400 → mensaje y vuelta a
  resultados; 401 → `/quote`; red → reintento. Cancelar vuelve a `/checkout` sin error. Sin aritmética de precios, sin
  "paid/received/thank you for your payment". Ocultar `SaveResultsCta` cuando se vea el CTA de compra.
- Twin PR a `dev`: en modo demo el CTA salta Stripe y va directo a una confirmación grabada, aislado al modo demo.
- Typeahead para `multi_select` con más de 8 opciones: diferido a su propio prompt.

## Decisiones tomadas en estas sesiones (no permanentes)

- El mensaje de `reassessment_locked` nunca dice "declined", pero por implicación revela un rechazo: pendiente de decidir.
- Parte 2: el alta no tiene campo "nombre de la organización", solo "Firm legal name". Sin decidir si se añade.
- Parte 2: con `attorneyCountSource: 'assessment'` el campo va de solo lectura con la línea "It's the number your quote
  was priced on. To change it, run a new assessment."; con `'estimate'`, editable.
- En `/app` quedan a propósito las etiquetas "Sample data" (datos ficticios) y los textos de "no hay pólizas"
  (`/app/coverage`, FAQ de `/app/help`, tarjeta "Coverage" del Overview): se cambian con el trabajo de pólizas de Capa 3.

## Qué hace falta de una persona

- **Fundador:** decidir el destino de la confirmación de compra en `/app` (hoy no hay nada de pólizas y una organización
  sin suscripción va a `/app/billing`); decidir el campo de nombre de la organización; decidir el mensaje de reevaluación.
- **Jesús:** confirmar que el back no activa `prefill` ni las respuestas nuevas en producción antes de que el front
  instale 0.7.0 (el front valida `.strict()`).
- PR #49 nunca se verificó contra el stack mock real, solo contra una API simulada.
