# Arca — Inventario de textos del sitio

Transcripción literal de la landing tal como está hoy en el código. Nada reescrito, nada corregido.
Los textos del sitio van en **inglés** porque ese es el mercado; las etiquetas y notas de este documento van en español.

- **Última actualización:** 31 diciembre 2026 (se añade la sección 14, siniestros, y cambian los textos de `/app/coverage`, el Overview, Settings y Help). Antes, 9 noviembre 2026 (se añaden la sección 10: el fallo de `/quote/scanning`, y el aviso de evidencia y el botón del PDF de `/score`; y la sección 11: el aviso único de demo, la tarjeta de pregunta, las notas y el botón del PDF de la Capa 2)
- **Secciones:** 15 — las 10 de la landing, en orden de lectura, una del embudo de cotización, una de la Capa 2, una de las cuentas reales de la webapp, una de la compra de la póliza y una de siniestros
- **Estado:** pre-lanzamiento

> Si cambias un texto en el código, **actualízalo también aquí**. Este archivo está
> referenciado desde CLAUDE.md §9.1.

**Leyenda de marcas**

- 🔴 **Ficticio** — dato inventado, no puede publicarse
- 🟡 **Revisar** — pendiente de verificar o de validar con abogado

---

## 00 · Metadatos / SEO

*No se ve en pantalla — es lo que aparece en la pestaña del navegador y en Google.*

| Campo | Texto |
|---|---|
| Título (51 car.) | Arca: AI Liability Insurance for the Legal Industry |
| Descripción (160 car.) | Arca covers what your professional liability policy doesn't: malpractice, faulty automated decisions, and regulatory exposure from the AI tools you already use. |
| Imagen al compartir | `public/og.png` (1200×630), resuelta contra `https://arcacover.com` |
| Texto alternativo | Arca — coverage for the mistakes AI makes in your name. |

---

## 01 · Navbar

*Barra fija arriba.*

**Menú "Coverages"**
- AI Professional Malpractice → `/coverage`

**Menú "Industries"**
- Legal

**Menú "Partners"**
- Producers
- Platforms

**Zona derecha**
- My account
- Get a quote 🟡 *(sin acción — el botón dorado solo aparece al bajar; arriba del todo no está)*

**Móvil, para lectores de pantalla**
- Open menu / Close menu

---

## 02 · Hero

*Primera pantalla.*

**Badge rotativo** — rota cada 3 s en este orden fijo; con movimiento reducido se queda en la primera:

1. Built for independent lawyers
2. Built for law firms
3. Built for legal partnerships

**Titular (H1)**

> Insurance for lawyers who rely on AI.

**Subtítulo**

> AI moves faster than the risks it creates. Arca is the eye that watches over your practice, from AI-drafted errors to automated decisions, so you stay protected.

**Botón**
- Get a quote 🟡 *(sin acción)*

> **Regla de audiencia:** "lawyers" y no "law firms", porque el badge nombra también al abogado independiente y a la sociedad. Por lo mismo el cierre es "so you stay protected", no "your firm".

---

## 03 · Cinta 1 — las herramientas

*Bajo el orbe, en movimiento continuo. Va en opacidad reducida, como lista de integraciones.*

**Micro-título**
- Protecting firms that use

**Los seis nombres, en este orden**

1. Harvey
2. CoCounsel
3. Lexis+ AI
4. Microsoft Copilot
5. ChatGPT
6. Google Gemini

> **Por qué no dice "Trusted by":** no son clientes ni socios nuestros. La frase dice que
> aseguramos a firmas que usan estas herramientas, no que estas herramientas trabajen con
> Arca. 🟡 *Nombrar marcas de terceros sin acuerdo conviene revisarlo con abogado.*

---

## 04 · Your policy was written before AI

*Estadísticas + tres tarjetas animadas.*

**Titular (H2)**

> Your policy was written before AI.

**Subtítulo**

> Most professional liability policies don't mention artificial intelligence. The ones that do, exclude it.

**Las tres cifras** 🔴 *(sin fuente verificable)*

| Cifra | Texto |
|---|---|
| 69% | of legal professionals now use generative AI at work |
| $500K–$2M | cost of a single AI-related malpractice event |
| 7 of 13 | major malpractice insurers report rising AI claims |

### Tarjeta 01 — When AI gets it wrong

> An AI-drafted brief cites a case that doesn't exist. A model misreads a reconciliation. Your client sues.

En la animación aparece la etiqueta **"citation not found"**.

### Tarjeta 02 — When your policy says no

> You file the claim. Your carrier points to the AI exclusion. You're covering the defense yourself.

Textos de la barra: "POLICY LIMIT" · "$10M" · "AI sub-limit: $500K" · "not covered for AI" · sello "ILLUSTRATIVE EXAMPLE".
Al pasar el ratón muestra "covered for AI" / "not covered for AI".

### Tarjeta 03 — When the regulator calls

> Bar associations and state courts are writing AI rules. Non-compliance is a disciplinary matter, not just a claim.

Feed en bucle 🔴 *(eventos inventados)*:
- State court issues AI disclosure guidance for filings
- Bar association opinion on supervising AI-assisted work
- Regulator opens consultation on automated advice
- Disciplinary action reported over unverified AI output

*Cada uno lleva debajo, a la vista del visitante: "PLACEHOLDER · JURISDICTION · DATE".*

---

## 05 · Cinta 2 — los riesgos

*Entre el problema y la solución, en movimiento continuo. A plena opacidad: aquí el texto sí tiene que pesar.*

**Micro-título**
- The risks your current policy ignores

**Los ocho escenarios, en este orden**

1. A hallucinated citation in your brief
2. A client sues over biased AI advice
3. Your AI tool exposes privileged data
4. A regulator audits your AI workflow
5. An AI-drafted contract with wrong terms
6. Your AI vendor goes down during trial prep
7. A bar complaint over undisclosed AI use
8. A breach in AI-assisted due diligence

> Son escenarios en segunda persona, no nombres de cobertura. Sustituyen a la cinta de las
> 8 coberturas, que ya no aparece en la landing (ver apéndice).

---

## 06 · Products

*Recorrido del producto.*

**Titular (H2)**

> Coverage for the mistakes AI makes in your name.

**Subtítulo**

> One policy built for the risks your current coverage ignores.

**Eyebrow**
- From assessment to coverage

**Entradilla**

> Your firm's website tells us more than you think. We start with what's already public, then ask only what we couldn't find.

**Los cuatro pasos**

| # | Título | Descripción |
|---|---|---|
| 01 | Know your risk in minutes | Enter your firm's website and email. Arca's Score Engine scans public signals automatically — no forms, no questions yet. |
| 02 | See where you stand | A clear picture of how your AI use holds up — what's solid, what's exposed, and where to fix it first. |
| 03 | Get real numbers | Three coverage options, ready to compare — clear pricing, no waiting on a quote. |
| 04 | Bind in minutes | Sign electronically, choose how you pay, and the policy is issued. |

---

## 07 · Panel del producto

*Las cuatro escenas sobre el vídeo de océano. Cada paso de la sección anterior enciende una escena.*
*Son maquetas de un producto que aún no funciona: todos los números de aquí son ilustrativos.*

### Escena 01 — El escaneo

- Encabezado: **AI GOVERNANCE SCAN** · "Under 60 seconds"
- Campos: *Firm website* → `yourfirm.com` · *Work email* → `you@yourfirm.com`
- Mientras escanea, va diciendo:
  - Reading your website
  - Checking your tech stack
  - Checking public records
- Resultado: **72/100** 🔴 · etiqueta dorada **HIGH CONFIDENCE** · "Pre-score, nothing asked yet"

### Escena 02 — El cuestionario

- Encabezado: **AI GOVERNANCE SCORECARD** · contador "1 of 5"
- Las cinco preguntas:
  1. Which AI tools does your firm use for client work?
  2. Who reviews AI-assisted work before it leaves the firm?
  3. Does client data ever go into a consumer AI tool?
  4. Do you have a written AI policy your team follows?
  5. Has your team been trained on where AI gets things wrong?
- Al pie: "Only what the scan couldn't answer on its own"

### Escena 03 — Resultado y precios

