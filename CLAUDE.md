# CLAUDE.md — Proyecto ARCA

> Este archivo es la **memoria del proyecto**. Claude Code lo lee automáticamente al
> inicio de cada sesión. Mantenlo actualizado: cuando tomemos una decisión firme
> (stack, arquitectura, marca, convención), se anota aquí.

---

## 1. Qué es Arca

**One-liner (estilo YC):** "ARCA es el Coalition de AI professional liability."

Arca es una **MGA (Managing General Agent) 100% digital** que vende seguro de
**malpractice profesional** específico para errores derivados del uso de inteligencia
artificial en firmas de servicios profesionales. Empezamos con abogados en Estados Unidos.

**Referencia principal: Coalition** — MGA de cyber insurance valorada en $5B. Replicamos
su enfoque: scoring automático de riesgo, distribución vía brokers, plataforma post-bind
tipo "Coalition Control" para active insurance. Coalition no le pregunta a las empresas
si tienen buena seguridad — las escanea automáticamente. Nosotros hacemos lo mismo para
AI governance en firmas de abogados.

### Modelo de negocio

- Opera como **MGA de surplus lines**: suscripción, distribución, emisión y
  administración de pólizas **en nombre de una aseguradora/reaseguradora ("carrier") que
  asume el riesgo en su balance**.
- Gana **comisión (25-30% de la prima)**, no primas de riesgo.
- Distribuye principalmente a través de **brokers de E&O** que ya tienen relación con
  firmas de abogados.
- También permite **compra directa (self-service)** para firmas que califican
  automáticamente.

**Aspiración regulatoria:** ser **coverholder de Lloyd's**. Esto es un **objetivo en
curso, NO un hecho logrado**. Nunca se presenta como conseguido en ningún texto público.

### Producto core

**ARCA AI Professional Malpractice** — seguro de **AI Professional Liability**
(Responsabilidad Civil Profesional por uso de Inteligencia Artificial). Cubre a
profesionales cuando la IA que usan para trabajar produce un error que daña a su cliente.

Es el **único producto en scope actual**. El seguro tipo SLA paramétrico (cobertura por
caída/degradación de servicios de IA de terceros, con trigger automático) se movió al
**roadmap de largo plazo (Fase 2-3)**.

### Coberturas del AI Professional Malpractice (8)

**Third-Party (cuando el cliente del asegurado sufre daño):**
- **AI Work Product Errors** — defensa legal + indemnización por trabajo defectuoso al
  confiar en output de IA (citas falsas, cálculos erróneos, análisis incorrecto)
- **AI Regulatory Sanctions** — multas y defensa ante sanciones disciplinarias del
  colegio profesional por mal uso de IA
- **AI Bias & Discrimination** — claims por outputs sesgados de IA en servicios
  profesionales
- **AI Privacy & Confidentiality Breach** — exposición de datos confidenciales de
  clientes a través de herramientas de IA

**First-Party (costos directos del asegurado):**
- **Error Remediation** — costos de identificar, corregir y re-emitir trabajo
  profesional afectado por errores de IA
- **AI Forensic Investigation** — auditoría forense para determinar alcance del impacto
- **Crisis Management** — PR, comunicación a clientes afectados, gestión de reputación
- **Regulatory Compliance Costs** — auditorías y evaluaciones obligatorias de compliance
  con regulaciones de IA

### Mercado y clientes objetivo

Producto **B2B**. Mercado: **Estados Unidos** (regulación estado por estado; el riesgo
de IA es novedoso, por eso surplus lines / mercado no admitido).

**ICP Primario:** firmas de abogados SMB en EE.UU. (2-50 abogados).
- **Estados prioritarios:** Florida, Texas, California, New York.
- **Áreas de práctica de mayor riesgo:** Criminal defense, Immigration, Personal Injury
  litigation.
- Prima estimada: USD 1,500–15,000/año.

**ICP Secundario:** firmas contables y consultoras SMB (5-100 empleados) — CPAs,
asesores tributarios, consultores de gestión que usan IA para cálculos, análisis,
reportes, reconciliaciones.

**Expansión geográfica (Fase 2):** US Hispanic market (Spanish-speaking firms), México,
Brasil.

### Tres capas del producto

1. **Sitio web institucional** — la cara al mercado: marketing y captación de leads.
2. **Plataforma web** — cotizador, motor de suscripción/reglas, emisión y gestión de
   pólizas, portal de cliente, backoffice, reporting hacia el carrier.
3. **App móvil** — cliente final: ver pólizas, reportar siniestros, notificaciones.

La plataforma web y la app móvil tendrán **las mismas funcionalidades**; son canales
distintos hacia la misma lógica.

---

## 2. Equipo