- Marcador: **86/100** 🔴 · bajo el arco "LOWER" / "STRONGER"
- Insignia: **FORTIFIED**
- Al lado: "Your AI governance holds up well"
- Dos hallazgos:
  - **Strong:** Human review process
  - **Watch:** Data handling
- Las tres cotizaciones 🔴 *(primas inventadas)*:

| Plan | Prima | Límite |
|---|---|---|
| GOOD | $3,150 | $500K |
| BETTER *(destacado)* | $4,420 | $1M |
| BEST | $6,900 | $2M |

- Bajo cada precio: "per year"
- Al pie: "Three options, ready to compare — no underwriter call."

### Escena 04 — La emisión

| Paso | Detalle |
|---|---|
| Signed | Warranty statement · e-signature |
| Payment confirmed | Secure payment processed |
| Policy issued | Documents in your inbox |

- Cierra con la insignia **ACTIVE!**

---

## 08 · Testimonials

*Tarjeta única con tres testimonios alternables.*

> 🔴 **Firmas, citas y métricas son inventadas en su totalidad.** Arca no tiene carrier ni ha emitido pólizas, así que ninguno de estos resultados ha ocurrido.

**Titular (H2)**

> What our clients say.

**Subtítulo**

> How legal teams are closing the gap in their AI coverage.

### Northwind Legal

- **Titular:** How Northwind Legal contained AI hallucination risk
- **Cita:** "We were drafting with AI months before anyone asked who covers it. Arca answered that in an afternoon."
- **Autor:** Jordan Ellis, Managing Partner
- **Métricas:** $2.5M — Coverage limit secured · 100% — Audit trail compliance

### Vanguard Legal Group

- **Titular:** How Vanguard Legal Group put a review process behind every AI draft
- **Cita:** "The assessment found gaps our own partners had missed. Fixing them lowered what we pay."
- **Autor:** Priya Shah, Chief Legal Officer
- **Métricas:** 18 pts — Governance score gain · 6 days — From scan to bound

### Apex Partners Law

- **Titular:** How Apex Partners Law covered the work its AI tools touch
- **Cita:** "Our old E&O policy went quiet on AI. This one says exactly what happens when a tool gets it wrong."
- **Autor:** Daniel Rees, Head of Risk
- **Métricas:** 42 — Attorneys covered · 3 hrs — Total partner time spent

---

## 09 · Pre-footer y footer

*Cierre sobre el vídeo de océano.*

**Titular de cierre**

> Don't navigate AI risk alone

**Subtítulo**

> Whether you're exploring coverage or ready to get a quote, we're here.

**Botón**
- Start a conversation → Calendly `arcacover/discovery`, en pestaña nueva

### Footer

**Contact**
- hello@arca.com 🔴 *(correo de relleno, y con un dominio que ya no es el nuestro — sería @arcacover.com)*
- Questions? We'd love to hear from you.

**Resources**
- Terms of Service
- Privacy Policy
- FAQ

**Company**
- Partners
- Blog
- Careers

**Follow us**
- LinkedIn · X *(solo iconos, sin enlaces todavía)*

**Aviso legal**
- © 2026 Arca. All rights reserved.

---

## 10 · Embudo de cotización — `/quote/scanning` y `/score`

*Fuera de la landing. Aquí solo están los textos que se reescribieron en noviembre de 2026
tras el primer scan real del fundador: el fallo del scan, el aviso de evidencia y la descarga
del informe. El cuestionario y sus resultados están en la sección 11. El resto del embudo
(formulario de `/quote`, mensajes de espera, tarjetas de señales) sigue sin transcribir.*

### `/quote` — campos del formulario

*Desde el 2026-12-13 (Prompt 26). Cada campo lleva una etiqueta visible encima; el placeholder del sitio web es
solo un ejemplo y el del email desaparece. El botón ya no está apagado con el formulario vacío: al pulsarlo,
cada campo vacío muestra su error.*

| Elemento | Texto |
|---|---|
| Etiqueta del email | Work email |
| Etiqueta del sitio web | Firm website |
| Placeholder del sitio web | smithlaw.com *(antes: "Firm website (e.g. smithlaw.com)")* |
| Email vacío *(nuevo)* | Please enter your work email. |

### `/quote` — dominio en espera de reevaluación

*Desde el 2026-12-02 (Prompt 22). La API responde `409 reassessment_locked` con `availableFrom` cuando el dominio tuvo
un assessment rechazado hace menos de N días. Sale como error del formulario, debajo del botón. **No menciona ninguna
evaluación ni el motivo** (decisión del 2026-12-03): cualquiera puede escribir cualquier dominio, y como solo los
rechazos tienen esta espera, hablar de una evaluación previa ya insinuaba el resultado. La
fecha va en la zona horaria del visitante (`lib/reassessment-locked.ts`).*

| Caso | Texto |
|---|---|
| Con fecha | This website can be scanned again from {March 2, 2027}. |
| Sin fecha válida | This website can't be scanned again yet. Please try again later. |

### `/quote/scanning` — cuando el scan falla

**Titular**

> We couldn't finish your scan

**Texto** — el motivo y, siempre, la misma frase final:

> *[motivo]* Please try again shortly.

| Cuándo | Motivo |
|---|---|
| El scan termina `FAILED` | Something went wrong on our side, or a source we rely on was temporarily unavailable. |
| Pasan 11 minutos sin resultado | The scan is taking longer than expected. |
| Se pierde el contacto con la API (sin red, o la API no responde) | We lost contact with the scan service. Check your connection. |
| La API responde con un error hasta agotar la espera | El mensaje de la API |

**Botón**
- Try another scan → `/quote`

> **Qué cambió.** Antes decía "We could not read enough about your firm to score it. This
> usually means the site blocked us…". Ya no es verdad: una web que no se puede leer **por
> ninguna causa del propio sitio** (el `robots.txt` lo prohíbe, 401/403 o una página de
> verificación, DNS que no resuelve, conexión rechazada, plazo agotado, 5xx, `robots.txt`
> inalcanzable) ya **no** hace fallar el scan. Termina con resultado y pasa a `/score` (ver
> abajo). `FAILED` queda para fallos nuestros (almacenamiento, el pipeline, la extracción del
> modelo sobre páginas que sí se leyeron, nuestro plazo), y por eso el texto pide reintentar y
> no sugiere usar otra dirección. Antes de noviembre de 2026 solo las causas definitivas
> terminaban con resultado; las transitorias también fallaban (DN-12 §14 en Arca-back).

### `/score` — aviso de evidencia

*Un solo bloque, siempre visible, encima del nombre de la firma. Dice cuál de los tres casos
aplica (con evidencia insuficiente para puntuar cambia su cierre; ver la subsección siguiente). Nunca imprime flags ni códigos internos, y nunca nombra una decisión ni un precio.*

**Caso 1 — respondieron las tres fuentes** *(fondo bruma, icono de información)*

> All three public sources answered: your website, the Florida Bar register and the lawyer review directory.

Si aun así la evidencia no alcanza para suscribir, se añade:

> What they show is not enough for a coverage decision on its own.

*(Esta segunda frase antes no salía cuando todas las fuentes habían respondido: el aviso
entero solo aparecía si faltaba alguna fuente.)*

**Caso 2 — faltó alguna fuente** *(fondo oro suave, icono de aviso)*

Una frase por tipo de hueco, en este orden, y después el cierre:

| Qué pasó | Frase |
|---|---|
| La web se leyó solo en parte | We could only read part of your website. |
| Un directorio no respondió (error o tiempo agotado) | The Florida Bar register did not answer. · The lawyer review directory did not answer. · The Florida Bar register and the lawyer review directory did not answer. |
| Un directorio respondió a medias | The Florida Bar register answered only in part. · The lawyer review directory answered only in part. |
| Un directorio no se llegó a consultar (no había datos suficientes de la firma para buscarla) | We could not look your firm up in the Florida Bar register. · …in the lawyer review directory. · …in the Florida Bar register or in the lawyer review directory. |

**Cierre**

> This score rests on less evidence than usual.

Y, si la evidencia no alcanza para suscribir:

> It is not enough for a coverage decision on its own.

Si el scan quedó parcial pero ninguna fuente lo explica, la frase es una sola:

> Part of the public evidence could not be read, so this score rests on less evidence than usual.

**Caso 3 — no se pudo leer la web de la firma** *(fondo oro suave, icono de aviso)*

*Sale cuando el resultado trae el flag `WEBSITE_UNAVAILABLE` o cuando la fuente web no se pudo
usar. Es el único aviso de la pantalla para este caso. En el lugar del score no hay número ni
tier: sale el estado "No score from public evidence" (subsección siguiente). La tarjeta "Refine
your score" sube y queda justo debajo: el cuestionario es la acción principal.*

> We could not read your firm's website, so we have no public evidence to score. The
> assessment below gives you a score based on your answers, marked as low confidence. This is
> not a coverage decision.

Es igual para cualquier causa (negativa del sitio, DNS, plazo, 5xx…) y para cualquier tier que
mande la API: la API sigue enviando 0 y `CRITICAL`, pero la pantalla no los enseña.

> **Qué cambió (decisión de Jesús del 2026-11-17, DN-12 §14 en Arca-back).** Antes decía que lo no
> verificado "places your firm in the highest-risk group for now" y que el caso "will need a
> manual review", con el 0 y el `CRITICAL` en el gauge. Esa era la decisión D4: una web ilegible
> como grupo de mayor riesgo con revisión manual (override `REFERRAL_SENIOR`). Se sustituyó: una
> web que no se pudo leer no dice nada malo de la firma, solo que no tenemos evidencia pública.
> Se presenta como **confianza baja**, no como alto riesgo, y el cuestionario puntúa solo con las
> respuestas. Nunca volver a escribir "highest-risk group" ni "manual review" para este caso.

### `/score` — sin evidencia suficiente para puntuar

*Dos estados hermanos, los dos sin número, sin tier y sin el gauge (`notRated` en
`adaptScore` de `@arca/contracts`, con `reason`). El PDF del Quick Scan aplica los mismos (`scoreWithheld`,
DN-12 §12 y §14 en Arca-back).*

**Web ilegible (`reason: "website_unavailable"`)** — *caso 3 del aviso; va primero, también para
una web caída sin flag.* Un bloque bruma con icono de ayuda:

> **No score from public evidence**
>
> Confidence: low

*No repite la frase del aviso: el porqué se dice una vez, arriba.*

**Evidencia escasa (`reason: "thin_evidence"`)** — *sale cuando la confianza es baja (`LOW`) y la
Capa 1 pudo evaluar menos de 2 de sus 4 categorías (cuenta toda categoría que no esté
`UNKNOWN`, también las parciales). No sale con la web ilegible, que tiene el estado de arriba.
La regla vive en `hasInsufficientEvidence`.*

En lugar del gauge, el tier y la línea de confianza, un bloque bruma con icono de ayuda:

**Titular**

> Not enough evidence to rate

**Texto**

> We could evaluate only *{n}* of 4 areas from public sources, so we are not showing a score.
> The assessment below fills in what public sources cannot show.

Si no se pudo evaluar ninguna, la primera frase es:

> We could not evaluate any of the 4 areas from public sources, so we are not showing a score.

*"Refine your score" sube justo debajo, como en el caso 3: es la acción principal. Las barras
de categoría, las señales y el botón del PDF no cambian.*

**Aviso de evidencia en este caso.** Solo dice qué fuentes fallaron y cierra con la frase de
decisión; no habla de "this score", porque no hay score en pantalla:

> *[frases de hueco del caso 2]* This is not a coverage decision.

Con las tres fuentes respondiendo:

> All three public sources answered: your website, the Florida Bar register and the lawyer review directory. This is
> not a coverage decision.

Si ninguna fuente explica el hueco: "Part of the public evidence could not be read. This is not
a coverage decision."

**Webapp (`/app`).** Un análisis guardado solo con scan en cualquiera de los dos estados no
muestra número ni tier de riesgo: la lista y la comparación dicen "—" y "NOT SCORED", y la
tarjeta muestra el gauge vacío con "NOT SCORED" y, en lugar de la línea de decisión, una frase
(`notRatedText`):

| Estado | Frase |
|---|---|
| Web ilegible | We could not read your firm's website, so we have no public evidence to score. |
| Evidencia escasa | We could evaluate only *{n}* of 4 areas from public sources, so we are not showing a score. |

Un análisis con assessment de una web ilegible (flag `LAYER1_UNAVAILABLE`) enseña el score de
las respuestas y su tier, con la línea de `/assessment/results`: "Based only on your answers; no
public evidence could be verified (low confidence)."

> **Por qué (noviembre 2026).** Un scan real de hklaw.com mostró "3 / 100 CRITICAL" cuando solo
> se pudo evaluar una de las cuatro categorías (Professional Standing, parcial) y la confianza
> era baja. Se leía como un juicio sobre la firma y era un hueco en lo que pudimos ver.

### `/score` — descarga del informe

*Botón secundario (contorno marino, icono de descarga) debajo del nombre de la firma, en el
bloque del score. El dorado queda para "Refine your score".*

| Estado | Texto |
|---|---|
| Normal | Download report (PDF) |
| Generando | Preparing your report… |
| Error (junto al botón) | We could not prepare your report. Please try again. |

*Antes era el enlace gris "Download Quick Scan Report", al final de la página.*

### `/score` — otros textos retocados

- **Confianza:** Confidence: high · Confidence: medium · Confidence: low *(antes el valor
  salía en mayúsculas, tal cual llega de la API)*
- **Barras de categoría:** "partial evidence" cuando la categoría se puntuó a medias y
  "no evidence" cuando no se pudo puntuar *(antes las dos decían "partial evidence")*

### `/score` — abogados con licencia fuera de Florida

*Noviembre de 2026, tras el scan real de lemonlawgrouppartners.com (firma de lemon law con oficinas
en Florida y abogados con licencia en otros estados). La regla la fija la API (DN-12 §15 en
Arca-back): solo los abogados de Florida cuentan para las reglas del Florida Bar; los que tienen
licencia solo fuera de Florida ni suman ni restan. La API lo marca con el flag
`ATTORNEYS_OUTSIDE_FLORIDA` y pone la cuenta en el motivo de la regla B3; la pantalla nunca
imprime el flag.*

**Línea bajo las barras de "Score breakdown"** *(texto marino al 60%, icono de información; una
sola vez)*

> Professional Standing covers Florida only. *[N]* of your *[total]* attorneys are licensed
> outside Florida, so they were not scored against the Florida Bar.

Si la cuenta no se puede leer:

> Professional Standing covers Florida only. Attorneys licensed outside Florida were not scored
> against the Florida Bar.

No sale con la web ilegible: ahí no hay Professional Standing que matizar.

**Tarjeta de señal B3** — con el flag, el porcentaje es de los abogados de Florida:

> *[X]*% of the firm's Florida attorneys matched a Florida Bar record

*(sin el flag sigue siendo "[X]% of the firm's attorneys matched a bar record").*

**PDF del Quick Scan** — la misma línea en tercera persona, entre las notas bajo el score: "10 of
the firm's 14 attorneys…", y la misma tarjeta B3.

### `/score` — rediseño (Prompt 27, 2026-12-13)

*Diseño del CGO. Los textos que vienen del contrato no cambian: etiquetas de señales y de
categorías, aviso de evidencia, estados sin puntaje y la línea de Florida. Estos son los
rótulos de interfaz nuevos o movidos, todos del front.*