- **Juan José (CEO):** Construye el frontend con Claude Code (landing, UI del portal,
  cuestionario, reportes, dashboards). También gestión de CEO (contactos, brokers,
  Lloyd's Lab).
- **Jesús (Founder Engineer):** Construye el backend (scrapers, pipeline de Capa 1,
  lógica de scoring, API, base de datos, auth, pagos).
- **Insurance Advisor (por contratar):** Fractional, $2-5K/mes + equity. Valida scoring
  y pricing. Credibilidad frente a Lloyd's.

---

## 3. Estado del proyecto y decisiones confirmadas

- **Carrier:** aún **no** hay carrier con acuerdo. Aun así, por decisión del CEO (diciembre
  2026), el flujo de compra está encendido en los tres entornos (`BINDING_ENABLED=true`,
  producción incluida) y la demo de Lloyd's Lab corre en arcacover.com. Ver "Alineación con
  el CLAUDE.md del back" al final.
- **Producto core definido:** AI Professional Malpractice. Score Engine diseñado (3
  capas). Pendiente de implementación técnica.
- **Principio de arquitectura:** **API-first**. Toda la lógica de negocio vive en un
  backend/API central; web y móvil son capas delgadas que la consumen. Nunca duplicar
  la lógica de negocio en el frontend.

### Stack tecnológico confirmado

- **Lenguaje único:** **TypeScript** (web, backend y móvil), modo estricto.
  **Confirmado:** el backend es TypeScript, así que contratos y validaciones se comparten
  de verdad — el frontend importa `@arca/contracts` del repo del backend en vez de
  reescribir los tipos.
- **Web:** **Next.js** (App Router). Renderizado en servidor para buen **SEO**.
- **Estilos:** **Tailwind CSS** (v4; tokens declarados en `globals.css`).
- **Tipografías (gratuitas, vía `next/font`):** **Space Grotesk** (títulos) y **Mulish**
  (textos). No usar fuentes de pago ni cargar Google Fonts con `<link>`.
- **Iconos:** `lucide-react` (única librería de UI permitida en la landing).
- **Componentes de UI para la plataforma (portal/dashboard):** `shadcn/ui` aprobado
  como candidato. No aplica a la landing existente (ya construida con componentes
  propios).
- **Datos / auth / almacenamiento:** **Supabase** (Postgres + Auth). El front solo usa Auth, con
  `@supabase/ssr`; los datos los lee siempre la API. Conectado detrás de `NEXT_PUBLIC_WEBAPP_ENABLED`
  (DN-13, ver la última sección).
- **Auth:** sin contraseña nunca. Supabase Auth manda un **código de 6 dígitos** por email (con un
  enlace de respaldo que pide un clic); ver la sección de cuentas reales al final.
- **Pagos:** Stripe en modo test, conectado detrás de `NEXT_PUBLIC_WEBAPP_ENABLED`: Checkout incrustado en el pre-checkout y en
  `/app/billing` (DN-13 §19, ver la última sección).
- **App móvil (fase posterior):** **Expo / React Native**, reutilizando lógica y
  validaciones en TypeScript.
- **Hosting frontend:** **Vercel**.
- **Repositorio:** organización `ArcaCover` en GitHub. Frontend: `Arca-front`
  (`https://github.com/ArcaCover/Arca-front`). Backend: `Arca-back`, en la misma
  organización. El frontend instala `@arca/contracts` como tarball desde un GitHub
  Release de `Arca-back` (tag `contracts-v<versión>`), así que basta con clonar este
  repo y Vercel no necesita token. Para una versión nueva del contrato: subir `version`
  en `packages/contracts/package.json` del back, crear el tag (el workflow
  `contracts-release.yml` publica el `.tgz`) y apuntar aquí la dependencia a la URL nueva.
  **Las sesiones de Claude Code no pueden crear tags** (ni por `git push` ni por la API): el
  tag lo publica una persona desde su máquina. Cuando haga falta, dejar los comandos listos
  con el SHA y avisar. El front valida con zod `.strict()`, así que **el front se despliega
  siempre antes que el back** y todo campo nuevo del contrato entra opcional.
- **Dominio:** **arcacover.com** (confirmado). Vive como valor por defecto en
  `app/layout.tsx` para que producción no dependa de configurar nada;
  `NEXT_PUBLIC_SITE_URL` existe solo para apuntar previews o staging a sí mismos.
- **Hosting backend:** **AWS** (decidido septiembre 2026): un EC2 en `https://api.arcacover.com`,
  desplegado desde `main` de `Arca-back` por GitHub Actions. El DNS de `api` vive en Vercel.
  `lib/api/client.ts` usa esa URL por defecto en producción, igual que `app/layout.tsx` con
  el dominio, así que producción no depende de configurar `NEXT_PUBLIC_API_URL`.
- **Costo de infra MVP:** ~$0-55/mes.
- **Convención:** validaciones y tipos se escriben **una sola vez** y se comparten; no
  reescribir la misma regla en dos lugares. Las listas de contenido compartido
  (p. ej. industrias) viven en **un único archivo** (`lib/industries.ts`) para que no se
  desincronicen entre componentes.

### Convenciones técnicas (aprendizajes de sesiones anteriores)

- **Tailwind v4:** `scale-*` escribe la propiedad CSS `scale`, que se multiplica con
  `transform`. Si una animación escribe `transform` por JS, el valor inicial va por
  `style`, nunca con `scale-x-0`. Esto dejó una barra de progreso invisible.
- **Animaciones por frame:** se escriben directo al nodo DOM por `ref`, nunca a estado
  de React (evita re-render a 60fps).
- **`lib/useInView`** es el hook de la casa para entrada al hacer scroll y para pausar
  bucles fuera de pantalla (`once: false`). No escribir observers a mano.
- **Datos compartidos:** `lib/coverages.ts` define los grupos y deriva la lista plana
  con `flatMap`, para que cinta y secciones no se desincronicen.
- **Paneles de tamaño fijo:** se maquetan a medida fija y se escalan a su columna con
  `ResizeObserver`, así el diseño aprobado se respeta a cualquier ancho.
- **Colores fuera de paleta:** si el diseño trae un color que no está en la paleta
  (p. ej. un verde), sustituirlo por el token más cercano (cielo, oro, etc.) y avisar.
  No ampliar la paleta sin decisión del fundador.
- **No se pueden componer colores leyendo `getComputedStyle`.** Tailwind v4 devuelve
  los colores con alfa como `oklab(L a b / α)`, con negativos y notación científica, así
  que sacar los canales con un regex de números da basura silenciosa. Pasó dos veces:
  midiendo el footer sobre marino y midiendo el contraste del bloque marino de
  `/platforms`, y en los dos casos el resultado parecía un fallo real de diseño que no
  existía. Componer con `<canvas>` tampoco vale: `fillStyle` se come el alfa. Formas
  fiables: **muestrear píxeles reales** de una captura (así se comprobó el footer), o
  hacer la **aritmética a partir de los tokens** de la paleta y contrastarla con los
  casos opacos, que el navegador sí reporta en `rgb()`.
- **El compilador puede descartar CSS válido en silencio.** Una capa de degradado
  con `var()` y una parada en `0` sin unidad desapareció de `background` sin dar
  error, y el efecto simplemente no ocurría. Se resolvió con `mask-image`. Moraleja:
  cuando un estilo "no hace nada", **comprobar en el navegador que la regla llegó**
  (contar las capas con `getComputedStyle`) antes de reescribir el diseño.
- **Movimiento que no se ve:** una capa animada más grande que su contenedor lo
  llena de forma uniforme, y desplazar un relleno uniforme no cambia la imagen. Para
  que un fondo se perciba en movimiento, lo que debe cruzar el encuadre es el
  **borde** de la forma, no su centro. Pasó dos veces en la tarjeta de testimonios.
- **Bucles sin costura:** una animación que va y vuelve (`alternate`) se detiene en
  cada giro y se lee como imagen fija; un recorrido finito tiene que reiniciarse. Una
  **rotación de 360°** empieza donde termina, así que nunca salta. Con varias capas
  de periodos sin factores comunes, el patrón tarda horas en repetirse.
- **Generación de imágenes:** `sharp` está disponible como dependencia de Next y sirve
  para rasterizar SVG a PNG (así se generó `public/og.png`). No hace falta instalar
  nada ni usar herramientas externas.

### Idioma — dos niveles (regla estricta)

1. **Texto visible del sitio:** en **INGLÉS** (mercado EE. UU.).
2. **Todo el código en INGLÉS**: variables, funciones, componentes, archivos, tablas,
   endpoints, comentarios y mensajes de commit. Sin excepción. El fundador escribe los
   prompts en español, pero **nada se traduce al español en el código**.

---

## 4. Decisiones AÚN NO tomadas (no las inventes)

Hasta que el fundador las confirme explícitamente, **no asumas**:

- Modelo de datos detallado (entidades, tablas, relaciones). El modelo de
  organizaciones (§6.4) está diseñado a nivel de negocio, no de schema.
- Proveedores externos adicionales (email transaccional, firma electrónica).
- Librerías concretas de formularios, validación, charts o generación de PDF para la
  plataforma.
- Implementación técnica de las **Capas 2 y 3** del Score Engine. La Capa 1 ya está
  construida y conectada; las otras dos siguen diseñadas solo a nivel de negocio.
- Diseño visual de los dashboards. El flujo de cotización sí está construido (§9.2).

**Resueltas desde que se escribió esta lista:**
- ~~Librería de PDF en el front~~ — `@react-pdf/renderer`, solo para la declaración de póliza (Prompt 24). Los informes de
  Capa 1 y 2 siguen generándose en la API.
- ~~Lenguaje del backend~~ — **TypeScript**, como recomendaba el CTO. El repo es
  `ArcaCover/Arca-back`, monorepo npm con `apps/api` (Hono) y `packages/`
  (`contracts`, `scoring`). La premisa de lenguaje único se mantiene.

---

## 5. Identidad de marca

### Concepto (el corazón de Arca)

El nombre "Arca" trae **tres ideas** que deben respirarse en diseño y tono:

1. **REFUGIO / PROTECCIÓN** — un arca resguarda lo valioso y te lleva a salvo a través
   de la tormenta (los riesgos de la IA).
2. **UN OJO ATENTO** — Arca vigila lo que tú no alcanzas a ver. El orbe del hero es
   visualmente ese "ojo". Protección, nunca vigilancia intrusiva.
3. **INCLUSIÓN** — inspirado en el arca de Noé, **no en clave religiosa** sino en que
   "caben todos": nadie queda fuera por ser nuevo, distinto o no encajar en los moldes
   del seguro tradicional (la actitud de Nubank aplicada al sistema asegurador).
   **Matiz obligatorio:** una aseguradora SÍ evalúa riesgos, así que **nunca prometer
   cobertura garantizada para todos**. La inclusión es de espíritu y acceso, no promesa
   de aceptación.

**Dirección de diseño:** claro, calmado y confiable (comunicación simple estilo
Lemonade: lenguaje llano, mucho aire, sin letra chica), con acabado moderno y algo
"tech". Tono B2B: cercano pero serio. Layouts **editoriales** (no todo centrado y del
mismo tamaño), esquinas muy redondeadas, botones tipo píldora, CTA dorado con flecha
dentro de un **círculo blanco**. Nunca copiar a Lemonade ni a ninguna marca real.

**Fondo de la página (decisión revisada):** ya **no** se alternan secciones
blanco/bruma. El hero y todo el cuerpo comparten **un único lienzo iluminado**: base
casi blanca (`--color-canvas`) con varios halos muy amplios de cielo y bruma
repartidos a lo largo de toda su altura. La idea es la del hero — no es un color, es
blanco con una fuente de luz encima — y el ritmo lo dan ahora los **bloques marino**
y las tarjetas que flotan sobre el lienzo. Se probó un gris plano antes y se
descartó: un gris de base ensucia cualquier luz que se le ponga encima.

### Paleta de color y roles (usar exactamente estos hex, siempre vía tokens)

- **Marino `#1C2C5B`** — ancla: títulos, textos, secciones oscuras, navbar.
- **Cielo `#6CABDD`** — calma: fondos suaves, etiquetas, detalles, el orbe.
- **Oro `#FFC659`** — acento cálido, SOLO para CTAs y algún dato destacado. El texto
  sobre oro va en **marino**, nunca en blanco.
- **Oro oscuro `#D4A12A`** — texto dorado sobre claro, estados hover, eyebrows sobre
  fondo claro.
- **Blanco `#FFFFFF`** — lienzo principal.
- **Bruma `#E4F4F7`** — tarjetas y etiquetas (ya no fondos de sección).
- **Rojo `#EC3325`** — RESERVADO solo para alertas y errores.
- **Verde `#1E9E74`** — color funcional de éxito: SOLO para señales positivas (el icono, nunca texto
  pequeño: da 3.4:1 sobre blanco). Nunca decorativo. Añadido en el Prompt 27 (diciembre 2026).

**Token derivado (no es un color nuevo de marca):**
- **`--color-canvas`** = `color-mix(in srgb, var(--color-marino) 2%, white)` ≈ `#FAFAFB`.
  Lienzo del hero y de todo el cuerpo. Se deja **muy cerca del blanco a propósito**:
  los halos encima son los que dan profundidad, y un gris más denso debajo solo los
  enturbia.

**Convención de tokens:** colores y fuentes se definen **una sola vez** como tokens y se
usan por nombre. **Nunca escribir un hex suelto en un componente.** Los tonos
intermedios que no existan en la paleta se **derivan de los tokens con `color-mix`**
(como se hizo con los degradados del orbe).

**Excepción retirada:** existía una excepción para las constantes GLSL del shader WebGL
del océano. Ese shader **ya no está en el código** (lo sustituyó el vídeo), así que la
excepción desapareció con él. Comprobado: los **únicos hex de `app/` y `components/`
son los siete tokens** de `globals.css`.

**Única excepción viva:** `public/brand/og-source.svg` sí lleva los hex escritos. Es un
asset que se rasteriza fuera del navegador (con `sharp`), donde no existen las
variables CSS, así que los valores van resueltos a mano. Si cambia la paleta, hay que
actualizarlo también.

### Assets de marca

- **Logo:** el wordmark oficial vive en `components/brand/ArcaWordmark.tsx` (SVG con
  `currentColor`). **Ya no se usa texto plano como logo.** El wordmark dice "Arca" con A
  mayúscula. Desde el Prompt 28 (diciembre 2026) es el del paquete del CGO
  (`arca-wordmark-marino.svg`, viewBox `0 -8 1294 412`): la A son cuatro rellenos y "rca" son
  **trazos** (grosor 80 el asta, 76 las curvas). Lo que había antes era un contorno de letra
  que no era la marca. Se exporta en dos listas, `WORDMARK_FILLS` y `WORDMARK_STROKES`, para
  que el PDF de la póliza dibuje lo mismo (comprobado descargándolo en Chromium). **Se
  dimensiona por ancho:** es más grueso y más ancho que el anterior, así que ocupa el mismo
  ancho que ocupaba aquel (≈0.91 de su altura) para tener el mismo tamaño óptico.
  Los respaldos de `public/brand/` (`arca-wordmark.svg` en `currentColor`,
  `arca-wordmark-marino.png` a 1294×412) y la imagen para compartir llevan ya el mismo logo.
  **El favicon no cambió:** `public/icon.svg` ya llevaba la A oficial (sus cuatro trazados son
  idénticos a los del archivo del CGO), y `favicon.ico` (sus 6 tamaños), `icon-16`, `icon-32` y
  `apple-touch-icon` coinciden píxel a píxel con `icon.svg` rasterizado con `sharp`.
- **Regla de exportación de SVG:** las letras deben venir como compound paths —
  contorno y contraforma en un mismo trazado. Si la contraforma va como `<path>` aparte,
  `fill-rule="evenodd"` no cala y las letras salen macizas. Pasó con las dos versiones
  que llegaron; hubo que fusionarlas a mano.
- **Favicon:** juego completo en `public/` (`favicon.ico` con 6 tamaños, `icon.svg`,
  `icon-16/32.png`, `apple-touch-icon.png`), declarado en `metadata.icons` de
  `app/layout.tsx`. Se eligió esa vía en lugar de los archivos de convención de Next
  para no duplicar tags.
- **Encuadre:** los assets de marca deben venir centrados y llenando su lienzo. El
  favicon llegaba con 33% de vacío abajo y solo 57% de alto ocupado; se recentró al 90%.
- **Imagen para compartir (Open Graph):** `public/og.png`, 1200×630, ~155 KB. Está
  **dibujada con código** (orbe del hero con su degradado y anillos sobre fondo
  marino + wordmark real + titular de Products). El SVG fuente vive en
  `public/brand/og-source.svg`: si cambia el copy, se reedita ese archivo y se
  re-rasteriza con `sharp`, no se retoca el PNG.
  **Ojo con las fuentes:** el SVG pide "Segoe UI, Arial…", que no existen en el entorno de
  Claude Code (cae en Liberation Sans): rasterizado aquí, el titular cambia de letra y llega a
  tocar el anillo del orbe. Al cambiar el wordmark (Prompt 28) se rasterizó el SVG entero pero
  solo se copió al PNG la zona del logo; el texto es el del PNG aprobado. Si hay que cambiar el
  texto, comprobar antes con qué fuente sale.

---

## 6. Estrategia de negocio y mercado

### 6.1 Posicionamiento y diferenciación

**Elevator pitch:** "ARCA es el seguro de malpractice para la era de la inteligencia
artificial."

**Analogía de posición:** Armilla asegura al que FABRICA el cuchillo de IA. Testudo
asegura al que lo VENDE. ARCA asegura al CHEF que lo usa para cocinar y sin saberlo
sirve un plato contaminado.

**Competidores directos — NO nombrar en textos comerciales (ver §7):**

| Competidor | A quién asegura | Espacio que no cubren |
|---|---|---|
| **Coalition** | Cyber insurance con scoring automático | No cubre malpractice por IA |
| **Armilla AI** (Lloyd's coverholder, Toronto) | Empresas que CONSTRUYEN IA | No cubre profesionales que USAN IA |
| **Testudo** (Lloyd's Lab alumni) | Mid-market que DESPLIEGA GenAI | No enfocado en professional services SMB |
| **HSB / Munich Re** | Paramétrico para AI downtime | Cubre interrupción, no errores profesionales |
| **Carriers tradicionales de E&O** | Professional liability estándar | No tienen scoring de AI governance |

**Posición de ARCA:** profesionales que USAN IA para servir a clientes + scoring engine
de AI governance. Nadie está ahí.

### 6.2 Ruta regulatoria

- **Hoy:** agente de seguros. No hay binding authority, no suscribimos, no emitimos.
- **Prioridad #1:** entrar a **Lloyd's Lab** (accelerator de Lloyd's of London).
  **Target: Cohort 18, apertura estimada diciembre 2026.**
- **Ruta:** Agente → Lloyd's Lab → Coverholder con syndicate sponsor → MGA con binding
  authority → eventualmente Carrier.
- **Lo que mostramos a Lloyd's Lab:** Score Engine funcionando como herramienta de
  suscripción + tesis de mercado (gap de professional liability por IA) + 50+ scorecards
  completos + feedback de brokers.
- **Competidores que pasaron por Lloyd's Lab:** Armilla AI (Chaucer como sponsor),
  Testudo (Cohort 14, Apollo como sponsor). Cubren segmentos distintos al nuestro.

### 6.3 AI Governance Score Engine (activo central del negocio)

El Score Engine es el corazón de ARCA. Evalúa qué tan expuesta está una firma
profesional al riesgo de malpractice por IA. Es lo que nos diferencia y genera el moat
competitivo.

#### Arquitectura de tres capas

**CAPA 1 — AUTOPILOT (Señales automáticas, 0 fricción)**
- El broker o cliente ingresa solo email + dominio.
- ARCA escanea automáticamente en <60 segundos:
  - Website de la firma (AI policy, menciones de IA, tamaño, practice areas, blog)
  - Tech stack (BuiltWith/Wappalyzer: plataforma legal, email provider, DMARC)
  - Datos regulatorios (bar standing, sanciones disciplinarias, regulaciones de IA por
    estado)
  - Señales del mercado laboral (job postings con IA)
- Genera un **Pre-Score (0-100)** con nivel de confianza (ALTA/MEDIA/BAJA).
- Output: Pre-Score + señales detectadas + Quick Scan Report.

**CAPA 2 — DEEP SCAN (Cuestionario inteligente, ~5 min)**
> Diseño original. Lo que corre hoy es el banco 4.0: gate G1/G2, perfiles P0–P4, tope de 10
> preguntas y tres categorías (ver "Alineación con el CLAUDE.md del back" al final).
- **8-12 preguntas adaptativas** (de un banco de 20) basadas en lo que Capa 1 ya
  detectó. Si detectamos AI policy en el web, NO preguntamos "¿tienen policy?" —
  preguntamos "¿con qué frecuencia la actualizan?"
- 6 dominios con pesos:

| Dominio | Peso | Qué evalúa |
|---|---|---|
| D1. AI Governance & Policy | 25% | Política escrita, ownership, herramientas aprobadas |
| D2. AI Tool Environment | 20% | Enterprise vs consumer, casos de uso, dependencia |
| D3. Human Oversight & Review | 20% | Proceso de revisión, seniority, checklist, disclosure |
| D4. Data Protection & Confidentiality | 15% | Datos de clientes en IA, controles, consentimiento |
| D5. Training & Competency | 10% | Programa de training, awareness de limitaciones |
| D6. Incident Preparedness | 10% | Plan de respuesta, monitoreo, historial de incidentes |

- Output: Composite Score + scores por dominio + tier + pricing + Risk Report.

**CAPA 3 — LIVING SCORE (Monitoreo continuo post-bind)**
- Dashboard tipo Coalition Control donde el asegurado vive todo el año.
- Re-scans mensuales de Capa 1.
- Alertas proactivas (nuevos casos de malpractice por IA, cambios regulatorios).
- Score dinámico que cambia con el riesgo real.
- **Para diciembre 2026: solo mockup funcional.** La Capa 3 real es post-Lloyd's Lab.

#### Score visible vs. multiplicadores internos

**UN solo score visible para el cliente:** AI Governance Score (0-100). Es lo que puede
mejorar. Es su "hero metric."

**Multiplicadores internos (no visibles, afectan pricing):**

Practice Area Risk Multiplier:
- Criminal defense: 2.0x
- Immigration: 1.8x
- Personal Injury litigation: 1.6x
- Family law: 1.3x
- Commercial litigation: 1.2x
- Employment law: 1.15x
- Corporate/M&A: 1.0x (baseline)
- Real estate: 0.85x
- Tax/regulatory: 0.75x

Jurisdiction Factor: 0.85 (poco litigioso) a 1.25 (FL, CA, TX, NY).
Size Factor: 0.90 (solo practitioner) a 1.30 (31-50 abogados).

#### Tiers

| Score | Nombre | Decisión |
|---|---|---|
| 80-100 | **FORTRESS** | AUTO_BIND — mejores tarifas, quote instantáneo |
| 65-79 | **FORTIFIED** | AUTO_BIND_CONDITIONAL — tarifas estándar, quote instantáneo |
| 45-64 | **GUARDED** | REFERRAL — tarifas cargadas, quote en 48h |
| 25-44 | **EXPOSED** | REFERRAL_SENIOR — tarifas altas + condiciones, quote en 5 días |
| 0-24 | **CRITICAL** | DECLINE — plan de mejora + re-assessment en 90 días |
| sin score | **UNKNOWN** | UNKNOWN — evidencia insuficiente, sin decisión comercial |

**Estas bandas las fija el backend** (`packages/scoring/src/math.ts`), y son la verdad.
Esta tabla decía antes 85/70/50/30 y el frontend la replicaba en `lib/score-tiers.ts`;
las dos versiones convivieron hasta septiembre de 2026, así que una firma con 82 puntos
salía FORTRESS en el backend y FORTIFIED en la pantalla. Se resolvió a favor del backend
(§3, API-first) y **el frontend ya no calcula el tier para Capa 1**: lo lee de
`preScore.tier`. `tierForScore()` sobrevive solo para el mock de Capa 2.

**El tier es solo display.** Nunca razonar desde el tier: la decisión la toma el back con
el score, la confianza y la exposición, y llega como `outcome` (`quote`, `schedule`,
`declined`).

El tier dejó de numerarse del 1 al 5: el contrato usa el nombre, y `UNKNOWN` no tiene
número. Es un estado real, no un error: la Capa 1 lo devuelve cuando no pudo reunir
evidencia suficiente para puntuar.

#### Benchmark

El cliente ve: "Tu firma está en el percentil X comparado con firmas de [su área de
práctica] en [su estado]." Se vuelve más preciso con cada firma que escaneamos.

#### Pre-bind contingencies (estilo Coalition)

Si score es bajo, NO declinamos sin más. Damos un **"path to insurability"**: qué
mejorar, cuántos puntos ganaría, y cuándo puede re-evaluar. Convierte un "no" en un
"todavía no."

#### Action plan gamificado

Cada mejora muestra puntos (+10 pts) e impacto en prima (-12%). Estilo Coalition
Control.

#### Fórmula de pricing

```
Prima Anual = Base Rate ($420) × Número de abogados × Governance Factor × Practice Multiplier × Jurisdiction Factor × Size Factor
```

3 opciones de límite siempre:
- **Essential:** $50K per claim / $100K aggregate (factor 0.60)
- **Professional:** $250K per claim / $500K aggregate (factor 1.00)
- **Complete:** $1M per claim / $2M aggregate (factor 1.85)

**No implementar pricing hasta que el fundador lo indique.**

Documento de diseño detallado: ARCA_SCORE_ENGINE_BLUEPRINT_v2.md.

### 6.4 Tres flujos de adquisición

**Flujo A — Directo (self-service)**
1. Abogado llega a arcacover.com.
2. Pone email + dominio (estilo Lemonade: sin contraseña, sin registro).
3. Ve Pre-Score en 30-60 segundos.
4. Completa cuestionario (~5 min).
5. Ve score completo + pricing.
6. Si AUTO_BIND → puede comprar directo con Stripe.
7. ARCA se queda 100% de la comisión.

**Flujo B — Directo → Broker**
1-5: Igual que Flujo A.
6. Si REFERRAL → no puede comprar directo.
7. Lo conectamos con un broker certificado de ARCA.
8. Broker recibe lead calificado con score + reporte.
9. Broker recibe comisión reducida (ARCA generó el lead).

**Flujo C — Broker invita (canal principal)**
1. Broker entra a su dashboard.
2. Click "+ Nuevo Lead" → nombre + dominio + email del cliente.
3. Sistema corre Capa 1 automáticamente.
4. Broker puede: compartir por link (con tracking), enviar por email, descargar PDF
   con su branding.
5. Abogado abre el link → ve Pre-Score → completa assessment.
6. Todo queda vinculado al broker que lo invitó.
7. Broker cierra la venta → comisión completa.

#### Registro estilo Lemonade

- Primer touchpoint: solo email + dominio. Nada más. Sin contraseña.
- El email se guarda INMEDIATAMENTE como lead (aunque cierre la página).
- La "cuenta" formal solo se crea al comprar o al ser invitado a una organización.
- Usamos magic links (Supabase Auth) — sin contraseña nunca.

### 6.5 Modelo de organizaciones

La firma es una **organización**. Múltiples personas pueden tener acceso con diferentes
roles.

Ejemplo: "Miami Legal Services" (organización)
- John Smith (Managing Partner) → compró la póliza → role: "owner"
- Sarah Chen (Director of Operations) → monitorea score → role: "admin"
- Mike Johnson (IT Manager) → implementa mejoras → role: "member"

**Roles y permisos:**
- **owner:** Control total (billing, cancelar póliza, invitar/remover miembros)
- **admin:** Ver todo, invitar miembros, re-hacer assessments (no billing)
- **member:** Solo ve y marca acciones: ve el score, las alertas y el action plan, y cambia el
  estado de las acciones. No guarda análisis nuevos, no asigna acciones, no reporta incidentes ni
  sube evidencia (DN-11 D2, noviembre 2026)
- **viewer:** Solo lectura

La tabla de permisos que aplican el back y el front vive en `@arca/contracts`
(`packages/contracts/src/webapp.ts`) y la explica DN-11 §4.1 en Arca-back. En la webapp, lo que un
rol no puede hacer se oculta; quien niega es el back. Las reglas de vista viven en
`lib/app/access.ts`.

La organización se crea automáticamente al comprar (Flujo A) o cuando el broker emite
la póliza (Flujo C).

**Nota:** este modelo está diseñado a nivel de negocio. El schema de base de datos es
una decisión pendiente (ver §4).

### 6.6 Onboarding de brokers

Los brokers **NO se auto-registran**. Es un proceso manual:
1. Broker ve página "Partners/Producers" en arcacover.com → llena formulario de solicitud.
2. CEO hace discovery call y evalúa.
3. Si aprobado, CEO crea la cuenta desde el panel admin.
4. Broker recibe magic link de invitación → accede a su dashboard.
5. CEO hace demo del producto.

### 6.7 Catalizador de mercado

En enero 2026 Verisk/ISO publicó una exclusión de IA generativa (Form CG 40 47).
Dato reportado: afecta al 82% de las pólizas de P&C globales. **⚠ VERIFICAR fuente y
cifra exacta antes de usar en cualquier texto público.** Las pólizas de professional
liability tradicionales están en zona gris sobre si cubren errores causados por IA.
ARCA llena ese hueco.

### 6.8 Documentos de referencia

- **ARCA_SCORE_ENGINE_BLUEPRINT_v2.md** — Diseño completo del scoring engine con
  fórmulas, pesos, y preguntas.
- **ARCA_DEVELOPER_HANDOFF.html/.md** — Especificación técnica para Jesús con
  endpoints, modelo de datos, y JSON de request/response.
- **ARCA_CEO_PLAYBOOK.html** — Plan de ejecución semana a semana del CEO.
- **ARCA_OnePager.pdf** — one-pager con producto, mercado, competencia, roadmap.
- **ARCA_Guia_JuanJose.pdf** — versión simplificada con analogías.
- **ARCA_Scorecard_Design.pdf** — preguntas completas, puntajes, fórmula de pricing
  original, rate multipliers, controles anti-fraude, flujo paso a paso.

---

## 7. Reglas de honestidad y contenido (obligatorias — es una aseguradora)

- **Nunca** inventar testimonios, ratings, número de clientes, sellos ni certificaciones
  en contenido que vaya a producción. En modo diseño se pueden usar placeholders
  **claramente ficticios**, siempre marcados con `// TODO: replace before launch`.
- **Nunca** presentar el estatus de **coverholder de Lloyd's** como logrado.
- **Nunca** afirmar cifras sin fuente verificable. Las estadísticas actuales del sitio
  son **provisionales y pendientes de verificar** con el CCO.
- **Nunca** usar imágenes, videos, fuentes de pago ni assets tomados de otras empresas o
  sitios, aunque estén accesibles públicamente. Todo original o de licencia libre para
  uso comercial. Los visuales (orbe, océano, arcos) se construyen **con código**.
- **Cambió (decisión del CEO, diciembre 2026):** el flujo se presenta como un producto
  terminado, sin lenguaje de provisionalidad en ninguna pantalla que vea un cliente. Ya no se
  escribe "indicative estimate", "provisional assessment" ni "not an offer of insurance"; un
  test falla si vuelven a aparecer. Sigue en pie lo de arriba: nada falso ni inventado, sin
  estadísticas sin fuente, sin testimonios ficticios, sin datos de firmas que no vengan del
  scan.
- **No** nombrar competidores en textos comerciales (publicidad comparativa).
- No mezclar con **Otonomi** (otra empresa del fundador, sin relación con Arca).

**Excepción consciente (pre-lanzamiento):** el panel del océano en la sección Products
muestra precios ilustrativos ($3,150 / $4,420 / $6,900) y un flujo de "Bind in minutes"
como demostración del producto futuro. Son placeholders de diseño, no promesas reales.
Hay un `// TODO: replace placeholder premiums with real rates before launch` en el
código. **Antes de ir live, se debe o etiquetar con un disclaimer visible ("Illustrative
example — actual rates vary") o retirar las cifras.** Esta decisión queda pendiente.

---

## 8. Reglas de datos sensibles y seguridad

- **Nunca** escribir secretos (claves, tokens, contraseñas) en el código. Usar
  **variables de entorno**; `.env.local` ignorado por git y `.env.example` sin valores.
- **Nunca** exponer datos de asegurados en logs, mensajes de error o URLs.
- Diseñar pensando en **trazabilidad y auditoría**: quién hizo qué, cuándo y por qué.
- Si una tarea implica manejar datos personales de forma nueva, **avisarlo**: puede
  tener implicaciones regulatorias a validar con un especialista.

*(No somos asesores legales; son buenas prácticas, no asesoría legal.)*

---

## 9. Estado de la landing institucional

**Estructura de fondo:** `app/page.tsx` envuelve las cinco secciones del cuerpo
(cinta de herramientas → Testimonials) en un `div.page-canvas`. Ese contenedor lleva el
lienzo y los halos; las secciones son **transparentes**, para que la luz sea continua y
no haya costura entre ellas. El hero comparte el mismo token de base y los halos entran
con una máscara en los primeros 420px, si no el corte del primer halo dibujaba una
línea justo donde termina el hero.

**Orden narrativo (decisión del CCO, agosto 2026):** problema → riesgos concretos →
solución → prueba social → CTA. El visitante ve primero las herramientas que ya usa,
después se entera de que su póliza no las cubre, después los escenarios que eso deja
abiertos, y solo entonces qué vendemos.

**Secciones actuales, en orden:**

1. **Navbar** — transformable con scroll: arriba transparente con el **wordmark SVG**
   grande y centrado flotando sobre el hero y solo "My account" a la derecha. **El
   wordmark es el enlace al home** (`/`) desde cualquier página; era un ancla `#top`, que
   solo hacía algo en la landing y dejaba el resto del sitio sin salida. En la landing
   sigue subiendo al inicio, pero por `onClick`: navegar a la ruta en la que ya estás no
   mueve el viewport.
   Al bajar: al bajar
   se fija con fondo blanco, el wordmark se reduce y aparece el botón dorado "Get a
   quote" empujando "My account" a su izquierda. Enlaces pegados a los **bordes reales**
   de la ventana (no al ancho del hero). Menús: "Coverages" (una sola opción: AI
   Professional Malpractice), "Industries" (**solo "Legal"**, desde `lib/industries.ts`)
   y "Partners" (Producers, Platforms). Accesibles por teclado; en móvil, hamburguesa
   con logo centrado.
2. **Hero** — dos columnas. Izquierda: badge **rotativo** de **3 frases, todas legales**
   ("Built for independent lawyers" → "Built for law firms" → "Built for legal
   partnerships", en ese orden fijo, ~3s cada una, en bucle), título, subtítulo y CTA
   dorado. Derecha: **orbe interactivo** que se inclina hacia el cursor (halo y anillos
   lo siguen más lento; flotación automática en táctil; estático con reduced-motion).
3. **Cinta 1 — herramientas** (`components/landing/ToolsBelt.tsx`) — micro-título
   "Protecting firms that use" y seis nombres (Harvey · CoCounsel · Lexis+ AI ·
   Microsoft Copilot · ChatGPT · Google Gemini) en `opacity-60`, como lista de
   integraciones. **No dice "Trusted by"**: no son clientes ni socios.
4. **"Your policy was written before AI"** — stats con count-up + tres cards animadas
   (documento que falla, barra de sublímite con tooltip, feed regulatorio).
5. **Cinta 2 — riesgos** (`components/landing/RisksBelt.tsx`) — micro-título "The risks
   your current policy ignores" y 8 escenarios en segunda persona, a plena opacidad.
   Hace de puente entre el problema y la solución.
6. **Products** — recorrido interactivo del producto:
   - Sobre el lienzo de la página, tarjeta blanca de ~1080px, esquinas de ~40px.
   - **Encabezado fuera de la tarjeta (centrado):** headline "Coverage for the mistakes
     AI makes in your name." + subtítulo "One policy built for the risks your current
     coverage ignores."
   - **Eyebrow** `FROM ASSESSMENT TO COVERAGE` en oro oscuro arriba de los pasos.
   - **Izquierda:** 4 features con auto-avance de ~5.5s y barra de progreso dorada. Clic
     salta y reinicia. Features: Know your risk in minutes · See where you stand · Get
     real numbers · Bind in minutes.
   - **Derecha:** panel de ~560×420 con vídeo de océano (`public/videos/ocean.mp4`) y 4
     escenas (scan → cuestionario → gauge y cotizaciones → timeline de emisión).
   - **Nota:** las 8 coberturas ya no se muestran aquí ni en ninguna otra parte del
     sitio. Al retirar la cinta vieja, `lib/coverages.ts` dejó de estar en la página:
     su único consumidor hoy es `landing/CoverageBelt.tsx`, que tampoco se renderiza.
     `COVERAGE_GROUPS` sigue sin consumir. Todo se conserva a propósito.
7. **Testimonials** — **una sola tarjeta grande** tipo case study (no carrusel de
   tarjetas pequeñas): firma, titular, cita, autor y dos métricas en oro a la
   izquierda; bloque de iniciales a la derecha; controles `‹ ›` con fundido de 300ms
   para alternar los 3 testimonios. Datos en `lib/mock/testimonials.ts`, **solo firmas
   legales y todas ficticias**. El fondo es **seda generada con código** (`.silk`):
   cuatro manchas difuminadas orbitando sobre un degradado de la paleta, con periodos
   19/27/23/15s. Antes era una foto de stock; se retiró (ver "Hechos").
8. **Pre-footer océano** — **vídeo** (ya no shader WebGL), "Don't navigate AI risk
   alone", CTA "Start a conversation" (abre el Calendly de discovery en pestaña nueva).
9. **Footer** — Contact, Resources, Company (Partners, Blog, Careers), Follow us.

**Retiradas de la landing, intactas en el código:** `ValuePillars.tsx` ("What we do"),
`HowWeOperate.tsx` ("How we operate") y `landing/CoverageBelt.tsx` (la cinta "What we
cover"). Los tres imports siguen en `app/page.tsx` **comentados**, con la nota de por qué.
Destino previsto: página Partners o About, y `CoverageBelt` para donde vuelva a hacer
falta enumerar coberturas. **No borrarlas.** `CoverageBelt` se extrajo de dentro del hero
tal cual estaba, así que conserva el `pt-24` que servía para librar los anillos del orbe y
**no** pausa fuera de pantalla como las cintas nuevas: hay que ajustar las dos cosas si se
revive. Ojo con una consecuencia: "How we operate" era el único sitio donde la
landing aclaraba que el estatus de coverholder de Lloyd's **no está conseguido**, así que
esa aclaración hoy no está en la página (§7 sigue prohibiendo afirmarlo).

**Patrón de encabezado:** las secciones con `<h2>` (Products, "Your policy…",
Testimonials, pre-footer) llevan **titular + subtítulo** con el mismo tratamiento (18px,
marino al 80%, centrado, 600px de ancho). Si se añade una sección nueva, seguir ese
patrón. Las dos cintas son la excepción: llevan solo micro-título (17px, semibold,
marino al 40%), sin subtítulo.

**Mecánica de las cintas:** las dos usan el keyframe `animate-marquee` de `globals.css`
(60s lineales, `translateX(-50%)`) y un fundido `mask-image` **escrito inline** — desde
la hoja de estilos el compilador lo descarta. Se pausan fuera de pantalla con
`useInView({ once: false })` y heredan la regla de `prefers-reduced-motion` que ya existía
para `.animate-marquee`. Como el keyframe viaja `-50%`, la lista se repite un número
**par** de veces: RisksBelt 2, ToolsBelt 4 (seis nombres cortos no llenan la banda, y con
2 copias se veía el hueco al cerrar el bucle). Solo la primera pasada se lee: las
repeticiones van con `aria-hidden`.

**Espacio bajo el hero:** el orbe exterior **sobresale del grid** y la sección recorta
overflow, así que el `lg:pb-12` del grid del hero es lo que impide que el anillo se corte
(a `lg:pb-0` perdía el arco inferior). Está deliberadamente justo para que la cinta 1
rompa el pliegue: en 1440×900 el hero mide 736px y la cinta asoma 164px.

**Textos clave actuales** (el inventario completo del copy está en la §9.1):
- Título hero: "Insurance for lawyers who rely on AI."
- Subtítulo hero: "AI moves faster than the risks it creates. Arca is the eye that
  watches over your practice, from AI-drafted errors to automated decisions, so you
  stay protected."
- Metadatos: title "Arca: AI Liability Insurance for the Legal Industry" — con **dos
  puntos**, no guion, y dirigido a la industria legal.

**Audiencia — regla:** el sitio habla a **abogados** ("lawyers", "your practice"), no a
"businesses" ni a "firms" a secas. "Lawyers" cubre las tres variantes del badge
(independiente, firma, sociedad); "law firms" dejaba fuera al abogado independiente.
Accounting y consulting **salieron de todo el texto visible** aunque siguen en el ICP
secundario de la §1.

**Coberturas (definidas por el CEO y Co-CEO; pendiente validación final con
abogado/carrier):**
AI Work Product Errors · AI Regulatory Sanctions · AI Bias & Discrimination ·
AI Privacy & Confidentiality Breach · Error Remediation · AI Forensic Investigation ·
Crisis Management · Regulatory Compliance Costs.
**Producto único:** AI Professional Malpractice (las 8 coberturas).
**No aparecen en la landing** — salieron con la cinta vieja y las cintas nuevas hablan
de herramientas y de riesgos, no de coberturas. El detalle vive ahora en **`/coverage`**
(§9.6), a donde apunta el menú "Coverages" del navbar. La landing sigue describiendo el
problema sin enumerar qué cubre la póliza; eso es deliberado.

### 9.1 Inventario completo del copy

La transcripción literal de **todo** el texto visible, sección por sección y en orden
de lectura, incluido lo que no se ve de entrada (las 5 preguntas del cuestionario, las
fuentes del escaneo, el feed regulatorio, el timeline de emisión), vive en
`docs/copy-deck.md`. Lleva marcado qué es ficticio y qué está sin verificar. **Al
cambiar copy, actualizar también ese archivo** o vuelve a quedar desfasado.

### 9.2 Flujo de producto (fuera de la landing)

Además de la landing existe ya un **recorrido de cotización completo**, todo con datos
mock y sin backend. Las cinco pantallas viven en `app/` y comparten el lienzo
`bg-canvas`:

| Ruta | Qué hace | Backend |
|---|---|---|
| `/quote` | Email + dominio, estilo Lemonade. Sin contraseña, sin registro. Entra desde los CTA "Get a quote" del hero y del navbar. | **real** (`POST /scan`) |
| `/quote/scanning` | Espera del scan de Capa 1 con polling real, mensajes rotando y orbe latiendo. Si el scan falla, pide reintentar en un rato. | **real** (`GET /scan/:id`) |
| `/score` | Pre-Score: aviso de evidencia, gauge, tier, botón del informe en PDF, las **4 categorías** de Capa 1 y las señales detectadas. | **real** |
| `/assessment` | Cuestionario de Capa 2: 10 preguntas, una a la vez. | mock |
| `/assessment/results` | Score completo, action plan y las 3 opciones de pricing. | mock |

Fuera de ese flujo están `/partners` (§9.3), `/platforms` (§9.4) y
`/industries/legal` (§9.5), que no dependen del backend.

**El embudo viaja por `scanId`, no por email y dominio.** Hasta septiembre de 2026 el
email y el dominio iban en query params de pantalla en pantalla; eso contradecía la §8
(nunca exponer datos de asegurados en URLs) y desapareció al conectar la API. Ahora
`POST /scan` devuelve `scanId` y `sessionToken`, el token se guarda en `sessionStorage`
y **solo el `scanId` viaja en la URL**. Una pantalla sin `scan` rebota a `/quote`, igual
que antes. **Al añadir una pantalla nueva al flujo, arrastrar el `scan`.**

Toda pantalla que lea `useSearchParams` necesita un `<Suspense>` por encima o la ruta
no se puede prerenderizar. El patrón está en las cinco.

**Capa 1 (real):** `lib/api/client.ts` (cliente y errores tipados), `lib/api/session.ts`
(token), `adaptScore` y `signalsToCards` de `@arca/contracts` (payload → pantalla y señales → tarjetas, desde la 0.6.1;
antes eran `lib/api/adapt.ts` y `lib/signals-view.ts`) y `lib/api/download.ts` (entrega un PDF de la API al navegador). Los tipos y la validación en runtime vienen de **`@arca/contracts`**, el
paquete del backend: no se reescriben aquí (§3).

**Capa 2 (mock):** `lib/mock/assessment-questions.ts` (las 10 preguntas) y
`lib/mock/assessment-results.ts` (score completo + pricing), con sus tipos en
`lib/types/`. `lib/mock/score-data.ts` **se borró**: el Pre-Score ya viene de la API.
Ojo: `lib/types/assessment-results.ts` es el contrato del **mock**, no el del backend —
su `UnderwritingDecision` tiene 4 valores y el backend tiene 6. No reutilizarlo para
Capa 1.

**`/score` muestra las categorías de Capa 1, no 6 dominios.** La Capa 1 puntúa **tres**: AI and
Data Governance (40), Professional Standing (35) y Firm Maturity (25). Reputation salió del total y
viaja como contexto en `reputationContext` (antes eran 4 categorías: 35/30/20/15). Los 6 dominios D1-D6
son de Capa 2 y siguen en `/assessment/results`. La pantalla los pintaba antes de
conectar la API, sobre datos que la Capa 1 nunca produjo: no observa oversight, training
ni incident preparedness, así que derivarlos habría sido inventar tres de seis (§7).

**`/score` abre con un único aviso de evidencia** (noviembre 2026, tras el primer scan real
del fundador). Siempre se ve y dice cuál de tres casos aplica: respondieron las tres fuentes;
faltó alguna (dice cuál y qué pasó, en palabras llanas); o no se pudo leer la web de la firma.
La frase "not enough for a coverage decision" ya no depende de que falte una fuente: antes se
escondía cuando todas respondían pero la evidencia no alcanzaba. El caso lo decide
`adaptScore` (`evidence`) y los textos están en `docs/copy-deck.md` §10. **La pantalla nunca
imprime flags ni códigos de la API** (`INCOMPLETE_SOURCES`, `ACCESS_BLOCKED`…): están escritos
para operar el sistema, no para el visitante.

**Una web que no se puede leer ya no hace fallar el scan, por ninguna causa del propio sitio**
(decisión de Jesús del 2026-11-17, DN-12 §14 en Arca-back). El `robots.txt` lo prohíbe, 401/403
o una página de verificación, DNS que no resuelve, conexión rechazada, plazo agotado, 5xx o
`robots.txt` inalcanzable: la API termina el scan como `PARTIAL` con resultado, el flag
`WEBSITE_UNAVAILABLE` y confianza `LOW`. **Se presenta como confianza baja, no como alto riesgo:**
`/score` no enseña número ni tier (la API sigue mandando 0 y `CRITICAL`), sino el estado "No score
from public evidence" con "Confidence: low", y un solo aviso: "We could not read your firm's
website, so we have no public evidence to score. The assessment below gives you a score based on
your answers, marked as low confidence. This is not a coverage decision." "Refine your score"
sube justo debajo: el cuestionario es la acción principal. Tras el cuestionario la API puntúa
solo con las respuestas (`layer1Score: null`, compuesto = Capa 2, flag `LAYER1_UNAVAILABLE`), y
`/assessment/results` lo dice en una línea bajo el titular: "Based only on your answers; no
public evidence could be verified (low confidence)." **Esto sustituye a la decisión D4**
(grupo de mayor riesgo, override `REFERRAL_SENIOR` y revisión manual): nunca volver a escribir
"highest-risk group" ni "manual review" para este caso. Consecuencia: **un scan `FAILED` es solo
un fallo nuestro** (almacenamiento, pipeline, la extracción del modelo sobre páginas que sí se
leyeron, nuestro plazo), y `/quote/scanning` pide reintentar en un rato en vez de decir que la
web nos bloqueó. Dominios mock: `blocked.arca.example` (negativa definitiva) y
`down.arca.example` (web inalcanzable, transitoria) terminan `PARTIAL` con el flag;
`failed.arca.example` termina `FAILED`. La herramienta de debug "Fill mock firm" solo escribe
`robust.arca.example` y no enumera dominios.

**Con muy poca evidencia, `/score` no muestra número ni tier** (noviembre 2026, decisión del
fundador). Un scan real de hklaw.com dio "3 / 100 CRITICAL" con una sola categoría evaluada, y
a medias, y confianza baja: se leía como un veredicto sobre la firma y era un hueco en lo que
pudimos ver. **Regla** (`hasInsufficientEvidence` en `@arca/contracts`, la misma que aplica el
PDF del Quick Scan en Arca-back, DN-12 §12): confianza `LOW` **y** menos de 2 de las 3
categorías puntuadas (sin contar reputation) con estado distinto de `UNKNOWN`. La web ilegible (flag `WEBSITE_UNAVAILABLE`, o la
web caída sin flag) no entra en esta regla sino en su estado hermano: `notRated` lleva `reason`
(`website_unavailable` o `thin_evidence`) y la web ilegible va primero (párrafo anterior).
En su lugar sale "Not enough evidence to rate" con cuántas áreas se pudieron evaluar, "Refine
your score" sube como en el caso de la web, y el aviso de evidencia solo dice qué fuentes
fallaron y "This is not a coverage decision." (no habla de "this score"). Las barras, las
señales y el PDF siguen. En la webapp, un análisis solo de scan en cualquiera de los dos estados
sale con "—" y "NOT SCORED" (`headline` y `summary` de `components/app/`), con la frase de
`notRatedText`; uno con assessment de una web ilegible enseña el score de las respuestas con la
línea "Based only on your answers…". `/assessment/results` no
cambia: su tier es el del compuesto, y la Capa 1 solo aparece como número en "Public evidence ·
Layer 1" (el resultado de la Capa 2 no trae la confianza ni las categorías para aplicar la
regla). Textos en `docs/copy-deck.md` §10.

**Abogados con licencia fuera de Florida** (noviembre 2026, decisión de Jesús, DN-12 §15 en
Arca-back). Solo los abogados de Florida cuentan para las reglas del Florida Bar; los que el sitio
de la firma o su perfil de Avvo muestran con licencia solo en otros estados quedan fuera de
cobertura: ni suman ni restan. La API lo marca con el flag `ATTORNEYS_OUTSIDE_FLORIDA` y escribe
la cuenta en el motivo (`reason`) de la regla B3, un texto libre del contrato: no hubo cambio de
contrato. `adaptScore` devuelve `floridaOnly` (la frase, o `null`) y `/score` la pinta una vez
bajo las barras de categoría: "Professional Standing covers Florida only. 10 of your 14 attorneys
are licensed outside Florida, so they were not scored against the Florida Bar." Con el flag, la
tarjeta B3 dice "…of the firm's Florida attorneys matched a Florida Bar record". El PDF del Quick
Scan dice lo mismo en tercera persona (`FLORIDA_ONLY_NOTE` en el back): **cualquier cambio de
texto se hace en los dos**. La lectura de la cuenta (`attorneysOutsideFlorida`) depende de la frase
exacta del back (`outsideSentence` en `@arca/scoring`); si no casa, sale la frase sin número.
Textos en `docs/copy-deck.md` §10.

**El informe en PDF es un botón secundario arriba**, "Download report (PDF)", debajo del
nombre de la firma y con su error al lado. Era un enlace gris al final de la página, por
debajo del CTA dorado, a unos 1.900px del borde superior. Medido en la app real, en Chromium
contra el stack mock (API en 8081): a 1280×900 el botón ocupa y 361-403 (DN-12 §10, recorrido
de integración del 9 de noviembre de 2026); a 390×844, en la segunda revisión, y 313-355 para
`robust`, 353-395 para `minimal` y 376-418 para `blocked`, siempre dentro de la primera
pantalla. Capturas en el scratchpad de esa sesión, no en el repo. El dorado sigue reservado a
"Refine your score". `saveFile` (`lib/api/download.ts`) hace el paso de
blob a archivo para las dos pantallas con informe, y `downloadAssessmentReport` ya llama a
`GET /assessment/:assessmentId/report.pdf` con el token del scan.

**`ScoreGauge` y `TierBadge` los comparten `/score` y `/assessment/results`.** Los dos
reciben el tier como prop, por nombre. `/score` pasa el que manda la API;
`/assessment/results` pasa el que deriva del mock. Ninguno lo calcula por dentro.

**Componentes:** `components/score/` (gauge, tier, barras, señales) y
`components/assessment/` (tarjeta de pregunta, progreso, dominio, navegación). Las
páginas de assessment **reutilizan** `ScoreGauge`, `TierBadge` y `DomainBar` de
`components/score/`.

**Selección adaptativa de preguntas:** el mock simula un scan que encontró AI policy y
Clio, así que Q1.1 y Q2.1 se saltan y en su lugar van sus preguntas de seguimiento. La
pantalla acredita el ahorro ("Skipped for you: …"). Es la demostración visible de por
qué la Capa 1 existe.

~~**⚠ Todo el pricing que se ve en `/assessment/results` es placeholder**~~ — superado
(diciembre 2026): la prima la calcula la API y se presenta como cotización en firme, sin
disclaimer, por decisión del CEO (§7).

**Aún no conectado:** la compra ("Get coverage", falta Stripe) y la derivación a broker
("Connect with a broker"); los dos botones se retiraron de la pantalla con el prototipo de
Capa 2 (octubre 2026). La descarga del informe **sí está conectada** desde noviembre de
2026 (ver "Hechos"). El estado actual de la Capa 2 está en las dos secciones del final de
este archivo, que sustituyen a esta.

### 9.3 Página Partners

`/partners` es la primera página institucional fuera de la landing. Es marketing puro:
no toca el backend y no depende del flujo de cotización. Copy aprobado por el CCO,
literal.

**Cuatro bloques:** hero limpio (sin orbe ni badge rotativo) → "Why partner with us" (4
tarjetas) → "From partner to placement" (3 pasos) → "Become a partner" (formulario). La
página cierra directamente en el footer.

**Retirado:** el bloque marino "For legal platforms". `PlatformsSection.tsx` se **borró**
al construir `/platforms` (§9.4), que es donde ese pitch vive ahora desarrollado. Con eso
el menú "Platforms" del navbar dejó de duplicar destino con "Producers".

**Fondo:** el mismo lienzo iluminado de la landing (`.page-canvas`). Se probó antes
`bg-canvas` liso por miedo a que los halos, calibrados para los 4.500px de la landing,
se leyeran como manchas en una página corta; medido en el navegador **no pasa**, y el
blanco plano se notaba como una página de otro sitio.

**El footer es un panel de cristal, no un componente autónomo.** `Footer.tsx` es
`bg-marino/60` con `backdrop-blur`, así que necesita el océano detrás para leerse como
fue diseñado — por eso `OceanPrefooter` lo recibe como `children` y no como hermano.
Partners cierra igual que la landing: `OceanPrefooter` con el footer dentro. **Si alguna
vez se pone el footer sobre fondo claro, hay que darle un fondo propio.**

**`OceanPrefooter` acepta `showCta`** (por defecto `true`). El bloque "Don't navigate AI
risk alone" con su botón es de la landing; Partners lo pasa a `false`. Consecuencia a
tener en cuenta: sin ese bloque, el océano mide solo lo que mide el footer, así que **el
mar se ve a través del cristal y no por encima**. Se ofreció añadir una franja de mar
despejada y el fundador la descartó: quiere el mismo footer, sin prefooter, y nada más.

**El océano no se puede verificar en este entorno.** Ni el Chromium de Playwright ni su
`ffmpeg` traen H.264 (`canPlayType` vacío, `error: 4` en el `<video>`), y da el mismo
resultado en la landing, así que es el navegador y no la página. Cualquier cambio en el
bloque de océano hay que **mirarlo en un navegador real**.

**El formulario no está conectado.** Al enviar hace `console.log` y muestra el éxito en
línea. El `TODO: POST /api/v1/partners/request` está en el handler.

**Solo pide tres campos:** nombre, empresa y email de trabajo. El copy original del CCO
traía además número de licencia, estados con licencia y tamaño de cartera; el fundador
los retiró para bajar la fricción. Consecuencia a tener en cuenta: **el formulario ya no
recoge nada con lo que filtrar brokers antes de la discovery call** — la licencia y la
cartera hay que preguntarlas en esa llamada.

**Anclas:** el navbar es `fixed` de 64px, así que las secciones destino llevan
`scroll-mt-24`. Sin eso el CTA del hero deja el titular del formulario debajo de la barra.

**⚠ Los textos retirados de la landing siguen sin recolocar.** `ValuePillars` y
`HowWeOperate` tenían como destino previsto esta página, pero el copy del CCO no los
incluye, así que **no se añadieron**. La consecuencia de la §9 sigue viva: la aclaración
de que Lloyd's es una aspiración y no un logro **no está en ninguna página del sitio**.

### 9.4 Página Platforms

`/platforms` le habla a empresas de legal tech que quieran integrar scoring, cotización y
emisión por API. Marketing puro, sin backend. Copy del CCO, literal.

**Cinco bloques:** hero limpio → "What you can build" (4 bloques, **fondo marino**) →
"How integration works" (3 pasos) → "Why integrate" (3 tarjetas) → "Let's build together"
(formulario de 3 campos).

**Es la única página con una banda oscura en medio del cuerpo.** Es lo que le da el tono
técnico que pidió el CCO, y se consigue **sin fuentes nuevas**: la §5 solo admite Space
Grotesk y Mulish, así que no hay monoespaciada. Contraste medido sobre marino: titular
13.46:1, títulos de tarjeta 11.71:1, cuerpo 7.29:1 — los tres pasan AA.

**Cierra igual que `/partners`:** `OceanPrefooter showCta={false}` con el footer dentro.
Las dos páginas institucionales terminan idénticas, comprobado comparando clases y
estilos computados del bloque de océano y del footer.

**El formulario está duplicado a propósito.** `PlatformForm` pide los mismos tres campos
que `PartnerForm` pero postea a otro sitio y tiene otro botón y otra nota. Se decidió
duplicar en vez de extraer un componente compartido: es probable que divergan, y una
abstracción de un solo uso es peor que la repetición. **Si dentro de un tiempo siguen
idénticos, ahí sí conviene unificarlos.** Tampoco está conectado: `console.log` y éxito
en línea, con su `TODO: POST to backend`.

**CTA del hero:** `mailto:hello@arcacover.com`, con `TODO` para sustituirlo por
formulario o Calendly.

### 9.5 Página Industries / Legal

`/industries/legal` es la primera página del menú "Industries". Tono editorial: informa
sobre lo que está pasando en el sector, no vende producto hasta el cierre. Copy del CCO,
literal.

**Cinco bloques:** hero → "What's happening in legal" (3 bloques **alineados a la
izquierda** con 01/02/03) → "Why legal is uniquely exposed" (4 tarjetas) → "Who we work
with" (intro + 3 tarjetas) → "Built for your practice" (cierre marino con CTA a `/quote`).

**Tercera variante del patrón numerado.** Partners y Platforms llevan los pasos
centrados en tres columnas; aquí van en filas, a la izquierda y con separador, porque el
texto es mucho más largo y el CCO lo pidió así. No unificar sin decidirlo.

**⚠ La página cierra con tres tramos oscuros seguidos:** sección marino (494px) → vídeo
de océano → footer de cristal (334px). El gap entre ellos es **0px** y lo único que los
separa es el borde de 1px al 10% de blanco del footer. Con el vídeo corriendo debería
leerse como dos cosas distintas; **sin poder verlo aquí** (§9.3: no hay H.264 en el
navegador de pruebas) queda **pendiente de juicio en la preview**. Si se lee como un solo
ladrillo oscuro de 828px, la solución es separar la sección marino del cierre, no
retocar el footer.

**Menú Industries conectado:** `lib/industries.ts` pasó de `["Legal"]` a
`[{ label, href }]`, la misma forma que ya usaban `COVERAGES` y `PARTNERS` en el navbar.
Lo consumen el desplegable de escritorio y el panel móvil. De paso se corrigió el
comentario del archivo, que decía que existía para sincronizar el menú con "la cinta del
hero" — esa cinta dejó de consumirlo hace tiempo.

**⚠ `/industries` (sin `/legal`) da 404.** Nada enlaza ahí — en el navbar "Industries" es
solo el disparador del desplegable — pero la URL escrita a mano no existe.

### 9.6 Página Coverage

`/coverage` muestra el detalle de las **8 coberturas**. Marketing puro, sin backend. Copy
del CCO, literal. **Rediseñada en agosto 2026** a partir de un mockup de Design
(`Coverage_Page_v2.dc.html`): la primera versión eran dos rejillas de tarjetas planas.

**Cuatro bloques:** hero editorial asimétrico → grupo Third-Party sobre el lienzo → grupo
First-Party dentro de un panel marino redondeado → cierre marino a todo el ancho. Cierra
como las demás: `OceanPrefooter showCta={false}` con el footer dentro.

**Hero editorial.** Dos columnas: a la izquierda eyebrow con filete dorado, titular de
68px y bajada; a la derecha dos mini-tarjetas ("04 Third-party" clara y "04 First-party"
marino) con tres barritas animadas cada una. Orbe flotante de 420px arriba a la derecha,
**oculto por debajo de `lg`**. Cierra con un filete en degradado.

**Las mini-tarjetas van centradas contra la columna de texto (`items-center`)**, no
arriba ni abajo. El mockup las traía abajo (`items-end`) y quedaban descolgadas; alineadas
arriba quedaban a la altura del eyebrow. Centradas se leen junto al titular. **Ojo:** el
centro del par cae ~41px por debajo del centro exacto del `h1`, porque se centra contra
todo el bloque de texto (eyebrow + titular + bajada), no contra el titular solo. Clavarlo
al `h1` exigiría un desplazamiento fijo que se rompe cuando la bajada cambia de líneas.

**El par se separa del margen con la pista, no con margen.** La columna derecha mide
392px y el contenedor lleva `lg:pr-[72px]`: así las tarjetas conservan sus 320px y quedan
132px del borde en vez de 60px. Poner margen a secas las habría estrechado.

**⚠ El `pt` del hero se mide contra el wordmark, no contra la barra.** Arriba del todo el
navbar es transparente y el wordmark flota grande y centrado sobre el hero. El mockup
traía una barra de relleno **sin wordmark**, así que sus 100px dejaban solo 22px de aire
entre el logo y el eyebrow. Corregido a `pt-32 sm:pt-40`, el mismo valor que los otros
heroes institucionales: 82px de aire. **Si se toca este padding, medir contra el
wordmark.**

**Encabezado de grupo: pill → titular → bajada, todo centrado.** El mockup ponía la
bajada en una segunda columna a la derecha. Se probó retirarla del todo (agosto 2026) y
se recuperó enseguida: sin ella la página nombraba cada grupo pero no decía por qué
existe, y la de Third-Party es el único sitio donde se afirma que las pólizas
tradicionales se escribieron antes de que la IA entrara en la práctica profesional. Ahora
va **debajo del titular**, centrada y a 680px, que es como el resto del sitio trata
titular + bajada (§9).

**Los dos grupos son el mismo componente**, con una prop `tone`. En `light` la sección va
suelta sobre el lienzo; en `dark` se envuelve en el panel marino (`rounded-[44px]` en
escritorio, **a sangre en móvil** — un radio de 44px se come el poco ancho que hay). La
banda oscura en medio del cuerpo deja de ser exclusiva de `/platforms` (§9.4), pero aquí
es un panel flotante, no una banda a todo el ancho.

**`CoverageGroup` es cliente solo por el IntersectionObserver.** Las 8 ilustraciones
suman ~46 elementos animados; la §11 obliga a parar todo bucle fuera de pantalla. El
grupo escribe `data-still` en su sección y las reglas `[data-still="true"]` de
`globals.css` ponen las animaciones en `paused`. **Medido:** arriba del todo, third-party
corre y first-party está pausado; al fondo, los dos pausados.

**Las 8 mini-ilustraciones** viven en `components/coverage/illustrations/` y son
abstracciones del escenario de cada cobertura (una tabla de autoridades con una citación
tachada, una cola de intake con scoring sesgado, un escáner recorriendo un docket…). Son
**CSS puro**, así que siguen siendo componentes de servidor: la página los pasa como
`ReactNode` al card y no pesan en el bundle de cliente.

**Reveal del escenario.** El texto "Imagine this" se abre con `grid-template-rows: 0fr →
1fr`. En puntero fino sigue al cursor y un clic lo fija; donde no hay hover (`(hover:
hover)` en `useCoverageReveal`) el único gesto es el toque, y el hint cambia solo
("Hover to read" / "Tap to read" / "Close"). **El disparador es un `<button>` real con
`aria-expanded`**: el escenario es copy del CCO, no decoración, así que no podía quedar
detrás de un gesto que el teclado no alcanza.

**Keyframes en `globals.css` con prefijo `cv-`**, siguiendo la familia `ag-` que ya
existía. Todos los colores salen de tokens: el mockup los traía como `rgba` literales,
que la §5 no admite en componente.

**Dos colores del mockup no estaban en la paleta** y se sustituyeron por la mezcla más
cercana, como manda la §5:
- `rgba(11,20,44,.5)` (fondo de las ilustraciones oscuras) → `.cv-stage-dark`, marino
  mezclado al 45% con negro.
- `#F5FBFC` (final del degradado de las claras) → `.cv-stage-light`, bruma al 35% sobre
  blanco.

**Contraste, medido muestreando píxeles de una captura** (no `getComputedStyle`, que
devuelve los colores con alfa en oklab — §5):

| Texto | Sobre | Ratio |
|---|---|---|
| Hint claro, marino/70 | blanco | **5.28:1** |
| Descripción clara, marino/66 | blanco | **4.65:1** |
| Hint oscuro, blanco/55 | tarjeta oscura | **4.64:1** |
| Descripción oscura, blanco/66 | tarjeta oscura | **5.94:1** |

Los cuatro pasan AA. **Ojo con el fondo de las tarjetas oscuras:** no es marino puro sino
`white/6%` sobre marino, o sea `rgb(41,56,100)`. Medir contra marino da cifras infladas
(6.72 y 5.16 en vez de 5.94 y 4.64); el hint oscuro pasa por poco, así que si alguna vez
se aclara ese fondo hay que volver a medir.

**El hint claro se subió a marino/70.** El mockup lo traía en marino/55, que da 3.40:1 y
no pasa. Es la **única desviación deliberada** del diseño aprobado.

Lo único que sigue sin pasar es el eyebrow en oro oscuro sobre claro, **2.35:1** — ya
venía de antes, es la convención de Products y `WhatsHappening`, no un problema de esta
página.

**Los datos viven en `components/coverage/coverage-details.ts`** (con `number` y `label`
añadidos en el rediseño), no en `lib/coverages.ts`. Ese otro archivo solo tiene los
nombres cortos de la cinta vieja y **sigue sin consumir** (§9).

**Conexiones (hechas al construirla, no se tocaron en el rediseño):** el menú "Coverages"
del navbar apunta a `/coverage`, y el CTA secundario de `/industries/legal` también.

**⚠ Tres tramos oscuros seguidos al cierre**, el mismo caso que `/industries/legal`
(§9.5): cierre marino → vídeo de océano → footer de cristal. **Sin poder ver el vídeo en
este entorno** (no hay H.264, §9.3) queda pendiente de juicio en la preview.

### Pendientes marcados en el código (TODO)

Recuento de noviembre de 2026: quedan **13 líneas `TODO`** en `app/`, `components/` y
`lib/`. La lista se verificó por última vez contra 21, tras conectar la descarga del Quick
Scan Report, y **no se ha vuelto a verificar entrada por entrada**: varias de abajo ya no
tienen un `TODO` en el código (las de la Capa 2 con mock, entre otras) y siguen aquí como
pendientes de producto. **Al añadir un `TODO` nuevo, añadirlo también aquí.**

- **Conectar Supabase** — sigue sin conectar **y probablemente ya no hace falta desde el
  frontend**: el lead lo persiste la API al arrancar el scan, y §3 dice que el frontend
  no escribe en la base de datos. `lib/supabase.ts` sigue sin consumir; decidir si se
  borra.
- **Conectar Capa 2 con la API real** — `/assessment` y `/assessment/results` siguen con
  mock. La Capa 1 ya está conectada. Los tres endpoints que faltan
  (`/assessment/{scan_id}/questions`, `/submit`, `/{assessment_id}/results`) **no existen
  todavía en el backend**: `packages/questions/` está vacío.
- **Etiquetar o retirar precios placeholder** del panel de océano antes de lanzar
  (ver §7). (`OceanPanel.tsx`)
- **Scores ilustrativos** 72 y 86 del panel — el Score Engine no existe todavía.
  (`OceanPanel.tsx`)
- **Reexportar wordmark** con contraformas fusionadas si llega una versión nueva del
  diseñador.
- **Verificar estadísticas** y añadir fuentes antes de lanzar. (`AiGapSection.tsx`)
- **Reemplazar testimonios** ficticios por reales. Va con ello el bloque de iniciales:
  el `TODO` de `Testimonials.tsx` prevé sustituirlo por una foto real de la firma cuando
  haya testimonios de verdad. No es un asset de terceros pendiente — hoy no hay ninguna
  imagen en `public/`. (`lib/mock/testimonials.ts`, `Testimonials.tsx`)
- **Reemplazar eventos regulatorios** del feed por eventos reales verificados.
  (`AiGapCards.tsx`)
- **Validar redacción regulatoria** (MGA / surplus lines / Lloyd's) con abogado — sigue
  pendiente para cuando ese texto reaparezca en Partners/About. (`HowWeOperate.tsx`, ya
  fuera de la landing)
- **Validar nombres de las 8 coberturas** con abogado/carrier — menos urgente ahora que
  no se muestran, pero no resuelto. (`lib/coverages.ts`, sin consumir)
- **Revisar con abogado los nombres de marca de la cinta 1** (Harvey, CoCounsel, Lexis+
  AI, Microsoft Copilot, ChatGPT, Google Gemini): son marcas de terceros sin acuerdo con
  nosotros. La frase "Protecting firms that use" se eligió justamente para no insinuar
  patrocinio ni alianza. (`components/landing/ToolsBelt.tsx`)
- **Conectar los dos formularios institucionales** — ninguno postea a nada: hacen
  `console.log` y muestran el éxito en línea. `TODO: POST /api/v1/partners/request`
  (`components/partners/PartnerForm.tsx`) y `TODO: POST to backend`
  (`components/platforms/PlatformForm.tsx`).
- **Sustituir el `mailto` del hero de Platforms** por formulario de contacto o Calendly.
  (`components/platforms/PlatformsHero.tsx`)
- **Enlazar las páginas legales** desde `/quote` — el texto de consentimiento apunta a
  páginas que no existen. (`app/quote/page.tsx`)
- **Cuatro avisos de `react-hooks/set-state-in-effect`** en `AiGapSection`, `OceanPanel`,
  `useInView` y `ScoreGauge`. Es una regla nueva de react-hooks v7 sobre código que ya
  estaba y funciona; se dejó en `warn` para no reescribirlo de refilón al añadir el
  linter. Al resolverlos, subir la regla a `error` en `eslint.config.mjs`.
- ~~`SignalCard` pinta las señales negativas en rojo~~ — resuelto (Prompt 27, 2026-12-13): las
  señales negativas van en un signo neutro (marino) y las positivas en **verde** (`--color-verde`,
  `#1E9E74`, color funcional de éxito del sistema de marca, solo para eso), en `/score` y en
  `SignalCard`.
- ~~Pasar `/score` a las vistas de `@arca/contracts`~~ — hecho el 2026-12-01 (contracts 0.6.1): `adaptScore`,
  `signalsToCards` y la regla de evidencia insuficiente viven **solo** en `packages/contracts/src/views.ts` de
  Arca-back, con sus tests. El front las importa y el PDF del Quick Scan también. **Un cambio de texto de `/score` se
  hace allí**: nueva versión de los contratos y subir aquí la dependencia.
- ~~Arrancar el checkout de Stripe desde los resultados~~ — hecho (diciembre 2026, Prompt 22): "Get coverage" en la
  tarjeta de la cotización, `/checkout` y `/checkout/confirmation` (ver "El flujo de compra" al final).
- **Enrutar la derivación a broker** desde los resultados — es la rama REFERRAL del
  Flujo B de la §6.4 y todavía no existe. El botón "Connect with a broker" tampoco está
  ya en la pantalla.
- **Reconciliar el texto de las 10 preguntas** con el banco de preguntas del
  ARCA_DEVELOPER_HANDOFF antes de ponerlo delante de una firma real. La lógica de
  selección ya sigue el handoff; la redacción se escribió aquí y puede no coincidir.
  (`lib/mock/assessment-questions.ts`)
- **Decidir si el flujo de cotización lleva salida al home** — las cinco pantallas
  (`/quote`, `/quote/scanning`, `/score`, `/assessment`, `/assessment/results`) **no
  montan el navbar**, así que no tienen wordmark ni ninguna forma de volver. Puede ser
  deliberado (un embudo sin fugas), pero hoy no está decidido: quien entra a cotizar
  solo sale con el botón atrás del navegador.

- **La confirmación de compra lleva a `/app/coverage`** (decisión del fundador, 2026-12-03): ahí vive la
  póliza, leída de `GET /orgs/:id/policies` desde cualquier pestaña (ver "Capa 3 — estado real" al final).
- ~~`/app/analyses` muestra score y tier de un assessment rechazado~~ — hecho (diciembre 2026):
  `isDeclined()` en `components/app/useAnalyses.ts`; lista, comparador, tarjeta del Overview y detalle
  dicen "Not yet" sin número, tier, barras ni puntos, como `/assessment/results`.
- ~~"My account" del navbar es `href="#"`~~ — hecho: lleva a `/app` en escritorio y móvil.
- ~~`/app/help` dice que el scoring es provisional~~ — hecho, junto con los "demo pts"/"demo points" y la
  línea "Commercial decisions are blocked for this demo" de `/app`. Quedan a propósito las etiquetas
  "Sample data" de las tarjetas con datos de muestra (§7: son datos ficticios) y los textos de "no hay
  pólizas" (FAQ de `/app/help`, `/app/coverage`, tarjeta "Coverage" del Overview), que esperan al trabajo
  de pólizas en Capa 3.
- **`/app?paid=1` dice "Payment received"**: correcto para la suscripción; no reutilizarlo para la
  emisión de una póliza, donde no se dice "pagado", "recibido" ni "gracias por tu pago".
- ~~El mensaje de la ventana de reevaluación de `/quote` revelaba un rechazo~~ — hecho (2026-12-03): ahora
  solo dice "This website can be scanned again from {date}.", sin mencionar ninguna evaluación
  (`lib/reassessment-locked.ts`).

**Hechos (completados):**
- ~~Conectar el flujo con la API real (Capa 1)~~ — `/quote`, `/quote/scanning` y `/score`
  consumen `POST /scan` y `GET /scan/:id`. Se fue el temporizador de 25s, entró polling
  con el `elapsed` que reporta la API, y el embudo ganó las ramas de error que no tenía:
  dominio rechazado, límite de peticiones, scan fallido, sesión caducada y scan que se
  pasa de los 60 segundos prometidos.
- ~~Guardar el lead de `/quote`~~ — **resuelto distinto a lo planeado**: lo persiste la
  API en la fila de `scans` al arrancar el scan, no el frontend contra Supabase. Es lo
  que manda la §3.
- ~~Mensajes del scan que prometían fuentes inexistentes~~ — `/quote/scanning` decía
  "tech stack" y "job postings"; la Capa 1 lee website, Florida Bar y Avvo. Corregido
  por §7.
- ~~Bandas de tier desincronizadas~~ — el frontend usaba 85/70/50/30 y el backend
  80/65/45/25. Manda el backend (§6.3).
- ~~Descargar el Quick Scan Report desde `/score`~~ — lo genera la API
  (`GET /scan/:scanId/report.pdf`, con el mismo token del scan) con el Chromium que ya
  usa para rastrear webs; decidido así por el fundador (septiembre 2026) frente a imprimir
  desde el navegador o una librería de PDF en el front. Una página A4 con score, tier, las
  4 categorías, las señales y las fuentes. El texto sale del mismo código que `/score`.
  En noviembre de 2026 el control pasó de enlace gris al final de la página a botón
  "Download report (PDF)" en el bloque del score (§9.2).
- ~~Descargar el informe desde `/assessment/results`~~ — el botón "Download report (PDF)"
  de la tarjeta superior descarga el PDF que genera la API
  (`GET /assessment/:assessmentId/report.pdf`, con el token del scan, como las demás rutas
  del assessment). Mismo camino que el Quick Scan Report; funciona mientras dura la sesión
  de 24 horas del scan (noviembre 2026).
- ~~Alinear el aviso de email de `/quote` con el backend~~ — decía "We'll get better
  results with your firm's email", pero la API **no puntúa el email** (solo identifica el
  lead), así que prometía algo que no pasa (§7). Ahora dice que un email personal sirve.
  Lo que sí se rechaza es un proveedor de correo escrito como web de la firma
  (`gmail.com`): la API responde `personal_email_domain` y `/quote` lo avisa antes de
  enviar. La lista de proveedores vive en `lib/email-providers.ts` y **tiene que coincidir
  con `PERSONAL_EMAIL_DOMAINS` del backend**.
- ~~Conectar "Start a conversation"~~ — el CTA del pre-footer abre
  `https://calendly.com/arcacover/discovery` en pestaña nueva. **Resuelto distinto a lo
  planeado:** el TODO pedía un modal de contacto (nombre, email, teléfono, mensaje)
  contra Supabase, y en su lugar va directo a agendar. Si más adelante hace falta
  capturar el lead aunque no agende, el formulario vuelve a hacer falta.
- ~~Recomprimir `ocean.mp4`~~ — 13.3 MB → 4.4 MB (1600×900, H.264 CRF 25 con
  denoise, sin pista de audio). La versión de 13.3 MB sigue en el historial de
  git; el repo no adelgaza sin reescribir historia.
- ~~Actualizar cinta de coberturas (10 → 8 definitivas).~~
- ~~Rediseñar sección Products (2 tarjetas → recorrido interactivo).~~
- ~~Actualizar menú Coverages del navbar (quitar SLA, dejar una opción).~~
- ~~Favicon configurado.~~
- ~~Wordmark SVG reemplaza logo de texto.~~
- ~~Imagen de Open Graph~~ — `public/og.png` dibujada con código, conectada en
  `metadata.openGraph` y `metadata.twitter`, con `metadataBase` apuntando a
  arcacover.com.
- ~~Rediseñar Testimonials~~ — de carrusel de tarjetas blancas a una tarjeta grande
  de case study con fondo animado.
- ~~Retirar la foto de stock~~ del fondo de Testimonials y sustituirla por seda
  generada con código. Con esto **desaparece el bloqueante de licencia**: no queda
  ningún asset de terceros en el proyecto.
- ~~Unificar el fondo de la página~~ en un solo lienzo iluminado (ver §5).
- ~~Aplicar el copy deck revisado por el CCO~~ — metadatos, hero, paso 03 de Products,
  los tres pilares de "What we do" y las tres descripciones de "How we operate".
- ~~Reestructurar la landing al orden narrativo del CCO~~ — dos cintas nuevas
  (herramientas y riesgos) sustituyen la de coberturas, AI Gap sube por encima de
  Products, y "What we do" y "How we operate" salen del render. La página pasó de 10 a 9
  secciones; mide 4.490px de alto en 1440 (el alto anterior no quedó medido).
- ~~Recortar el aire muerto bajo el hero~~ — el hero pasó de 902px a 736px en 1440×900,
  así que la cinta 1 ya rompe el pliegue en vez de empezar justo debajo.

---

## 10. Cómo debes comportarte al programar

Estos cuatro principios (basados en observaciones de Andrej Karpathy) aplican
**siempre**. Sesgan hacia cautela sobre velocidad; para tareas triviales usa el sentido
común.

### 10.1 Pensar antes de codear
No asumas. No escondas tu confusión. Muestra las alternativas.
- Declara tus supuestos. Si dudas, **pregunta** en vez de inventar.
- Si hay varias interpretaciones, **preséntalas**; no elijas una en silencio.
- Si existe un enfoque más simple, **dilo**. Haz *push-back* cuando corresponda.

### 10.2 Simplicidad primero
El mínimo código que resuelve el problema. Nada especulativo.
- Ninguna funcionalidad más allá de lo pedido; nada de abstracciones de un solo uso.
- Nada de "flexibilidad" no solicitada ni manejo de errores imposibles.
- Si escribiste 200 líneas y bastaban 50, **reescríbelo**.

### 10.3 Cambios quirúrgicos
Toca solo lo necesario. Limpia solo tu propio desorden.
- No "mejores" código, comentarios ni formato vecinos; no refactorices lo que no está roto.
- Respeta el estilo existente. Si ves código muerto no relacionado, **menciónalo, no lo borres**.
- Cada línea cambiada debe rastrearse a lo que se pidió.

### 10.4 Ejecución guiada por objetivos
Define criterios de éxito y verifícalos **midiendo en el navegador**, no a ojo.
- Enuncia un plan breve con su verificación para tareas de varios pasos.
- Si no pudiste comprobar algo (p. ej. el panel del navegador congelado), **dilo** en
  vez de dar por bueno lo que no viste.

---

## 11. Cómo trabajar con el fundador

- El fundador **no es ingeniero**. Explica lo técnico en simple; profundiza solo si lo pide.
- Antes de escribir código para una tarea grande, **propón un plan y espera confirmación**.
- Prefiere pasos **pequeños e incrementales**.
- Ante varias opciones válidas, ofrece **2-3 alternativas con pros/contras y una
  recomendación**.
- Considera siempre el **costo** (infra, licencias, tiempo, créditos): etapa temprana.
- Si algo contradice una decisión de este archivo, **adviértelo explícitamente** antes
  de proceder.
- **Guarda en git** al terminar cada tarea, con mensaje en inglés. Si un commit falla,
  **avisa de inmediato** (ya pasó una vez por permisos y se acumuló trabajo sin guardar).
- **Quién cierra el merge a `main`** (decidido agosto 2026): los cambios de
  **documentación** (CLAUDE.md, `docs/`, README, copy deck) los fusiona Claude a `main`
  sin esperar al fundador. Los cambios de **código** se dejan en su PR abierto: el
  merge lo hace el fundador a mano, para poder revisar la previsualización antes de
  que salga a producción. Ante la duda, dejar el PR abierto.

### Rendimiento (vigilar)

Contado en el navegador, no estimado. Cada bloque de océano monta **dos `<video>`** del
mismo archivo para el bucle sin corte (`lib/useVideoLoop`), y `ocean.mp4` se descarga una
sola vez por página:

| Ruta | `<video>` | De dónde salen |
|---|---|---|
| `/` | **6** | Products (`OceanPanel`), tarjetas de la sección AI gap y pre-footer |
| `/partners`, `/platforms`, `/industries/legal`, `/coverage` | **2** cada una | solo el `OceanPrefooter` del cierre |
| `/quote`, `/quote/scanning`, `/score`, `/assessment`, `/assessment/results` | **0** | el flujo de cotización no usa vídeo |

La landing es la pesada: además de esos seis elementos lleva el orbe del hero (rAF) y
**dos cintas** en marquesina (`ToolsBelt` y `RisksBelt` — la vieja cinta de coberturas ya
no se renderiza). El shader WebGL del pre-footer fue sustituido por el vídeo. Conviene
medirlo en un móvil real antes de lanzar.

**Ojo al añadir páginas institucionales:** cada una que cierre con `OceanPrefooter` suma
dos `<video>` más de 4.4 MB. Hoy son cuatro páginas; si crecen mucho, conviene un póster
estático para el cierre en vez del vídeo.

**`/coverage` es ahora la segunda página más pesada en animación:** las 8 ilustraciones
suman ~46 elementos animados, más los dos orbes. Todos se pausan fuera de pantalla
(§9.6), así que en cualquier momento solo corre lo que se está mirando — pero conviene
medirla en un móvil real junto con la landing.

A eso se suma la **seda de Testimonials**: cuatro capas desenfocadas girando. Es barata
porque el desenfoque se rasteriza una vez y solo se anima el `transform`, que va al
compositor — pero son cuatro bucles más que hay que contar al medir.

**Regla:** toda animación en bucle debe **pausarse cuando su sección no está en
pantalla** (IntersectionObserver), y todo efecto debe respetar
`prefers-reduced-motion`. Al añadir animaciones nuevas, evaluar el impacto y avisarlo.

**Microinteracciones (diciembre 2026).** Las piezas viven en `components/ui` y su CSS en el bloque "Micro-interactions" de
`globals.css`; reutilizarlas en vez de escribir otras:

- `Checkbox` y `CheckTick` (el tick se dibuja), `SuccessCheck` (algo terminó: escaneo, código, póliza), `PopNumber` (cifras: solo
  se mueven los dígitos que cambian y el lector de pantalla oye una vez la cifra final), `Skeleton` y la clase `reveal` (carga y
  aparición), y `shake()` de `lib/shake.ts` (campo rechazado; se llama desde el handler que lo rechaza).
- Se reproducen una vez, sin librerías. El estado final se escribe fuera de la media query y el movimiento dentro de
  `prefers-reduced-motion: no-preference`.
- Un elemento que sale se quita con un temporizador, nunca con `animationend`: con movimiento reducido ese evento no llega.

---

## 12. Timeline y hitos (target: Lloyd's Lab Cohort 18, diciembre 2026)

### Agosto 2026
- Landing page + página Partners
- Onboarding de Jesús
- Contactar Sebastián Gómez y Paola Neira
- Componentes base del frontend

### Septiembre 2026
- Capa 1 funcionando (POST /scan → Pre-Score en <60 seg)
- Pantalla de Pre-Score + Quick Scan Report PDF
- Conectar frontend con API real
- Testear con 50 firmas reales
- Contactar Costero Brokers y Argentum Re

### Octubre 2026
- Cuestionario adaptativo (Capa 2) integrado
- Pantalla de resultados completos + pricing
- Full Assessment Report PDF (5 páginas)
- Dashboard del broker
- Auth con magic links
- Primeras conversaciones con candidatos de Insurance Advisor

### Noviembre 2026
- Funciones de compartir del broker (link + email + PDF branded)
- Checkout con Stripe (test mode)
- Panel admin
- Dashboard cliente post-bind (mockup funcional)
- Demo a 3-5 brokers reales con feedback documentado
- Insurance Advisor comprometido

### Diciembre 2026
- Aplicación a Lloyd's Lab Cohort 18
- Deck de pitch + demo en vivo
- Scoring engine con 50+ scorecards completos y feedback de brokers

---

## 13. Registro de decisiones (bitácora)

- Modelo de negocio: **MGA de surplus lines** en EE. UU., aspirando a coverholder de
  Lloyd's. Nicho: riesgos de IA para servicios profesionales (legal, accounting,
  consulting).
- **Referencia principal: Coalition** (scoring automático + brokers + active insurance).
- Arquitectura: **API-first**.
- Stack: TypeScript · Next.js · Tailwind CSS · Supabase (Postgres + Auth) · Stripe
  (pagos, test mode) · Expo/React Native (fase posterior) · Vercel. Iconos: lucide-react.
  shadcn/ui aprobado para plataforma (no landing).
- Identidad: paleta marino/cielo/oro (+ oro oscuro, bruma, rojo) y tipografías
  Space Grotesk + Mulish. Concepto de marca: refugio + ojo + inclusión.
- **Todo el código en inglés**; texto del sitio en inglés.
- Reglas de honestidad: nada falso ni no verificado en producción; sin assets ajenos.
- Landing institucional construida y iterada: hero con orbe interactivo, cinta de
  coberturas, tarjetas de producto con chips en hover, sección de stats + cards
  animadas, pre-footer con océano WebGL, footer.
- Formulario de captación **eliminado**; flujo "Get a quote" rediseñado como email +
  dominio estilo Lemonade (pendiente implementación).
- **Pivote de producto:** SLA paramétrico sale del scope actual (pasa a Fase 2-3).
  Producto core único: **AI Professional Malpractice** (AI Professional Liability).
- **8 coberturas definidas:** 4 third-party + 4 first-party.
- **ICPs definidos:** primario = firmas de abogados SMB (2-50 abogados), secundario =
  firmas contables/consultoras SMB (5-100 empleados).
- **Score Engine diseñado:** 3 capas (Autopilot → Deep Scan → Living Score), 6
  dominios NIST, 5 tiers, triple función (lead gen + underwriting + demo Lloyd's Lab).
- **3 flujos de adquisición:** Directo, Directo→Broker, Broker invita.
- **Modelo de organizaciones:** firma como org, roles owner/admin/member/viewer.
- **Onboarding de brokers:** manual (discovery call + aprobación del CEO).
- **Equipo:** Juan José (CEO/frontend), Jesús (Founder Engineer/backend), Insurance
  Advisor (por contratar).
- **Timeline:** agosto–diciembre 2026, target Lloyd's Lab Cohort 18.
- **Prioridad estratégica #1:** entrada a Lloyd's Lab.
- **Producto renombrado** de AI Professional Shield a **AI Professional Malpractice**.
- **Sección Products reconstruida** como recorrido interactivo con panel de océano en
  vídeo.
- **Wordmark oficial** sustituye al logo de texto; **favicon** configurado.
- **Menú Partners** (Producers / Platforms) añadido al navbar.
- **Decisión consciente** de mostrar precios ilustrativos sin etiqueta en el panel de
  océano — pendiente de resolver (disclaimer o retirar) antes de lanzar.
- **Dominio confirmado: arcacover.com.**
- **"Start a conversation" apunta a Calendly** (`/arcacover/discovery`) en vez del
  formulario de contacto contra Supabase que preveía el TODO. Con eso la landing ya no
  tiene ningún CTA sin acción.
- **Fondo de la página unificado:** se descarta alternar blanco/bruma; hero y cuerpo
  comparten un único lienzo iluminado (`--color-canvas` + halos). Se probó antes un
  gris plano y se rechazó por no verse premium.
- **Testimonials rediseñado** a una tarjeta grande de case study, con datos mock **solo
  de firmas legales** (salen las contables y consultoras).
- **Fondos y visuales siempre con código:** la foto de stock del fondo de testimonios
  se sustituyó por seda generada en CSS. Hoy **no queda ningún asset de terceros** en
  el proyecto, así que no hay licencias que resolver antes de lanzar.
- **Imagen de Open Graph** creada, también dibujada con código.
- **Copy revisado por el CCO y aplicado** (metadatos, hero, un paso de Products,
  pilares de "What we do", bloque de "How we operate").
- **Audiencia del texto visible: abogados.** El sitio dice "lawyers" y "your practice";
  accounting y consulting salen de la superficie aunque siguen en el ICP secundario.
- **Inventario de copy** en `docs/copy-deck.md`, a mantener cuando cambien textos.
- **Landing reordenada al arco narrativo del CCO:** herramientas → problema → riesgos →
  solución → prueba social → CTA. La cinta de coberturas se sustituye por dos cintas
  nuevas (`ToolsBelt`, `RisksBelt`); "What we do" y "How we operate" **salen de la
  landing sin borrarse** (imports comentados en `app/page.tsx`, destino Partners/About).
- **Consecuencia pendiente de la reestructura:** el sitio ya no enumera las 8 coberturas
  ni aclara que Lloyd's es una aspiración. Ambas cosas hay que recolocar antes de lanzar.
- **Componentes nuevos de la landing viven en `components/landing/`**, no en la raíz de
  `components/`. Es la primera subcarpeta; lo que se añada a la landing va ahí.
- **Repo migrado a organización GitHub** (agosto 2026): el frontend pasó de
  `jotaotonomi/arcacc` a la organización `ArcaCover` como `Arca-front`
  (`https://github.com/ArcaCover/Arca-front`). Owners: cuenta de empresa + cuenta
  personal del CEO. Claude Code corre en la nube (ya no local). Jesús tendrá su propio
  repo de backend en la misma organización.
- **Recorrido de cotización construido** (§9.2): `/quote` → `/quote/scanning` → `/score`
  → `/assessment` → `/assessment/results`, todo con datos mock. Email y dominio viajan
  por query params por toda la cadena.
- **Cuestionario de Capa 2 construido:** 10 preguntas mock con la lógica de saltos de la
  Capa 1, una pregunta a la vez, respuestas solo en memoria.
- **Página Partners construida** (§9.3): hero, 4 razones, 3 pasos, formulario de
  solicitud (sin backend) y bloque marino para plataformas. Copy del CCO, literal.
- **El footer solo funciona sobre fondo oscuro** — es un panel de cristal. Documentado
  en §9.3 para que no se reutilice a ciegas sobre claro.
- **Correo del footer corregido** a `hello@arcacover.com`, y su enlace "Partners" ya
  lleva a `/partners`.
- **Página Platforms construida** (§9.4): hero, 4 capacidades sobre marino, 3 pasos,
  3 razones y formulario de acceso a API. Copy del CCO, literal.
- **`OceanPrefooter` acepta `showCta`**: las páginas institucionales cierran con el
  footer de cristal sobre el océano, sin el bloque de CTA de la landing.
- **`PlatformsSection` borrado** de `components/partners/`: su copy vive ahora en
  `/platforms`.
- **Página Industries / Legal construida** (§9.5): primera página del menú Industries,
  tono editorial, cierre marino con CTA a `/quote`. Copy del CCO, literal.
- **`lib/industries.ts` pasa a `{label, href}`** para que el menú pueda enlazar.
- **Página Coverage construida** (§9.6): el detalle de las 8 coberturas vuelve al sitio
  en `/coverage`, con escenario narrativo por cobertura. Copy del CCO, literal. Con ella
  se cierra el pendiente de la §9 sobre dónde volvían a verse las coberturas.
- **El menú "Coverages" del navbar deja de apuntar a `#products`** y lleva a `/coverage`;
  el CTA secundario de `/industries/legal` también.
- **Los encabezados de `/coverage` pasan a una sola columna centrada:** pill, titular y
  bajada, en ese orden. La bajada salía en columna derecha en el mockup; se retiró y se
  volvió a poner debajo del titular (§9.6).
- **`/coverage` rediseñada desde mockup de Design** (§9.6): hero editorial, panel marino
  para First-Party, y **8 mini-ilustraciones animadas** que abstraen el escenario de cada
  cobertura. El escenario pasa a abrirse con hover/tap sobre un `<button>` accesible.
- **Las animaciones de `/coverage` se pausan fuera de pantalla** con `data-still`, por la
  regla de la §11: son ~46 elementos animados en una sola página.
- **El hint de `/coverage` sube a marino/70** para pasar AA (5.28:1). Única desviación
  deliberada del mockup, que lo traía en marino/55 (3.40:1).
- **El wordmark del navbar es el enlace al home** en todo el sitio. Era el ancla `#top`,
  que solo hacía algo en la landing: el resto de las páginas se quedaban sin salida. En
  la landing sigue subiendo al inicio, ahora por `onClick` (§9).
- **El `pt` de los heroes se mide contra el wordmark, no contra la barra de 64px.** El
  hero de `/coverage` venía del mockup con 100px y dejaba 22px de aire bajo el logo;
  ahora usa el `pt-32 sm:pt-40` de las demás institucionales (§9.6).
- **Las mini-tarjetas del hero de `/coverage` se centran contra la columna de texto** y
  se separan del margen ensanchando la pista del grid, no con margen, para que no se
  estrechen (§9.6).
- *(pendiente)* La etiqueta de eyebrow en oro oscuro sobre blanco no pasa AA (2.35:1).
  Afecta a Products, `WhatsHappening` y `/coverage`. Decisión de marca, no de página.
- **Capa 1 conectada de punta a punta** (septiembre 2026). Diseño en
  `docs/superpowers/specs/2026-09-21-arca-front-layer1-integration-design.md`. Ocho
  decisiones registradas ahí; las de más peso, abajo.
- **El backend de Jesús es TypeScript**, así que la premisa de lenguaje único se sostiene
  y el contrato se comparte de verdad: el frontend importa `@arca/contracts` y **valida
  en runtime** con sus esquemas zod. Con eso desaparecen los tipos de Capa 1 escritos a
  mano, que ya se habían desincronizado en tres sitios.
- **Las llamadas van directas del navegador a la API**, sin BFF en Next. Un proxy habría
  dado cookie `httpOnly`, pero todas las peticiones saldrían con las IP de Vercel y el
  límite de 10 por IP/hora se agotaría para todos los usuarios juntos. El `sessionToken`
  no es una sesión de usuario: es una capability de 24h atada a un `scanId`.
- **El tier lo dicta la API.** El frontend dejó de calcularlo para Capa 1 (§6.3).
- **`/score` se rediseñó sobre las 4 categorías de Capa 1**, no sobre los 6 dominios de
  Capa 2 (§9.2).
- **Verificación:** el frontend ya tiene `typecheck`, `lint` y `test`. No tenía ninguno.
- *(pendiente)* Modelo de datos detallado (schema).
- *(pendiente)* Proveedores externos (email transaccional, firma electrónica).
- **El Quick Scan Report en PDF lo genera la API**, con el Chromium que ya usa para
  rastrear, no una librería en el frontend (septiembre 2026). Los PDF futuros (Full
  Assessment, informe con marca del broker) deberían seguir el mismo camino.
- *(pendiente)* Librerías de charts y formularios para la plataforma.
- **`/score` y `/quote/scanning` tras el primer scan real** (noviembre 2026, §9.2): un único
  aviso de evidencia con tres casos y sin códigos internos; el PDF como botón secundario
  visible arriba; una web ilegible ya no falla el scan (flag `WEBSITE_UNAVAILABLE`, el
  cuestionario pasa a ser la acción principal); y `FAILED` significa un fallo nuestro, así que
  la pantalla pide reintentar.
- **Web ilegible = confianza baja, no alto riesgo** (2026-11-17, decisión de Jesús, DN-12 §14 en
  Arca-back; sustituye a D4): cualquier causa del sitio termina `PARTIAL`; `/score` y el PDF del
  Quick Scan sin número ni tier; el assessment puntúa solo con las respuestas (`layer1Score`
  null, flag `LAYER1_UNAVAILABLE`) y lo dice en una línea. Sin "highest-risk group" ni "manual
  review".
- **Abogados con licencia fuera de Florida** (noviembre 2026, §9.2, DN-12 §15 en Arca-back): no
  cuentan para las reglas del Florida Bar; `/score` y el PDF lo dicen en una línea a partir del
  flag `ATTORNEYS_OUTSIDE_FLORIDA`, sin cambio de contrato.
- **Sin número ni tier con muy poca evidencia** (noviembre 2026, §9.2): confianza baja y menos de
  2 de 4 categorías evaluadas → "Not enough evidence to rate" en `/score`, en el PDF del Quick
  Scan y en las tarjetas de la webapp. La web ilegible tiene su propio estado hermano.

## Isolated Layer 2 prototype — October 13, 2026

This section applies only to this isolated implementation checkout and supersedes the historical Layer 2 mock status above. The original repositories, remote branches and deployments are unchanged.

- Layer 2 uses the shared `@arca/contracts` package from a release tarball (`contracts-v0.5.0`, which also carries the debug, webapp, role-view and DN-13 contracts), as §3 describes. It was briefly `file:../Arca-back/packages/contracts`, which broke every Vercel build because only this repo is cloned there. To try unreleased contracts locally, `npm install ../Arca-back/packages/contracts --no-save`; never commit a `file:` dependency.
- `NEXT_PUBLIC_API_URL` is required in every environment. The production API fallback was removed in this fork so local testing cannot silently contact the live service.
- `/score` preloads an assessment; `/assessment` renders and saves the server's adaptive question list, with evidence, unselected suggestions, review and explicit attestation; `/assessment/results` reads the saved API result.
- ~~Business rules, the question bank and scoring are provisional demo data. The screens clearly disclose this and make no insurance offer, price, benchmark or underwriting promise.~~ Superseded in December 2026: no provisional language on customer screens (§7). The old Layer 2 mock data and inert commercial controls were removed.
- Answers save on Continue or Save change. Resume is limited to the current tab and the 24-hour scan session. No tab-close, magic-link or cross-tab recovery is implemented or promised.
- The frontend keeps only UI state; eligibility, hidden-answer invalidation, answer validation, scoring and audit behavior belong to the API.
- Full local setup, scope and verification commands: `docs/implementation/layer2-isolated-demo.md`.

### Actualización — noviembre 2026 (hallazgos del primer scan real)

Sustituye a lo que digan sobre la Capa 2 la §9.2 y la lista de pendientes de arriba.

- ~~**Un solo aviso de demo por pantalla.**~~ **Retirado en diciembre de 2026** (decisión del CEO, §7):
  `DemoNotice` y la línea de versiones del pie ya no existen, y un test falla si vuelve texto de
  provisionalidad. Lo que sigue es histórico. Vivía en el shell (`DemoNotice` en
  `components/assessment/AssessmentShell.tsx`) y es lo que cumple la §7: el banco de
  preguntas y el scoring son provisionales, los resultados son ilustrativos y nada es una
  oferta de seguro, un precio ni una decisión de suscripción. Antes la misma idea salía de
  3 a 24 veces por pantalla. **Al añadir texto a la Capa 2, no repetir "demo",
  "provisional" ni "illustrative"**: un test cuenta el aviso en cada pantalla y falla si
  aparece otro. **Las preguntas y el repaso no muestran la versión del banco**; los
  resultados la dan en una sola línea pequeña del pie, solo con el número y sin la palabra
  "demo" ("Question bank 0.1.0 · Scoring model 0.1.0", `components/assessment/result-meta.ts`).
  Los identificadores completos siguen en el PDF y en el panel State. El fundador pidió menos
  mensajes en pantalla: no añadir líneas de versión ni de "demo" fuera del aviso.
- **La API ya solo repite el aviso en la ayuda de las preguntas de seguimiento.** La
  tarjeta de pregunta recorta esa frase repetida (solo esa; el resto de la ayuda se conserva).
  El detalle de cada paso del plan ya llega como "Next step: X." desde el back (commit
  `dd8e9fe` de Arca-back, DN-12 §6.3); `nextStep()` en los resultados sigue para los planes
  guardados antes de ese cambio y no hace nada con los nuevos.
- **Los controles de PDF ya no están retirados.** `/assessment/results` lleva el botón
  "Download report (PDF)" en la tarjeta superior: desde sm junto al texto, a la derecha del
  score; en un móvil justo debajo de la insignia del tier y antes del texto, y la columna
  lateral oculta su descripción, para que el botón quepa en la primera pantalla como en
  `/score`. Medido en Chromium contra el stack mock: a 390×844 el botón ocupa y 672-714
  (antes ~910, fuera de pantalla) y a 1280×900 y 463-505; `npm run test:browser:assessment`
  falla si en 390×844 se sale de la primera pantalla. El PDF lo genera la API
  (`GET /assessment/:assessmentId/report.pdf`, con el token del scan), como el Quick Scan
  Report de `/score`, y solo se puede descargar durante la sesión de 24 horas. Los
  controles comerciales (comprar, cotizar, broker) siguen fuera.
- **"Notes for review" ya no imprime flags internos.** Solo redacta los flags de la lista
  de `components/assessment/result-notes.ts`; un flag que no esté ahí no se muestra. Un
  flag nuevo del back queda invisible hasta que se añada a esa lista con su frase. Una
  fuente que no respondió (`INCOMPLETE_SOURCES`) y una evidencia escasa con todas las fuentes
  respondiendo (`INCOMPLETE_EVIDENCE`/`INSUFFICIENT_EVIDENCE`, el perfil `minimal`) tienen
  frases distintas y solo sale una, para cuadrar con `/score`.
- **Web ilegible.** Si el resultado trae el flag `LAYER1_UNAVAILABLE` (la API lo pone cuando la
  Capa 1 traía `WEBSITE_UNAVAILABLE`), el score combinado es solo el de las respuestas,
  "Public evidence · Layer 1" dice "Not scored" y la línea bajo el titular es "Based only on your
  answers; no public evidence could be verified (low confidence)." (`ANSWERS_ONLY_LINE` en
  `components/assessment/result-notes.ts`). Ya no hay aviso aparte, ni grupo de mayor riesgo ni
  revisión manual (DN-12 §14 en Arca-back, que sustituye a D4). El PDF de la Capa 2 imprime la
  misma línea en tercera persona ("the firm's answers").
- **La fecha del pie va en la zona horaria del visitante** ("Completed Nov 9, 2026" para
  quien termina a las 21:30 en Florida), no en UTC. El resultado se carga en el cliente
  después de montar la página, así que no hay desajuste de hidratación.
- Todo el copy de estas pantallas está en `docs/copy-deck.md` §11.

### Actualización — noviembre 2026 (registro en live-debug)

Decisión del fundador tras su primer scan real: al terminar la Capa 2 en `live-debug` no
había botón para registrarse, porque la webapp privada (cuentas, organizaciones, cobro:
DN-10 y DN-11 en Arca-back) solo existía en `mock`. Revierte para ese modo lo que decía
DN-10 §10.

- **En `live-debug` la webapp funciona, simulada.** `/assessment/results` muestra "Keep
  these results" y funcionan `/app/signup`, `/app/login`, `/app/billing` y el checkout
  simulado, igual que en `mock`. Los scans y los assessments son reales (APIs reales y la
  base compartida con producción); **las cuentas, las organizaciones y el cobro viven en la
  memoria de la API** y se pierden cuando se reinicia. Guardar un scan no escribe nada en
  Supabase.
- **Se dice en pantalla (§7).** Donde alguien se registra, entra o paga en `live-debug`
  sale una sola línea: la cuenta y el pago son simulados, están en memoria durante esta
  sesión de depuración y se reinician con la API. El texto vive en `lib/debug/bridge.ts` y
  lo pinta `components/app/SimulationNotice.tsx`. La franja de `live-debug` ya no dice que
  todo es real: "LIVE DEBUG · real scans · simulated accounts & billing".
- **Por qué la franja cambió pese a D8** (D8 pedía dejarla como estaba; D7, que lo simulado
  se dijera con claridad). Decir "real APIs & real database" a secas habría llamado reales a
  la cuenta y al cobro simulados, así que manda D7. La primera versión larga ("real APIs &
  real database for scans · simulated accounts & billing", 80 caracteres) partía en dos o tres
  líneas en un móvil y tapaba la cabecera de `/app`, que reserva exactamente 1.5rem (`pt-6`)
  para una línea. La actual cabe en una: medida en Chromium a 390×844 sobre `/app/login` (stack
  mock, con el texto de `live-debug` puesto en la franja), la franja mide 24px y termina justo donde empieza la cabecera; por debajo de sm el texto baja a
  11px y el padding a `px-2` (la etiqueta ocupa ~278px de los ~316 que deja el botón State).
  Un test de `ModeBanner` impide alargarla. El detalle (memoria de la API, se reinicia) queda
  en la línea de `SimulationNotice`.
- **Sigue solo en `mock`:** la organización de demo sembrada, los botones "Sign in as
  <rol>" y el interruptor "Show forbidden actions" del panel de depuración, y la casilla de
  platform admin del login. El back responde 404 a la siembra en `live-debug`.
- **Producción no cambia.** No hay botón de registro, el login dice que todavía no está
  disponible, el checkout simulado es un 404 y la API responde 501 a la webapp. El botón de
  registro real llega con Supabase Auth y Stripe (pendiente; §3 sigue diciendo "no
  conectado").
- **Regla para tocar estas puertas:** cada una compara `process.env.NEXT_PUBLIC_ARCA_MODE`
  con un literal (`=== "mock" || === "live-debug"`) en el sitio, sin pasar por una
  constante ni una función compartida. Así el build de producción elimina el código, y
  `scripts/check-no-debug.mjs` lo comprueba. Un texto nuevo que solo deba existir en los
  modos de depuración se añade también a los marcadores de `scripts/debug-leaks.mjs`.
- Detalle y tabla por modo: `docs/implementation/webapp.md` y
  `docs/implementation/arca-modes.md`.

### Actualización — noviembre 2026 (cuentas reales con Supabase Auth, DN-13 T9 y T11)

Rama `feat/real-accounts` (desde `feat/unreachable-website-layer2`). Detalle, pruebas y recorrido de navegador en
`docs/implementation/real-accounts.md`; diseño en DN-13 de Arca-back. Sustituye lo que dice arriba de "producción no
cambia" en cuanto se enciende la variable.

- **Interruptor `NEXT_PUBLIC_WEBAPP_ENABLED`** (`true`/`false`, se escribe como literal en el build igual que el modo;
  otro valor para el build, y `true` en `mock` también). Con `true`, `production` y `live-debug` inician sesión con
  Supabase Auth (`realAccounts()` en `lib/app/accounts.ts`). Sin ella todo sigue como antes: `mock` y `live-debug`
  simulados, `production` sin webapp. El back tiene que estar igual (`WEBAPP_ENABLED=true` en producción,
  `WEBAPP_PROVIDERS=real` en live-debug); desde T19 la franja de depuración lo comprueba y dice `ACCOUNTS MISMATCH` si no coinciden. Orden de encendido: primero el back,
  después la variable en Vercel, solo en Production (nunca en Preview).
- **Variables públicas:** `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (sustituye a la anon key, que
  ya no se lee). Ninguna de servidor. **`npm run build` falla en cualquier modo si el bundle lleva una clave secreta** de
  Supabase o Stripe, o un secreto de webhook.
- **Entrar:** código de 6 dígitos por email en la misma pestaña. El login dice lo mismo exista o no la cuenta. El alta solo
  nace de un reclamo ("Save your results") o de una invitación: el back crea el usuario (`POST /auth/enroll`, una vez por
  flujo) y el email sale bloqueado. El enlace del correo lleva a `/app/auth/confirm`, que **no hace nada hasta pulsar el
  botón** (los filtros de correo de los despachos abren los enlaces) y solo sigue rutas `/app/...`.
- **Sesión:** la del cliente de Supabase, en cookies que él refresca; cada llamada a la API lleva su `access_token` como
  Bearer, leído justo antes. Cerrar sesión es `scope: 'local'` y olvida la organización y el reclamo.
- **"Delete my account"** en Settings, para todos los roles y en todos los modos (`DELETE /me`). El único owner recibe un 409
  explicado; un 503 se reintenta con el mismo botón.
- **Contratos:** `EnrollRequest`/`EnrollResponse` vienen de 0.5.0; `lib/app/enroll-contract.ts` solo los reexporta.
  **Nunca** una dependencia `file:`.
- **Regla de las puertas de depuración:** sigue igual (literal en el sitio). `realAccounts()` no es una puerta de
  depuración: es código de producción. Ningún comentario de un módulo de producción puede nombrar las rutas de depuración
  del back: el chequeo de fugas lee los source maps (pasó en `lib/app/accounts.ts`).

### Actualización — noviembre 2026 (pre-checkout con Stripe incrustado, DN-13 §19)

Detalle en `docs/implementation/real-accounts.md` y copy en `docs/copy-deck.md` §11 y §12.

- **El alta es un pre-checkout de cinco pasos** en `/app/signup`: You, Your firm, Plan, Verify email, Payment. Nada se escribe
  antes del código: los pasos 1–3 quedan en la pestaña (`sessionStorage`); con el código, `POST /orgs` crea la organización con
  el perfil del despacho y se abre el pago. El perfil va a Stripe (nombre, email, teléfono, dirección y el EIN como `us_ein`), así
  que Checkout no pide nada dos veces.
- **Stripe incrustado** solo con cuentas reales (`@stripe/stripe-js/pure`: Stripe.js no se carga en los modos simulados, que
  siguen con el checkout simulado). Variable pública nueva: `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_`). El chequeo de secretos
  del build deja pasar `pk_` y `sb_publishable_`.
- **Abandonar en el pago no pierde nada**: la cuenta y la organización existen, y `/app/billing` abre el mismo Checkout
  incrustado. `/app/billing/return` sincroniza la sesión y espera al webhook.
- **Pantallas de entrada** (`FunnelFrame`): el lenguaje del embudo, con orbe y titular a la izquierda, en el alta, el login y la
  invitación. El código son seis casillas (pegar, autocompletar, Backspace, verificación al sexto dígito, reenvío a los 30 s).
- **"Keep these results"** es ahora el momento de conversión: nombre del despacho, puntuación, tier, pasos del plan, ventajas que
  la app cumple hoy y el precio leído de la API. Gold solo en "Activate your account".
- **Contratos**: las formas nuevas vienen de 0.5.0; `lib/app/checkout-contract.ts` solo las reexporta.

## Branch `dev` and the demo mode (November 2026)

`dev` (called `Dev` until 2026-11-25, when the repository kept only `main`, `staging` and `dev`) is the founder's long-lived branch for UI/UX work: it never touches production and never needs real data. Its
Vercel preview builds in **`demo`** mode on its own (no variable to set): every API call is answered in the browser from
a recording of the mock back, so the whole product can be clicked through with no back at all — quote → scanning →
Pre-Score (PDF included) → assessment → results → checkout → policy issued, and every `/app` page.

- **Where it lives:** `lib/demo/replay.ts` (the stand-in for the API, hooked into `apiSend` in `lib/api/client.ts`),
  `lib/demo/recording.json` (308 recorded exchanges, the purchase of the policy included) and `components/debug/DemoBar.tsx` (a floating pill at the bottom
  centre with "View as" — Visitor, Owner, Admin, Member, Viewer, ARCA admin — and "Start over"). It is a pill and not a
  strip at the top on purpose: a strip would sit over the navbar of the pages being redesigned.
- **How it replays:** the recording is read in chapters split by each write, so pages show the right state whatever order
  they are visited in. Any email and any website work; the answers are always the recorded firm ("Robust Law", Pre-Score
  82). A write the recording does not know (inviting someone, editing an action) answers "Not available in the demo:
  nothing is saved here". It is for looking at the UX, not for testing business logic.
- **Mode rules (`lib/arca-mode.ts`, mirrored in `scripts/check-no-debug.mjs`):** `demo` is the default only for a Vercel
  *preview* of the branch named `dev`; an explicit `NEXT_PUBLIC_ARCA_MODE` wins over it. `demo` refuses to build for
  Vercel production. The replay is loaded behind literal comparisons, so a production build carries none of it —
  verified with `npm run build` (0 leaks, no demo chunk). Merging `dev` into `main` is therefore safe.
- **Locally, with no back:** `npm run dev:demo`.
- **Debug strip in the demo (2026-11-27, Jesús's request):** besides the pill, `components/debug/DemoDebugRoot.tsx` shows the
  debug strip at the top ("DEMO · recorded answers · nothing is saved", State button). It **folds** into a small "Debug" tab
  at the top right, and the browser remembers it, so it does not have to sit over the navbar of the pages being redesigned.
  The State panel works from the recording: the page's published state, **Jump to** (Quote, Score, Assessment, Results,
  App), the **recorded scenarios** (the five fault presets and six mock firms, scanned once each by the recorder; since
  2026-11-29 every scenario with a result also replays its own assessment and results, each in chapters of its own that
  leave the story where it was, and sign-up continues as the demo firm) and Auto-answer with the recorded answers. Any other website replays the demo
  firm. A reload mid-assessment now shows the answers saved so far.
- **When the back changes, record again:** run the mock stack (`npm run stack -- mock` in Arca-back), then
  `npm run demo:record` here, and commit the new `recording.json`. The recorder resets the back's limits, walks the
  funnel and every role, and needs the Playwright that Arca-back installs (as the other browser scripts do).

### Actualización — 27 de noviembre de 2026 (Capa 2, banco 4.0)

Sustituye lo que digan sobre la Capa 2 las secciones de arriba. Diseño y decisiones: DN-14 en Arca-back
(`docs/design-notes/DN-14-capa2-banco-4.md`). Instala `@arca/contracts` 0.6.0; hasta su release final, la pre-release
`contracts-v0.6.0-dev.1`.

- **El cuestionario es el banco 4.0 del founder**: primero qué herramientas usa la firma y para qué (G1, G2), que la
  clasifican en un perfil P0–P4. Nunca pregunta "¿usan IA?". Son como mucho 10 preguntas y la selección la hace la API;
  el front solo pinta `view.questions`, que crecen al responder G1 y G2. Hay una pregunta abierta (`type: "text"`) que
  nunca puntúa.
- **El resultado (`isUnderwritingResult`)**: un score 0–100 en tres categorías (AI & Data Governance 40, Professional
  Standing 35, Firm Maturity 25), la confianza (alta, media o baja) y un desenlace. Hay tres desenlaces:
  - una cotización indicativa, con selector de límite y hasta 3 condiciones;
  - una agenda con underwriter, con el enlace y **sin ninguna cifra**;
  - un rechazo, con enlace y sin cifras.

  Lo pinta `components/assessment/UnderwritingOutcome.tsx`. Las primas las calcula la API para cada límite y el front
  solo cambia entre ellas.
- **Los resultados anteriores** (6 dominios) siguen leyéndose igual: `/assessment/results`, las tarjetas de la webapp y
  la página de análisis aceptan los dos tipos.
- ~~**El aviso único** de la Capa 2 dice ahora "Provisional assessment…"~~ Retirado en diciembre de 2026 (§7): la
  cotización es en firme y no hay aviso. `/score` sigue sin mencionar precios: una prueba lo exige.
- **`/score`**: la Capa 1 puntúa 40/35/25 y Reputation sale del total; viaja como contexto en `reputationContext`.
- **El plan de acción** incluye todas las respuestas que perdieron puntos. Si el paso no sube el score, porque la evidencia
  pública ya llena la categoría, no se muestra la insignia "+0".
- **Las acciones nuevas** de la webapp se asignan a las tres categorías (`ACTION_DOMAINS`).
- **Número exacto de abogados** (2 de diciembre de 2026, config 1.2.0 y contratos 0.6.2): la Capa 2 pregunta la B1 de la skill
  ("How many actively licensed attorneys…", un número de 1 a 500, sin puntos, con la cifra de la web como sugerencia) y la prima
  se calcula con ese número. El alta pide "Licensed attorneys at the firm" (número, 1 a 500) en vez de rangos, y viene rellena con
  el número con el que se calculó la cotización (`seedFromClaim`, desde contracts 0.7.0 junto con el `prefill` del reclamo), salvo que fuera supuesto.

## Alineación con el CLAUDE.md del back — diciembre 2026

Sustituye lo que digan arriba sobre scoring, compra y Capa 3 donde se contradigan. El back tiene su propio CLAUDE.md;
donde se solapan, los dos dicen lo mismo.

### Scoring

- **Capa 1** puntúa tres categorías: AI and Data Governance 40, Professional Standing 35, Firm Maturity 25. Reputation
  salió del total y viaja como contexto en `reputationContext`.
- **Capa 2** arranca con un gate de 2 preguntas (G1 herramientas, G2 tareas autónomas) que clasifica a la firma en un
  perfil P0–P4. Tope duro de 10 preguntas.
- **La exposición (tamaño + área) no mueve el score**: mueve el umbral para bindear sin humano. E1 pide 70, E2 78, E3 85,
  E4 nunca.
- **El tier es solo display.** Nunca razonar desde el tier.
- **Tres salidas:** `quote`, `schedule` (sin ningún número de precio en ninguna parte) y `declined`.

### El flujo de compra

```
/assessment/results (quote) → cuenta y organización → /checkout
   → Stripe Checkout → el cliente paga
   → webhook → se emite la póliza → confirmación → /app (Capa 3)
```

- Se exige cuenta y organización **antes** del checkout. No se emite una póliza a un anónimo.
- La póliza se emite cuando el webhook confirma el pago, no al hacer clic.
- **Tener una póliza vigente da acceso a Capa 3.** Comprar la póliza no activa una suscripción a la plataforma: son dos
  cosas distintas.
- `BINDING_ENABLED` está en `true` en los tres entornos, producción incluida. La demo de Lloyd's Lab corre en
  **arcacover.com**.
- **Construido (Prompt 22, contracts 0.7.0-dev.1):**
  - La tarjeta "Your quote" de `/assessment/results` enseña "How you pay" y "Get coverage" solo si el límite trae
    `paymentOptions` y existe la webapp. Sin `paymentOptions`, la pantalla queda como antes. Con el CTA de compra a la
    vista, "Keep these results" no sale.
  - `/checkout?scan&a&limit&pay` comprueba la elección contra el resultado guardado y llama a
    `POST /assessment/:id/policy` con el token del scan. Después redirige con `window.location` al `checkoutUrl` de
    Stripe, sin SDK. La elección se guarda también en la pestaña (`lib/checkout.ts`), para que el `cancel_url` de Stripe
    vuelva a `/checkout` sin parámetros y sin error.
  - Errores: 409 `policy_exists` → confirmación; `pre_checkout_required` → reclamo y alta de 3 pasos (You, Your firm,
    Verify email; sin plan ni pago de suscripción), que vuelve a `/checkout`; 400 → mensaje y vuelta a resultados;
    401 → `/quote?expired=1`; red → reintento conservando la elección.
  - `/checkout/confirmation` lee `GET /assessment/:id/policy` cada segundo durante 15 intentos. Pendiente pasado el
    tope dice "We're processing your policy.", que no es un error. El cierre lleva a `/app/coverage`.
  - Nunca se dice "paid", "received" ni "thank you for your payment"; un test lo comprueba.

### El PDF no es una póliza

El reporte descargable de Capa 1 y 2 es una **evaluación compartible**: un broker se la manda a un cliente, un socio la
reenvía al equipo. Sin cláusulas, sin condiciones de cobertura, sin nada contractual. El contrato vive en Capa 3 y solo
existe después de la compra.

### Capa 3 — estado real

`/app` está construida para cuentas, organizaciones, análisis, plan de acción, miembros, la suscripción y **las pólizas**
(Prompt 24, contracts 0.7.0):

- **`/app/coverage`, la tarjeta "Coverage" del Overview y `/app/documents` leen `GET /orgs/:id/policies`** con la sesión de
  la organización (`useOrgPolicies`, `lib/app/use-org-policies.ts`), así que la póliza se ve igual desde otra pestaña, otro
  dispositivo u otro día. La ruta no exige acceso pagado: la tarjeta de póliza va **fuera** del `SampleGate`, y una póliza
  vencida se sigue viendo ("Your policy has ended" / "Ended"). Sin pólizas, las pantallas quedan como antes.
- **Vigencia:** desde `effectiveFrom` hasta `effectiveTo` sin incluirlo, con el día en America/New_York, la misma regla que el
  back usa para dar acceso (`lib/app/policies.ts`). Se muestra la vigente o, si no hay, la más reciente.
- **Comprar con sesión iniciada no crea otra organización.** Si `/checkout` recibe `pre_checkout_required` y hay sesión con el
  email del scan y una organización donde el rol puede `analysis.create`, adjunta el análisis a esa organización
  (`POST /orgs/:id/analyses`) y abre el pago. El pre-checkout de 3 pasos queda para quien no tiene cuenta (o entra con otro
  email, o con un rol que no adjunta). El back exige acceso pagado para adjuntar: una organización sin plan ni póliza vigente
  recibe 402 y la pantalla la manda a Billing.
- **Declaración de póliza en PDF** (`components/app/PolicyDeclaration.tsx`): se genera **en el navegador** con
  `@react-pdf/renderer`, cargado solo al descargar. Decisión del fundador (Prompt 24); el Quick Scan y el informe de Capa 2
  siguen saliendo de la API. Lleva solo wordmark, número, asegurado, límite por reclamo, prima, plan de pago y vigencia: **sin
  cláusulas ni condiciones** hasta que haya carrier. Colores leídos de los tokens de `globals.css` al generar (custom
  properties, que el navegador devuelve tal como se declaran); fuentes Space Grotesk y Mulish (OFL) en `public/fonts/` como
  WOFF. El wordmark exporta sus rellenos y trazos (`WORDMARK_FILLS`, `WORDMARK_STROKES`) para que el PDF dibuje la misma marca.
- **`overrides` de `@react-pdf/font` a 4.1.2** en `package.json`: con 4.9.0 se resolvía font 4.2.0, que trae otro pdfkit y
  rompe el PDF en el navegador ("Helvetica is not registered"). Quitar el override solo al subir el renderer a una versión que
  use el mismo pdfkit que su font, y comprobar la descarga en un navegador real.

Sin sesión, `/app` manda al login; con una organización sin suscripción ni póliza vigente, la API responde 402 en las rutas de
pago y la pantalla manda a `/app/billing`. **Decidido (2026-12-03):** la confirmación de compra lleva a **`/app/coverage`**.
**En el alta, la razón social ("Firm legal name") es el nombre de la organización**: no se añade otro campo.

## Protocolo entre sesiones

Las sesiones de Claude Code se agotan y mueren. Para no perder el hilo:

**Al empezar:** leer este archivo y `docs/ESTADO.md`. No re-explorar lo que ya está acá.

**Al terminar una tarea, o cuando la sesión se esté quedando sin espacio:** actualizar `docs/ESTADO.md` con, en pocas
líneas:
- En qué rama y PR está el trabajo
- Qué quedó hecho y qué quedó a medias
- Qué decisiones se tomaron que no están en este archivo
- Qué hace falta de una persona (tags, migraciones, decisiones de producto)

Si una decisión es permanente, va en **este** archivo, no en `ESTADO.md`.

## Disciplina de contexto

Cada token gastado acorta la sesión. Entonces:

- **Reportes cortos.** Lo que se hizo, lo que falta, lo que necesita decisión. Sin narrar el camino.
- **Terminar cada reporte con "lo que necesito de ti"**, separado del resto. Si no hace falta nada, decirlo en una línea.
- **No volver a leer archivos que ya están resumidos acá.**
- **No pegar salidas largas de tests.** El resultado y los fallos, nada más.
- **Una tarea por sesión** cuando se pueda.