| Dónde | Texto |
|---|---|
| Arriba a la derecha (enlace a `/quote`) | Start over |
| Junto al botón del PDF (versalitas) | Scanned *[Dec 4, 2026]* *(fecha de fin del scan, en la zona horaria del visitante)* |
| Línea bajo el nombre | *[FL]* · *[Immigration]* · *[1 lawyer]* *(solo los datos que haya; ya no lleva la ciudad)* |
| Bajo el número del medidor | out of 100 |
| Tier | El nombre que manda la API, en tipo frase ("Fortress") |
| Titular del desglose | Score breakdown *(versalitas)* |
| Bajo el titular, solo con puntaje | Your *[86]* *(el mismo número redondeado que el medidor)* comes from *[three]* categories, each scored against public evidence. |
| Píldora de fuente por categoría | Your website · Florida Bar · Review directory *(solo si todas sus señales vienen de la misma fuente)* |
| Píldora con la web ilegible | Site not reachable *(solo en las categorías cuya fuente es la web; las del Florida Bar y del directorio de reseñas quedan sin píldora, porque sin web no se consultan)* |
| Panel al desplegar esa categoría | **We couldn't read your website** / The scan carried on with the sources it could reach, so this category holds only what those confirmed. The questionnaire is where the rest gets answered. |
| Categoría abierta sin señales (web leída) | The scan could not confirm any individual signal in this category. |
| Reputación, al pie del desglose | **Reputation** · *[etiquetas de sus señales]* · context only, not scored |
| Panel del CTA en la tarjeta principal | There's more to your story. / Tell us which tools your team uses and for what. A few short questions turn this pre-score into your full score. / Refine your score |

*Retirado:* el CTA del final de la página (Prompt 28: "Go a little deeper", su botón y "The pre-score is not a
coverage decision."; queda solo el de la tarjeta principal, y la página termina en la línea de reputación), el pie "© 2026 Arca", los titulares "Signals detected" (las señales viven ahora dentro
de cada categoría) y "At most 10 questions" (el tope real es 11).

---

## 11 · Capa 2 — `/assessment` y `/assessment/results`

*Fuera de la landing. Textos de las pantallas del cuestionario y de sus resultados tal como
quedaron en noviembre de 2026, tras el primer scan real del fundador. Las preguntas, sus
opciones, las ayudas y el texto de cada paso del plan los manda la API (banco de preguntas
provisional) y no se transcriben aquí.*

### Aviso de demo — retirado (Prompt 15, 2026-12-02)

*Decisión del CEO para la demo de Lloyd's Lab, en todos los entornos (también arcacover.com): el flujo se lee como una
cotización en firme. Ninguna pantalla de Capa 2 lleva aviso, y un test exige que ninguna diga "demo", "provisional",
"illustrative", "indicative", "estimate" ni "not an offer". El campo `indicative: true` del contrato sigue llegando y no se
muestra. Lo que sigue es el histórico del aviso.*

> Último texto, retirado: **Provisional assessment.** The questions, the weights and the rates are provisional until a
> carrier sets them. Any premium shown is an indicative estimate, not an offer of insurance.

*Bloque dorado suave con icono de escudo, arriba de la columna principal, en **todas** las
pantallas de Capa 2 (carga, pregunta, repaso, error, resultados). Es el único sitio donde la
pantalla dice que es una demo, y es lo que cumple la regla de honestidad (CLAUDE.md §7).*

> **Demo assessment.** The questions and the scoring are provisional, so your results are
> illustrative. This is not an insurance offer, a price or an underwriting decision.

> **Qué cambió.** La misma idea salía 3-4 veces en cada pregunta, 6 en el repaso y entre 14 y
> 24 en los resultados. Se retiraron las repeticiones:
>
> | Antes | Ahora |
> |---|---|
> | Etiqueta "DEMO WORKSPACE" junto al logo | *(retirada)* |
> | Demo question bank 0.1.0-demo.1 · 8 scored questions · Follow-ups add context | *(retirada; un tiempo quedó "Question bank 0.1.0-demo.1")* |
> | Review your answers before we calculate your demo score. | Review your answers before we calculate your score. |
> | …I understand this uses provisional demo rules and is not an insurance application or coverage decision. | …I understand this is not an insurance application or a coverage decision. |
> | See my demo score | See my score |
> | Your demo outlook | Your outlook |
> | This combined score uses the demo scoring model. It is a starting point… | This score combines the public evidence with your answers. It is a starting point… |
> | Commercial decisions are blocked for this demo. This score does not establish eligibility for insurance. | *(retirada: lo dice el aviso)* |
> | Point gains reflect the provisional demo model, not a promised outcome. | Each point gain is an estimate on its own, not a promised outcome. |
> | Illustrative next step: X. This estimate is independent of other steps and is not a pricing or coverage promise. *(en cada paso)* | Next step: X. |
> | Up to +N demo points | Up to +N points |
> | No additional improvements were identified by this demo model. | No additional improvements were identified from your answers. |
>
> Las versiones del banco y del modelo llevan la palabra "demo" dentro de su identificador
> (`0.1.0-demo.1`, `layer2-demo-fixed-coverage-0.1.0`). Desde la segunda revisión (hallazgo 13)
> las preguntas y el repaso **ya no muestran la versión del banco**, y los resultados la dejan
> en una sola línea pequeña del pie con el número y sin la palabra: "Question bank 0.1.0 ·
> Scoring model 0.1.0". Los identificadores completos siguen en el PDF y en el panel State de
> depuración.

### `/assessment` — tarjeta de pregunta

*Cada frase sale una sola vez, aunque la API la mande repetida.*

| Elemento | Texto | Cuándo |
|---|---|---|
| Etiqueta junto al dominio | Context only · does not affect your score | Preguntas de seguimiento, que no puntúan. La frase de la ayuda de la API que repite esto ("This follow-up adds context and does not change the demo score.") no se imprime; si la ayuda dice algo más, el resto se conserva. |
| Caja de contexto | *(frase de la API)* + enlace **View source** | El enlace sale cuando la evidencia citada tiene dirección; si la misma frase se cita con varias direcciones, sale un enlace por cada una. Esa evidencia ya no se repite en la lista de abajo. |
| Desplegable | Evidence from your quick scan (N) | Solo si queda evidencia distinta de la frase de contexto. N cuenta lo que se lista. |
| Evidencia con enlace | View source | |
| Evidencia sin enlace | Recorded scan signal · no source link | |
| Selección múltiple | Select all that apply. | Solo si la ayuda de la API no lo dice ya. |
| Sugerencia | A suggestion to review · Public evidence may be incomplete. Confirm this yourself, or choose a different answer below. · Use this answer | *(sin cambios)* |

*Bajo la tarjeta ya no hay nada: la línea "Question bank [versión]" se retiró.*

### `/assessment` — repaso final

**Titular**

> One last look.

**Texto**

> Review your answers before we calculate your score. You can still change anything.

**Casilla de confirmación**

> I confirm these answers are accurate to the best of my knowledge. I understand this is not
> an insurance application or a coverage decision.

**Botón**
- See my score *(mientras calcula: Calculating…)*

### `/assessment/results` — tarjeta superior

**Etiqueta**

> Your outlook

**Titular y texto**

| Caso | Titular | Texto |
|---|---|---|
| Hay score combinado | Your practices, in perspective. | This score combines the public evidence with your answers. It is a starting point for reviewing your AI practices. |
| La web no se pudo leer (flag `LAYER1_UNAVAILABLE`): el score es solo el de las respuestas | Your practices, in perspective. | Based only on your answers; no public evidence could be verified (low confidence). |
| No hay score combinado | More evidence is needed. | The quick scan did not support a combined score. Your questionnaire score is still available below. |

**Descarga del informe** — *botón secundario (contorno marino, icono de descarga) dentro de la
tarjeta superior. Desde sm, a la derecha del score y bajo el texto; en un móvil, justo debajo
de la insignia del tier y antes del texto, para que quepa en la primera pantalla como en
`/score` (en 390×844 queda a 672-714 px; antes a ~910). En móvil los resultados ocultan además
la descripción de la columna lateral. El PDF lo genera la API con los datos guardados.*

| Estado | Texto |
|---|---|
| Normal | Download report (PDF) |
| Generando | Preparing your report… |
| Bajo el botón, siempre | The download works during this 24-hour session. |
| Error (junto al botón) | We could not prepare your report. Please try again. |
| La sesión del scan terminó | This session has ended, so the report can no longer be downloaded here. |

**Web ilegible** — *ya no hay bloque de aviso aparte. Con el flag `LAYER1_UNAVAILABLE` (la API lo
pone cuando la Capa 1 traía `WEBSITE_UNAVAILABLE`) el score combinado es el de la Capa 2, la
casilla "Public evidence · Layer 1" dice "Not scored" y la línea bajo el titular es:*

> Based only on your answers; no public evidence could be verified (low confidence).

*Una sola vez en la pantalla. El PDF de la Capa 2 la imprime en tercera persona: "Based only on
the firm's answers; no public evidence could be verified (low confidence)."*

> **Qué cambió (decisión de Jesús del 2026-11-17, DN-12 §14 en Arca-back).** Antes salía un bloque
> oro con "This outlook is in the highest-risk group… needs a manual review whatever your
> answers show" (o "Until it can be read, this outlook needs a manual review…"), y el compuesto
> era Capa 1 × 0,3 + Capa 2 × 0,7 con la Capa 1 a 0, así que no pasaba de 70. Ahora el compuesto
> es la Capa 2 entera y la pantalla lo dice como confianza baja, sin grupo de riesgo ni revisión
> manual.

### `/assessment/results` — plan de acción

**Titular**

> A path forward.

**Texto** — *la única advertencia del plan; antes se repetía en cada paso*

> Suggested improvements based on your answers. Each point gain is an estimate on its own, not
> a promised outcome.

**Cada paso:** el título (la pregunta), **Next step:** *[opción siguiente, de la API]* y la
etiqueta **Up to +N points**.

**Sin pasos**

> No additional improvements were identified from your answers. This is not an assurance that
> all risks are addressed.

### `/assessment/results` — Notes for review

*Desplegable "Notes for review (N)". Antes imprimía todos los flags internos del resultado en
minúsculas ("provider cost unknown", "demo bank not approved"…). Ahora solo redacta los flags de
esta lista, en este orden; cualquier otro flag, conocido o nuevo, no imprime nada, y si no
aplica ninguno el bloque no aparece.*

| Flag | Frase |
|---|---|
| `NO_AI_POLICY` | Your answers say the firm has no AI policy yet. |
| `CONSUMER_AI_IN_CLIENT_WORK` | Free or personal AI accounts are used for client work. |
| `NO_HUMAN_REVIEW` | AI-assisted work reaches clients without a lawyer’s review. |
| `NO_CITATION_REVIEW` | AI-generated citations are not checked consistently. |
| `NO_DATA_SAFEGUARDS` | No consistent safeguards protect client information in AI tools. |
| `ANSWER_CONTRADICTS_WEBSITE` | One answer does not match what the scan read on the firm’s website. |
| `INCOMPLETE_SCORED_COVERAGE` | Some areas were scored on fewer answers than planned. |
| `INCOMPLETE_SOURCES` | The quick scan could not gather all the public evidence, so that part of the score rests on less than usual. |
| `INCOMPLETE_EVIDENCE` o `INSUFFICIENT_EVIDENCE`, sin `INCOMPLETE_SOURCES` | The public evidence about the firm was limited, so that part of the score rests on less than usual. |

*De las dos últimas sale como mucho una: si falta una fuente, la primera; si todas
respondieron pero la evidencia fue escasa (el perfil `minimal`), la segunda, que cuadra con lo
que dice `/score` en ese caso ("All three public sources answered… not enough for a coverage
decision on its own"). Antes las tres flags compartían la primera frase, que daba a entender un
fallo de recogida que no había ocurrido (hallazgo 12). Ninguna de las dos sale con la web
ilegible: la línea "Based only on your answers…" ya lo dice.*

**Pie** — *una línea pequeña*

> Completed *[fecha]*

*La fecha va en la zona horaria del visitante, no en UTC: una firma de Florida que termina por
la noche ya no lee la fecha de mañana. La línea "Question bank [versión] · Scoring model [versión]" se retiró en el
Prompt 15: se leía como build interno. Las versiones siguen en el PDF y en el panel State.*

### `/assessment/results` — guardar los resultados

*Rediseñado el 2026-11-21 (DN-13 §19): es la entrada al pre-checkout. Bloque marino entre las notas y el pie, con el botón
dorado como única acción principal. Todo lo que promete existe hoy en `/app` (análisis guardados, plan de acción con
responsable y fecha, miembros con roles, actividad); la monitorización no sale porque sus alertas siguen siendo de
muestra. El precio sale de `GET /plans`, nunca escrito en el código.*

| Elemento | Texto |
|---|---|
| Antetítulo | Keep these results |
| Título | Keep {Firm}'s results and start closing the gaps. (sin nombre en el scan: Keep your firm's results and start closing the gaps.) |
| Subtítulo (visitante) | Your ARCA workspace in five short steps. Nothing is charged before the last one. |
| Resumen del resultado | {score} / 100 (o "– not scored") · insignia del tier · {n} next steps in your action plan (1: next step) |
| Ventaja 1 | Your analysis, saved — This score and its evidence stay with the firm, past this tab's 24 hours. |
| Ventaja 2 | An action plan to work through — Each next step with an owner, a due date and its status. |
| Ventaja 3 | Your colleagues, with roles — Invite partners and staff as admins, members or viewers. |
| Ventaja 4 | A record of every change — Who did what, in an activity log owners and admins can read. |
| Botón (visitante) | Activate your account |
| Botón (con sesión, a otra organización) | Save your results to a new organization |
| Botón (con sesión, a su organización pagada) | Save your results |
| Precio | From {mensual}/month · Annual saves {n} months (los meses salen de comparar 12 mensualidades con el anual; sin ahorro de al menos un mes, solo el mensual) |
| Confianza | Secure payment by Stripe · Cancel anytime from Billing |
| Vista previa (solo si la tarjeta es ancha, decorativa) | {Firm} · Owner · Action plan · las 3 primeras acciones del resultado en "To do" · Invite a colleague |

*Antes: bloque blanco "Keep these results." con el botón "Save your results and activate your account".*

*El bloque Sale en `mock` y en `live-debug`, y en
producción solo con `NEXT_PUBLIC_WEBAPP_ENABLED=true` (cuentas reales, DN-13); sin ella, no sale.
Con cuentas reales no lleva la línea de simulación. En
`live-debug` (scan real, cuenta simulada) lleva debajo del botón una línea más, la misma que
muestran `/app/login`, `/app/signup`, la invitación, `/app/billing` y el checkout simulado:*

> Simulated in live-debug: this account and its payment are held in memory for this debug session and reset when the API restarts.

*En `mock` esa línea no sale: la franja ya dice que nada es real.*

*Desde el 2026-12-02 (Prompt 14) solo sale después de una cotización (`quote`) y en los resultados anteriores al banco
4.0, que no traen desenlace. Tras `schedule` o `declined` no sale: lleva el precio de la suscripción, y esas salidas no
muestran ninguna cifra monetaria.*

### `/assessment/results` — desenlaces del banco 4.0 (Prompt 14)

*Los textos de `message`, `what`, `why` y los pasos del plan los escribe la API; aquí solo están los de la pantalla.*

**`quote` — cotización** (Prompt 15: lenguaje de cotización en firme):

| Elemento | Texto |
|---|---|
| Antetítulo | Your quote |
| Titular | Your quote is ready. |
| Prima | {prima} per year (sin línea debajo) |

*Antes: "Your estimate" / "Your indicative estimate." (o "…, with a few steps.") y la línea "Indicative estimate, not an
offer of insurance." bajo la prima.*

**`quote` — condiciones**, en la misma tarjeta, debajo de la prima:

| Elemento | Texto |
|---|---|
| Encabezado | To keep this rate |
| Línea | {n} step(s) within the first {dueDays} days. |

*Antes: "Within the first {dueDays} days".*

**`schedule`** — se mantienen score, tier y desglose:

| Elemento | Texto |
|---|---|
| Antetítulo | Next step |
| Titular | An underwriter will finish this with you. (con `withWhom: senior underwriter`: A senior underwriter will finish this with you.) |
| Apoyo | For firms with your profile, a named underwriter confirms the details before a quote. It's part of the process, not a sign that something went wrong. |
| Debajo | el `message` de la API |
| Botón | Book a time |

*Antes: "Let's talk it through."*

**Plan de acción — bajada** (Prompt 15): Suggested improvements based on your answers. Each point gain is counted on its
own, so gains do not simply add up. *(Antes: "…is an estimate on its own, not a promised outcome.")*

**`/score` — debajo de "Refine your score"** (Prompt 15): At most 10 questions · The pre-score is not a coverage
decision. *(Antes: "Provisional rules · at most 10 questions".)*

**`declined`** — la pantalla entera. Sin score, tier, desglose, cifras, notas, informe PDF ni "New scan":

| Elemento | Texto |
|---|---|
| Antetítulo | Next step |
| Titular | Not yet, and here is the way forward. |
| Debajo | el `message` de la API |
| Mejoras (título) | What would change the result. |
| Mejoras (bajada) | Based on your answers, these are the changes that would make the biggest difference. |
| Mejoras | los 3 primeros pasos del plan: título y "Next step: …", sin insignia de puntos |
| Cierre (título) | Talk it through with us. |
| Cierre (línea) | You can run a new assessment in {N} day(s). |
| Botón | Talk to us |

### `/assessment` — texto de carga

> We're preparing your questions across three areas: AI and data governance, professional standing and firm maturity.

*Antes: "…across six areas of AI governance."*

---

## ⌦ Apéndice — texto retirado de la landing

Sigue en el código, ya no se ve en la página. Se guarda aquí porque el destino previsto es
la página Partners o una futura About.

### Cinta de coberturas — *"What we cover"*

*Estaba bajo el orbe. La sustituyen las dos cintas nuevas (§03 y §05).* El componente vive
ahora en `components/landing/CoverageBelt.tsx`, intacto y sin renderizar. Los ocho nombres
siguen en `lib/coverages.ts`, pero **ya no aparecen en ninguna parte del sitio**: el menú
"Coverages" del navbar solo dice "AI Professional Malpractice".

**Third-party** — cuando el cliente del asegurado sufre el daño
1. AI Work Product Errors
2. AI Regulatory Sanctions
3. AI Bias & Discrimination
4. AI Privacy & Confidentiality Breach

**First-party** — costos directos del asegurado
5. Error Remediation
6. AI Forensic Investigation
7. Crisis Management
8. Regulatory Compliance Costs

🟡 *Nombres sin validar con abogado ni carrier.*

### What we do

*Componente `ValuePillars.tsx`, intacto y sin consumir.*

**Titular (H2)**

> What we do.

**Subtítulo**

> Insurance built around how your practice actually uses AI — not adapted from a generic tech policy.

| # | Pilar | Descripción |
|---|---|---|
| 01 | Plain-English coverage | Policies written in language attorneys actually use — no jargon, no fine print games. |
| 02 | Built for how AI fails in practice | Coverage designed around the real ways AI creates exposure — from a hallucinated citation to a disciplinary complaint. |
| 03 | A digital process, start to finish | From assessment to bound policy, everything happens online, at the speed your firm needs. |

### How we operate

*Componente `HowWeOperate.tsx`, intacto y sin consumir. Era el texto regulatorio del sitio.*
🟡 **Pendiente de validar con abogado.**

#### Managing General Agent (MGA)

> Arca underwrites, issues, and manages every policy on behalf of the insurance carrier that assumes the risk.

#### Surplus lines

> Because AI risk is new and still evolving, our coverage is placed in the surplus lines market — built for risks the standard market hasn't caught up to yet.

#### Building toward Lloyd's coverholder status

> We are working toward Lloyd's coverholder status — a goal we're pursuing, not a status we hold today.

> ⚠️ Era el único punto donde el sitio decía explícitamente que lo de Lloyd's **todavía no
> está conseguido**. Al retirar la sección, **esa aclaración ya no está en la landing.** Si
> en algún momento el sitio vuelve a insinuar el estatus de Lloyd's, la frase tiene que
> volver con él.

---

## ↯ Qué no puede salir así

Todo lo marcado arriba, reunido. Es texto que hoy afirma cosas que no han ocurrido o que no están verificadas — en una aseguradora eso no es un detalle de redacción.

| Dónde | Qué dice | Problema |
|---|---|---|
| Testimonials | 3 firmas, citas y 6 métricas | Íntegramente inventado. No hay clientes. |
| Sección 04 | 69% · $500K–$2M · 7 of 13 | Sin fuente verificable. |
| Sección 04 · tarjeta 03 | Cuatro eventos regulatorios | Inventados. Llevan "PLACEHOLDER" a la vista. |
| Panel · escena 03 | $3,150 · $4,420 · $6,900 | Primas inventadas, sin aviso de que son ejemplo. |
| Panel · escenas 01 y 03 | Scores 72 y 86 | El Score Engine no existe todavía. |
| Footer | hello@arca.com | Dirección de relleno y dominio equivocado. |
| Cinta 1 | Harvey · CoCounsel · Lexis+ AI · Copilot · ChatGPT · Gemini | Marcas de terceros nombradas sin acuerdo. Revisar con abogado. |
| Hero | "Get a quote" | Botón visible que no hace nada. |

### Abierto por la reestructura

- **La landing sigue sin decir qué cubre**, y es deliberado: las 8 coberturas salieron con
  la cinta vieja y las sustituyen 8 escenarios de riesgo, que describen el problema, no la
  póliza. El detalle vive ahora en `/coverage`, a donde lleva el menú "Coverages" del
  navbar. Ese copy no está transcrito aquí: fuera de la landing, este documento solo
  recoge los avisos del embudo (sección 10) y las pantallas de la Capa 2 (sección 11).
- **La aclaración de Lloyd's salió de la landing** junto con "How we operate" (ver apéndice).

### Resuelto en revisiones anteriores

- La descripción SEO ya **no promete** "Get a quote in minutes".
- La página ya no mezcla tres audiencias: metadatos, badge, titular y subtítulo hablan
  todos a abogados. Accounting y consulting salieron del texto visible.
- Ya existe imagen al compartir el enlace.

---

## 12 · Webapp — cuentas reales (Supabase Auth, DN-13)

*Solo con `NEXT_PUBLIC_WEBAPP_ENABLED=true`. Las versiones simuladas de estas pantallas no cambian.*

*Desde el 2026-11-21 (DN-13 §19) el login, el alta y la invitación usan el marco del embudo: columna editorial con el orbe
y un titular a la izquierda (el h1), tarjeta a la derecha; en el móvil, apilados.*

### `/app/login`

| Elemento | Texto |
|---|---|
| Antetítulo · titular | Sign in · Welcome back. (tras pedir el código: Check your inbox.) |
| Ayuda | We'll email you a 6-digit code to verify it's you. There is no password. (tras pedir el código: Type the 6-digit code from the email to sign in.) |
| Tarjeta | Your work email · Enter your code |
| Botón | Send my code |
| Tras pedir el código (igual exista o no la cuenta) | If an account exists for {email}, we sent it a 6-digit code. It expires in 10 minutes. |
| Código nuevo | If an account exists for {email}, we sent it a new code. |
| Volver | Use a different email |

### Paso del código (login, alta e invitación)

| Elemento | Texto |
|---|---|
| Aviso (alta e invitación) | We sent a 6-digit code to {email}. It expires in 10 minutes. |
| Campo | Seis casillas, un grupo "Verification code" (lector: "Verification code, 6 digits"; cada casilla "Digit {n} of 6"). El sexto dígito verifica solo |
| Botones | Verify · Send a new code (durante 30 s: Send a new code in 0:{ss}) |
| Verificado | Verified. One moment… |
| Código incorrecto | That code is not valid or has expired. Check the latest email, or send a new code. |
| Código nuevo enviado / no enviado | We sent a new code to {email}. · We could not send a new code. Wait a minute and try again. |
| Nota del enlace y spam | Can't find it? Check your spam or junk folder: the email comes from no-reply@arcacover.com. It also has a link, which opens a page where you confirm the sign-in, on this device or another one. |

### `/app/signup` — el pre-checkout (DN-13 §19)

*Cinco pasos: You, Your firm, Plan, Verify email, Payment. El antetítulo de la izquierda es el del alta ("Save your results
and activate your account", o "Save your results to a new organization" con sesión); el titular cambia por paso. En los
modos simulados los cuatro primeros pasos son los mismos y el quinto lleva al checkout simulado.*

| Paso | Titular · ayuda (columna izquierda) | Tarjeta |
|---|---|---|
| 1 | Save your results in five short steps. · Tell us who you are and which firm the account is for. Nothing is charged before the last step. | Tell us about you: Work email (bloqueado; "From your scan. Your account uses this address.") · Full name · Your role (Managing partner, Partner, Office manager, Other) · Phone (optional) |
| 2 | The firm behind the results. · The legal name and the address go on your invoices, so the payment form does not ask for them again. | Your firm: Firm legal name · EIN (optional; "It goes on your invoices as the firm's tax ID.") · Street address · City · State · ZIP code · Licensed attorneys at the firm (a number, 1 to 500, filled in with the count the quote was priced on; "The exact number. It is the count your premium is priced on.") · States where the firm practices (Find a state; "{n} selected: …") |
| 3 | Choose how you pay. · Monthly or annual, the same workspace. You can change plan or cancel from Billing. | Choose your plan: los planes de la API ("Billed every month" / "Billed once a year") · What {Firm} gets: The analysis you just ran, saved to {Firm}, with its action plan. · A workspace for your colleagues: invite them and choose what each one can do. · Manage or cancel the plan from Billing. · Billed in US dollars, by card. Nothing is charged before the payment step. |
| 4 | One step from your results. · We'll send a 6-digit code to verify it's you. No password, now or later. (tras pedirlo: Check your inbox. · Type the 6-digit code we just sent. It creates your account and saves your results.; simulado: Confirm the email of your scan to create your account.) | Verify your email: chip con la inicial, el email y "From your scan" · We'll send a 6-digit code to this address to verify it's you — no password. The code creates your account. · Send my code · Back. Con sesión: "You're signed in as {email}, so there is no code to type." · Continue to payment. Simulado: Confirm {email} to create your account and your organization. · Create my account |
| 5 | Last step: payment. · By card, through Stripe, in US dollars. Your account and your results are already saved. | Payment: Your account and {Firm} are ready. {plan}, {precio}. · Checkout de Stripe incrustado (simulado: Continue to payment) · Prefer to pay later? You can finish later from Billing. Go to Billing |
| Columna izquierda (ancha) | Secure payment by Stripe: your card goes to Stripe, never to ARCA. · No password: you sign in with a code sent to your email. | |

| Errores en línea | Texto |
|---|---|
| Nombre | Enter your full name. (más de 120: Use at most 120 characters.) |
| Rol | Choose your role. |
| Teléfono | Enter a phone number with 10 to 15 digits, or leave it empty. |
| Razón social | Enter the firm's legal name. |
| EIN | An EIN has 9 digits, like 12-3456789. You can leave it empty. |
| Dirección | Enter the street address. · Enter the city. · Choose the state. · Enter a 5-digit ZIP code, or ZIP+4. |
| Abogados | Enter how many licensed attorneys work at the firm, from 1 to 500. |
| Estados | Choose at least one state where the firm practices. |
| Plan | Choose a plan. |
| El pago no abre | (mensaje de la API) · Try again. Ya pagado: Your organization's plan is already active. · Go to your workspace. Sin clave de Stripe: Payments are not available in this environment yet. Your account is saved: you can pay later from Billing. |

### `/app/billing/return` (nueva)

| Estado | Texto |
|---|---|
| Título | Your payment |
| Confirmando | Confirming your payment with Stripe… |
| Tras 30 s | Your payment is being confirmed. This can take a minute; Billing shows it as soon as it is done. · Check again · Back to Billing |
| Sin sesión de pago | There is no payment to confirm on this page. |
| De otra organización | We could not find this payment for {org}. If you paid, it shows in Billing within a few minutes. |

### `/app/billing` con cuentas reales

| Elemento | Texto |
|---|---|
| Tras "Pay" | Tarjeta "Payment" · {plan}, {precio}. · Checkout de Stripe incrustado · Choose another plan |

### `/app/invite/[token]`

| Elemento | Texto |
|---|---|
| Antetítulo · titular | Join an organization · You're invited. (tras pedir el código: Check your inbox.) |
| Ayuda | Your colleagues already use ARCA. Verify your email to join them: no password. |
| Primer paso | We'll send a 6-digit code to the address this invitation was sent to, to verify it's you. |
| Invitación con otra sesión | Signed in as {email}. The invitation is for one email: for any other, we email a 6-digit code to the invited address. |
| Botones | Send my code · Accept invitation (con sesión) |
| Código no enviado | We could not send the code. Wait a minute and try again. |
| Reclamo caducado o usado (410) | This link to save your results has expired or was already used. Run a new scan to save its results. |
| Invitación que ya no vale (410) | This invitation is no longer valid. Ask the person who invited you to send a new one. |
| Demasiados intentos (429) | Too many attempts. Try again in {n} minutes. |
| Auth caído (503) | Sign-in is temporarily unavailable. Please try again in a moment. |

### `/app/auth/confirm` (nueva)

| Elemento | Texto |
|---|---|
| Título | Confirm your sign-in |
| Ayuda | Press the button to finish signing in on this device. |
| Botón | Continue signing in |
| Enlace usado o caducado | This link has expired or was already used. Sign in again to get a new code. |
| Enlace incompleto | This sign-in link is incomplete. Open the latest email again, or sign in to get a new code. |
| Modos simulados | Sign-in links are not used in this environment. |
| Enlace | Sign in |

### `/app/settings` — "Your account" (todos los modos)

| Elemento | Texto |
|---|---|
| Tarjeta | Your account · Signed in as {email}. |
| Texto | Deleting your account signs you out and removes you from every organization you belong to. The organizations, their analyses and their activity stay with their other members. |
| Botón | Delete my account |
| Diálogo | Delete your account? · This cannot be undone. You will be signed out, and an organization would have to invite you again. |
| Botones del diálogo | Cancel · Yes, delete my account (tras un 503: Try again) |
| Único owner (409) | You are the only owner of an organization. Make another member an owner on the Members page, or request the organization's deletion, before deleting your account. |
| Cuenta cerrada a medias (503) | Your account is closed, but we could not finish removing your sign-in. Try again to finish. |
| Tarjeta Security (cambiado) | ARCA signs you in with a 6-digit code sent to your email. There is no password to set, change or leak. |

### Franja de `live-debug` con cuentas reales

> LIVE DEBUG · real scans · real accounts

## 13 · Compra de la póliza (Prompt 22, contracts 0.7.0)

*Todas las cifras vienen de la API: el front solo las formatea. En ninguna pantalla de la emisión se dice "paid",
"received" ni "thank you for your payment".*

### `/assessment/results` — tarjeta "Your quote" (solo si el límite trae `paymentOptions`)

| Elemento | Texto |
|---|---|
| Selector | How you pay · Annual: {total} once a year (· saves {ahorro} si lo hay) · Monthly: {n} payments of {cuota} (· first payment {primera} si difiere) |
| CTA (oro) | Get coverage |
| Pie | Secure payment by Stripe: your card goes to Stripe, never to ARCA. |

Con el CTA de compra a la vista, la tarjeta "Keep these results" no sale.

### `/checkout`

| Elemento | Texto |
|---|---|
| Antetítulo · titular | Get covered · Review your coverage. |
| Ayuda | Check the limit and the plan. Payment is on Stripe's secure page, and your policy is issued once it's confirmed. |
| Tarjeta | AI PROFESSIONAL MALPRACTICE · Limit: {límite} per claim · Annual premium · Plan: {Annual/Monthly} · {detalle} · Change limit or plan |
| CTA | Continue to secure payment (cargando: Opening secure payment…) |
| Columna izquierda | Secure payment by Stripe: your card goes to Stripe, never to ARCA. · Your policy is issued as soon as the payment is confirmed. |
| Cargando | Loading your quote… |
| Sin elección en la pestaña | Let's get back to your quote. · There is no quote to check out in this tab. Coverage starts from the results of an assessment. · Start an assessment |
| Elección inválida | That limit or plan is not part of your quote. Choose again from your results. · Back to your results |
| 400 | Your quote can't be bought with that choice. Go back to your results and choose again. · Back to your results |
| Red | We could not reach ARCA. Check your connection and try again: your choice is kept. |
| Otro error | We could not open the payment. Please try again in a moment. |
| Fallo al crear el reclamo | We could not start your account. Please try again. |
| Con sesión y organización sin plan activo (402 al adjuntar) | Your organization's plan is not active, so this assessment can't be added to it yet. Renew it from Billing, then come back to buy the policy. · Go to Billing |

### `/checkout/confirmation`

| Estado | Titular · ayuda · tarjeta |
|---|---|
| Esperando (hasta ~15 s) | Confirming your payment… · This takes a few seconds. Keep this page open. · Issuing your policy… |
| Emitida | You're covered · Your policy is issued. · Your coverage is active and your ARCA workspace is open: your policy, your score and your action plan, in one place. · Policy number · Insured firm · Coverage · Limit · Annual premium · Plan · Policy period · Go to your coverage |
| Pendiente tras el tope | We're processing your policy. · It can take a few minutes. As soon as it's issued, your policy appears in your account, under Coverage. · There is nothing else to do on your side. · Questions? Write to hello@arcacover.com · Go to your coverage |
| Cancelada | This policy is not active. · Write to us and we'll sort it out with you. · The policy for this quote was cancelled. · Questions? Write to hello@arcacover.com |

### `/app/signup` para comprar (3 pasos: You, Your firm, Verify email)

| Paso | Titular · ayuda |
|---|---|
| Antetítulo | Get covered |
| 1 | Your coverage in three short steps. · Tell us who you are and which firm the policy is for. Payment comes next, on Stripe's secure page. |
| 2 | The firm behind the policy. · The legal name and the address go on the policy and its invoices. Check what we filled in from your scan. |
| 3 (código) | One step from payment. · We'll send a 6-digit code to verify it's you. No password, now or later. (tras pedirlo: Check your inbox. · Type the 6-digit code we just sent. It creates your account and takes you to payment.; simulado: Confirm the email of your scan to create your account.) |

Pre-llenado (en los dos altas): razón social, dirección, ciudad, estado y teléfono del `prefill`; contacto, rol, EIN y ZIP en
blanco. Con `attorneyCountSource: "assessment"` el número de abogados es de solo lectura: "It's the number your quote was
priced on. To change it, run a new assessment."

### Otros textos que cambian con la compra

| Dónde | Texto |
|---|---|
| `/quote?expired=1` | Your session has ended. Enter your email and website to start a new scan. |
| `/app/coverage`, con póliza (`GET /orgs/:id/policies`) | Your policy is active (vencida: Your policy has ended; antes de empezar: Your policy is issued) · AI Professional Malpractice, issued to {insured.name}. · (resumen de la póliza) · About your policy |
| `/app/coverage`, sin póliza | No active policy · Coverage starts from an assessment: when its results end in a quote, you choose the limit and the plan and buy the policy from there. |
| `/app/coverage`, cabecera | Your policy, what it covers and how to reach us about it. |
| `/app/coverage`, límites | Limits only. Your premium comes from your assessment's quote. · Illustrative: your quote shows the limits you can buy. |
| `/app/coverage`, "Request a quote" | A quote starts from an assessment. · Run a scan and the assessment. When the results end in a quote, you choose the limit and the plan and buy the policy from there. · Start an assessment |
| Overview, tarjeta Coverage | Active / Issued / Ended / Not active · {número de póliza} / Buy it from an assessment's quote |
| `/app/documents`, tarjeta Policy (solo con pólizas) | Policy · The declaration of your policy: the insured firm, the limit, the premium and the period. · Policy declaration · {número} · Active/Issued/Ended · Download PDF · (fallo) We could not create the PDF. Please try again. |
| `/app/documents`, cabecera | Your policy, analysis reports, firm templates and evidence. |
| PDF de la declaración | Arca (wordmark) · POLICY DECLARATION · AI Professional Malpractice · POLICY NUMBER {número} · Named insured · Coverage · Limit of liability ({límite} per claim) · Annual premium · Payment plan · Policy period (From {fecha} to {fecha}). Sin cláusulas ni condiciones. |
| `/app/help` | How do I get a policy? · Run a scan and the assessment. When the results end in a quote, you choose the limit and how to pay, and pay on Stripe's secure page. The policy is issued as soon as the payment is confirmed, and it appears under Coverage. |
| `/quote`, reevaluación | This website can be scanned again from {date}. (la fecha de la API es un día, `YYYY-MM-DD`; se imprime ese mismo día en cualquier zona horaria) |

## 14 · Siniestros (DN-15, contracts 0.8.0)

*Todo depende de que `/me` diga `claimsEnabled`. Sin él no sale nada de esta sección, salvo lo que se quitó.*

### Texto de transparencia

Encima del formulario de `/app/claims/new`, entero y a la vista. Es el del spec del proceso, §3.2, palabra por palabra.

> What you report here is stored securely and used only to handle your claim. We keep claim records for the life of your policy plus
> applicable legal retention periods. If we receive a valid court order or subpoena, we may be legally required to disclose records —
> we'll notify you first where the law allows.

🟡 **Revisar** — pendiente de validar con abogado, igual que el plazo legal de retención.

### Otras páginas

| Dónde | Texto |
|---|---|
| `/app/coverage`, cabecera | View claims (todos los roles) · Report an incident (owner y admin, con una póliza emitida, también vencida) |
| `/app/coverage`, aviso a member y viewer (también sin siniestros) | Ask an owner or admin to request a quote or connect with a broker. |
| Overview, Quick actions | Report an incident (owner y admin, con una póliza emitida) |
| `/app/settings`, tarjeta (owner y admin) | Claim notices · Who is told, here and by email, when something happens with a claim. Owners always are. · Send them to admins too · A notice has the case number, what happened and any date to answer by. It never has the report or the decision. · Saved. |
| `/app/help` | How do I report an incident? · An owner or admin opens Claims and chooses Report an incident. The form asks when your firm learned of it, what happened, which AI systems were involved and who ARCA should contact. You can save a draft and submit it later. · Your organization needs an issued policy. If yours has ended, you can still send a report. After you submit it, the claim stays under Claims with its status and anything ARCA asks you for. |
| `/app/help`, "How do I delete my organization?" (se añade) | An organization with an open claim cannot be deleted. |

### Lo que ve la firma en un siniestro

| Dónde | Texto |
|---|---|
| Al salir con algo escrito sin guardar o sin enviar (informe o respuestas a Arca): enlace de la app, selector de organización o Sign out | Leave this page? What you wrote here has not been saved or sent, and it will be lost. (al recargar o cerrar pregunta el navegador, con su propio texto) |
| No se pudo volver a leer el siniestro tras un aviso o una subida (también en la consola, sin botón) | The latest version of this claim could not be loaded. {motivo} · Try again |
| Botón de subir, cuando los sitios que quedan se guardan para otros documentos | This request can have up to 10 files, and the places left are for the items that have no document yet. |

### Consola de Arca

| Dónde | Texto |
|---|---|
| Campana, siniestro sin gestor o recién asignado (`claim_queued`) | A claim is waiting to be worked |
| Un siniestro que la persona no puede abrir | This claim is not yours to open · Only its handler and the claims leads can open a claim. If nobody has it yet, take it from the queue. · Back to the claims queue |
| Un siniestro que no existe | El mismo título y botón · Only its handler and the claims leads can open a claim. The link may also be incomplete. |
| Bajo un cuadro con más texto del que cabe | Shorten this to {máximo} characters: it has {los que tiene}. (sale en cuanto se pasa, sin recortar nada; el botón de enviar espera) |

**Retirado, siempre:** el botón y el cajón de ejemplo "Report an incident" de `/app/coverage`, que no enviaba nada.

### Dónde vive cada texto

| Texto | Archivo |
|---|---|
| Transparencia, formulario y sus errores | `components/app/claims/ReportForm.tsx` |
| Lista y su estado vacío | `app/app/claims/page.tsx`, `components/app/claims/CannotReport.tsx` |
| Un siniestro, visto por la firma, y sus diálogos | `components/app/claims/` |
| Consola de Arca | `components/app/claims-console/` |
| Avisos de la campana, línea de tiempo, plazos y otras listas de palabras | `lib/app/claims.ts` |
| Permisos de cada rol | `lib/app/labels.ts` |
| El estado que lee la firma ("Under review", "Action needed"…) y las categorías del incidente | los manda la API o vienen de `@arca/contracts` |
| Correos | Arca-back |
