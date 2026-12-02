# Brangus Campestre — Home (I1)

Pierna: cimientos del sitio + página de inicio con las dos conversiones (ir al local, reservar por WhatsApp). Riesgo: none — proyecto nuevo, sin datos almacenados, sin contratos consumidos, sin dominio ni cuentas de terceros; el único deploy previsto es local.

## Specs

**S1 · Stack y entrega.** Astro con versión exacta pinneada (sin `^` ni `~`) y `package-lock.json` commiteado; salida 100 % estática en `dist/`; cero JavaScript de terceros en el navegador. `netlify.toml` commiteado con `command = "npm run build"` y `publish = "dist"`. Node ≥ 20.

**S2 · Identidad de marca y desambiguación.** El nombre visible es siempre «Brangus Campestre», y el `title` de cada página incluye «Villavicencio» para distinguirlo de los otros negocios «Brangus» de la ciudad. En ningún texto del sitio aparece «Brangus The Steak Place» ni «Brangus» a secas como nombre de marca, ni se usa como `alternateName`. La prohibición aplica al nombre de marca: los nombres de platos que la carta escribe con la palabra («Hamburguesa Brangus», «Lomito Brangus») se usan tal cual figuran en `docs/carta-brangus.md`.

**S3 · Un solo origen de datos de negocio.** `src/data/restaurante.json` contiene nombre, dirección, teléfono, WhatsApp, Instagram, coordenadas, ciudad y los tres bloques de horario. Ninguna plantilla, componente o texto escribe un teléfono, una dirección o un horario literal: todo se lee de ese archivo. La dirección se guarda como `Calle 1, Anillo Vial` + `Villavicencio` + `Meta` + `Colombia`; la referencia «al lado del barrio Bosques de Rosa Blanca» va en un campo aparte, puede mostrarse como ayuda de orientación y **nunca** entra en el JSON-LD ni se presenta como dirección. En el mismo archivo vive la URL de Google Maps que consumen el enlace «Cómo llegar» y `hasMap`.

**S4 · Reservas por WhatsApp.** Todo enlace de reserva apunta a `https://wa.me/573114951089` con el texto prellenado «Hola, quiero reservar una mesa en Brangus Campestre.». El enlace funciona sin JavaScript. No existe ningún formulario que envíe datos a un servidor y no se guarda ningún dato personal. **El formulario que arma el mensaje con nombre, fecha, hora y personas no se entrega en I1**: llega con `/reservas` (I3), y ningún componente de I1 lo anticipa.

**S5 · CTA primario del home.** En el primer bloque hay **un solo** botón con fondo del color de acción `#1B7A4B`; cualquier otro botón del mismo bloque es de contorno. Mientras `/carta` no exista en el build, ese botón único es «Reservar por WhatsApp» y apunta a `https://wa.me/573114951089`; no hay ningún enlace a `/carta`. Cuando `/carta` exista, el primario pasa a «Ver la carta y precios» y la reserva queda de contorno.

**S6 · Estado del servicio como función pura.** Existe `estadoDeApertura(fecha, horarios)` en `src/lib/estado.ts`, sin acceso a `Date.now()` en su interior, que evalúa en `America/Bogota` y devuelve `{ estado: 'abierto' | 'cerrado' | 'desconocido', texto: string | null }`. La tabla de casos es obligatoria y exacta:

| Instante (UTC) | Bogotá | Texto esperado |
| --- | --- | --- |
| 2026-11-27T18:00:00Z | viernes 13:00 | «Abierto ahora · cierra a las 11:00 p. m.» |
| 2026-11-28T04:30:00Z | viernes 23:30 | «Cerrado · abre mañana a las 11:30 a. m.» |
| 2026-11-29T03:59:00Z | sábado 22:59 | «Abierto ahora · cierra a las 11:00 p. m.» |
| 2026-11-30T02:00:00Z | domingo 21:00 | «Cerrado · abre mañana a las 11:30 a. m.» |
| 2026-11-30T14:00:00Z | lunes 09:00 | «Cerrado · abre hoy a las 11:30 a. m.» |
| 2026-12-01T00:00:00Z | lunes 19:00 | «Abierto ahora · cierra a las 10:00 p. m.» |

Bordes: la apertura es inclusiva y el cierre exclusivo (a las 22:00 exactas ya está cerrado). Si el día de hoy no tiene horario configurado, la función devuelve `estado: 'desconocido'` y `texto: null`, y el componente **no muestra estado** — nunca muestra «Cerrado» por falta de dato. Lo mismo si falta el horario de la próxima apertura: sin dato, sin texto.

**S7 · El estado no se publica.** El texto del estado no existe en el HTML entregado **como contenido**: se verifica sobre los nodos de texto de `dist/index.html` excluyendo el contenido de `<script>`. El literal puede aparecer dentro del script que lo compone; lo que no puede aparecer es un estado visible en el marcado ni en el JSON-LD. El badge nace con `hidden` y sólo JavaScript lo muestra. Con JavaScript desactivado se ve la tabla de horarios completa.

**S8 · Horario visible y advertencia.** Se muestran los tres bloques con los textos «Lunes a jueves» / «11:30 a. m. – 10:00 p. m.», «Viernes y sábado» / «11:30 a. m. – 11:00 p. m.» y «Domingo» / «11:30 a. m. – 8:00 p. m.», más la línea «Festivos y cierres especiales se confirman por WhatsApp antes de venir.» La tabla es además el único lugar donde se publican los tres bloques: es contenido estático, verdadero en todo momento y no depende de JavaScript.

**S9 · Precios y fecha de vigencia.** Cada plato renderizado muestra su precio con formato colombiano de miles: «$155.000», «$76.000», «$57.000», «$38.000». El build falla si un plato de `src/data/destacados.json` no tiene `precio` numérico mayor que cero, **y un test falla si el nombre o el monto de cualquiera de los cuatro destacados no coincide exactamente con `docs/carta-brangus.md`**: Tomahawk 155000, Rib eye 76000, Churrasco 57000, Brangus 38000. En el home se lee «Precios de la carta recibida en noviembre de 2026.», que se revalida antes de publicar.

**S10 · Contenido en build, sin fetch.** Todo el contenido se resuelve en el build. La página no hace ninguna petición de datos en el cliente: cero `fetch`, cero `XMLHttpRequest`, cero hidratación de contenido editorial. **Única excepción declarada:** el texto del estado de apertura, derivado localmente de los horarios que ya están en el HTML, sin ninguna petición.

**S11 · Tipografía autoalojada.** Fraunces (titulares) e Inter (texto), servidas desde `src/assets/fonts/` como `.woff2` subseteados a español, con `font-display: optional` y las dos precargadas con `<link rel="preload" as="font" crossorigin>`. Sin Google Fonts ni CDN en runtime. Peso total de fuentes en la primera carga ≤ 110 KB. `optional` reemplaza al `swap` original de este spec: con swap, la fuente que llega tarde reflowa el texto y el CLS medido llegó a 0,209 en `/preguntas-frecuentes`; con optional no hay intercambio posterior al primer pintado y el CLS quedó en 0 en las seis rutas.

**S12 · Dirección visual A.** Carbón `#100E0C`, crema `#F7F2EA`, brasa `#D06B36`, acción `#1B7A4B`. Los valores viven en un único archivo de tokens y ningún componente escribe un color literal.

**S13 · Movimiento.** Cero bytes de librerías de movimiento. Los únicos efectos son transiciones de CSS para cambios de estado (color, borde, foco) y un `IntersectionObserver` propio, minificado, de menos de 1 KB sin comprimir, contado dentro de S22. Ese observer se usa **sólo** para el revelado de los destacados, sin escalonado. No se anima nada más: ni el hero, ni las fotos, ni el indicador de estado. Bajo `prefers-reduced-motion: reduce` no hay transición, animación ni transformación, y todo el contenido es visible de entrada.

**S14 · Accesibilidad.** Contraste AA en todo texto, foco visible en todo elemento interactivo, un solo `<h1>`, landmarks (`header`, `nav`, `main`, `footer`) y enlace «Saltar al contenido». Con teclado y con lector de pantalla se llega a las acciones que existen en I1: **reservar por WhatsApp, llamar y abrir el mapa**. «Ver la carta» se verifica cuando `/carta` exista. Ningún texto informativo dentro de una imagen.

**S15 · Imágenes.** Cada `<img>` declara `width` y `height` reales y un `alt` en español que describe lo que se ve. Ninguna foto se presenta como un plato específico: la correspondencia plato-foto está pendiente de confirmación.

**S16 · SEO, AEO y GEO.** `title` y `description` únicos; `<html lang="es">`; un JSON-LD `Restaurant` con `name` «Brangus Campestre», `telephone` «+573114951089», `address`, `geo` (4.1162841, -73.6263665), `openingHoursSpecification` de los tres bloques, `sameAs` con Instagram y `servesCuisine` «Carnes a la parrilla». **Sin `priceRange`**: no hay fuente autorizada para ese valor. Sin `hasMenu` ni `menu` hasta que `/carta` exista en el build. Incluye `hasMap` con la URL canónica de la ficha: `https://maps.app.goo.gl/e48mvpfaUB3m2mVSA`. En I1 el trabajo de AEO se limita a tres piezas: un `<h1>` que nombra producto y ciudad, un párrafo de respuesta directa en el hero y la tabla de horarios con encabezado. No hay bloque de preguntas y respuestas.

**S17 · Rastreo permitido.** `robots.txt` permite explícitamente `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended` y apunta al sitemap. `sitemap.xml` se genera en el build con **origen explícitamente de prueba** (`https://branguscampestre.test`) hasta que exista dominio; la validación con origen público queda bloqueada y anotada. Ninguna de estas directivas se presenta como prueba de rastreo, posicionamiento ni recomendación de un buscador o un asistente.

**S18 · Navegación honesta.** Todo enlace interno se comprueba contra las rutas que existen en `dist/`: ninguno devuelve 404. Los enlaces externos se auditan por separado —destino, respuesta y redirección al momento del chequeo— y una falla externa se reporta como tal, nunca como ruta faltante del build.

**S19 · Sin analítica ni terceros.** Cero analítica, cero cookies de terceros, cero iframes cargados automáticamente. El mapa se resuelve con un enlace a Google Maps; si más adelante se incrusta, se carga sólo tras un toque explícito.

**S20 · Prohibido inventar.** Ningún dato de negocio (precio, horario, dirección, teléfono, capacidad de eventos, parqueadero, medios de pago) puede aparecer si no está en `restaurante.json` o `destacados.json`. Lo que falte se reporta como bloqueo, no se completa.

**S21 · Alcance negativo.** No entran en I1: `/carta`, `/reservas`, `/eventos`, `/el-lugar`, `/contacto`, `/preguntas-frecuentes`, formularios con backend, CMS, analítica, multi-idioma, blog, carrito, pagos y publicación en un dominio real.

**S22 · Presupuesto de peso.** Rubros medidos en la primera carga con caché frío y en bytes sin comprimir: HTML + CSS + fuentes ≤ 200 KB; JavaScript propio ≤ 3 KB, incluido el inline; imágenes del primer pantallazo ≤ 150 KB. LCP por debajo de 2,5 s medido con Lighthouse en su perfil móvil por defecto (CPU 4× ralentizada, red 4G simulada), reportando el protocolo junto al número; una medición hecha de otra forma se reporta indicando el método. El rubro de imágenes se mide sobre **el archivo que el navegador descarga**, es decir el mayor candidato emitido del `srcset`, y nunca sobre la suma de todos los candidatos: sumarlos cuenta archivos que ningún navegador pide.

**S23 · Primer pantallazo.** En un viewport de 390 × 844 px, con JavaScript habilitado y el estado ya resuelto, se ven sin hacer scroll: el nombre de la marca, el estado con la hora de cierre de hoy, la dirección completa y el CTA primario. Con JavaScript desactivado se ven sin scroll la marca, la dirección y el CTA primario; el horario completo está en la misma página, a un scroll. Se verifica con captura a ese viewport y se reporta junto al resto.

**S24 · Foto de portada.** El primer bloque publica **una** foto de producto, derivada del material del cliente con una caja de recorte declarada en `src/assets/fotos/inventario.json`, servida en AVIF y WebP con `srcset` y `sizes="100vw"`, `loading="eager"`, `fetchpriority="high"`, y `width`/`height` reales. Su `alt` describe lo que se ve y **no nombra un plato de la carta**. El mayor candidato emitido pesa ≤ 150 KB. El resto de las fotos del sitio siguen diferidas y viven en «El lugar».

## Supuestos

- `[confirmado]` Tipografía base **Fraunces**; Inter como texto.
- `[confirmado]` Movimiento **sutil** (CSS + IntersectionObserver), sin cinemático.
- `[decisión]` El movimiento queda **más chico que en el artboard**: sólo revelado de los destacados. Sin zoom de hero, sin parallax, sin pulso del estado y sin elevación de botones. El artboard es referencia visual, no comportamiento a copiar.
- `[decisión]` Sin `priceRange` en el JSON-LD: «$$$» era una invención. Se agrega sólo con un valor autorizado.
- `[decisión]` Origen de prueba `https://branguscampestre.test` para el sitemap hasta que exista dominio.
- `[confirmado]` Dirección visual **A · Parrilla editorial**, con el bloque «El lugar» del artboard B.
- `[confirmado]` Ciudad **Villavicencio, Meta**. Instagram `@brangusrestaurante`.
- `[confirmado]` Dirección oficial según la ficha de Google: **«Calle 1, Anillo Vial, Villavicencio, Meta»**.
- `[confirmado]` Es la **misma empresa** que «Brangus The Steak Place». La marca hacia adelante es Brangus Campestre y el nombre anterior no se menciona ni se usa en el sitio.
- `[técnico]` **Sin calificación ni conteo de reseñas en I1.** Las 146 reseñas viven en la ficha «Brangus The Steak Place»; mostrarlas como propias de este local es engañoso y Google lo penaliza.
- `[confirmado]` La clienta verá las opciones en `design/brangus-campestre/`; los artboards no son el entregable.
- `[técnico]` Astro en lugar de build propio: entrega HTML sin JS, imágenes optimizadas y validación de datos en build.
- `[técnico]` Netlify como destino, con config commiteada. Vercel sirve igual cambiando una línea.
- `[técnico]` Funciones puras separadas del componente para poder probar el estado sin DOM.
- `[confirmado]` La ficha de Google es «Brangus Campestre», place ID `0x8e3e2f19a42a4f67:0xe1d61cb7a7bc752b`, en 4.1162841, -73.6263665, URL `https://maps.app.goo.gl/e48mvpfaUB3m2mVSA`. El nombre y las coordenadas de la ficha coinciden con los que usa el sitio.
- `[técnico]` `priceRange` «$$$» y `servesCuisine` «Carnes a la parrilla» en el JSON-LD.
- `[inventado]` **Los cuatro destacados**: Tomahawk $155.000, Ribeye $76.000, Churrasco $57.000 y Hamburguesa Brangus $38.000. Salen de la carta, pero la elección de cuáles destacan es una decisión del restaurante. Corregir en una línea de `destacados.json`.
- `[confirmado]` La línea «La carta completa tiene más de cuarenta platos.» — verificado contra la carta completa que envió el cliente el 27 de noviembre: **42 platos principales**, 10 adiciones, 15 bebidas y 6 licores con precio. Fuente: `docs/carta-brangus.md`.
- `[confirmado]` Acompañamientos: los **cortes especiales** llevan papa sour cream, plátano tentación y ensalada; los **cortes Brangus** llevan papa sour cream, maduro y ensalada. Los tres cortes destacados del home son Brangus, así que la línea «Los cortes vienen con papa sour cream, maduro y ensalada» es correcta para ellos. La hamburguesa no es un corte y no entra en esa frase.
- `[bloqueado]` Los **vinos y los tragos** no traen precio. Se muestran sin precio; no se inventa valor ni texto de reemplazo.
- `[inferido]` «Salón con cava», «terraza techada» y «mesas largas para grupos»: descriptos a partir de las fotos del cliente en `imagenes.json`.
- `[inferido]` «La cocina cierra…» quedó **fuera** del sitio: no hay dato.

### Bloqueos (no inventar, no implementar sin dato)

1. ~~Carta completa~~ **Resuelto por L14.** La carta entera está transcrita en `docs/carta-brangus.md`, que pasa a ser la fuente de verdad de nombres y precios. Queda pendiente sólo el precio de los vinos y los tragos.
2. ~~Dirección exacta de la ficha de Google~~ **Resuelto por L16**: «Calle 1, Anillo Vial, Villavicencio, Meta». `/contacto` queda desbloqueada.
3. **Foto ↔ plato.** Sin confirmar. Bloquea fotos en la carta.
4. **Parqueadero.** Se ve un terreno en la foto de la fachada, no está confirmado. Hoy no se menciona.
5. **Redes adicionales.** Sólo Instagram confirmado.
6. ~~¿La misma empresa?~~ **Resuelto por L16**: misma empresa, marca hacia adelante Brangus Campestre, nombre anterior retirado. Sigue abierta la unificación de perfiles en Google, que es una decisión del cliente sobre su cuenta y afecta su historial de reseñas, no al sitio. Contexto del riesgo: en Villavicencio hay al menos cuatro negocios con «Brangus» en el nombre —**Brangus The Steak Place** (Cl. 27 #45-249, 4,3 con 146 reseñas), **Brangus Parrilla** (Unicentro), **Brangus Express** (varias sedes) y **Brangus Steak House** (La Esperanza)— y en Santander existe una «Llanera Brangus Campestre». Una de las fotos que envió el cliente lleva el logo «Brangus The Steak Place». Confirmar si es la misma empresa y cuál es la ficha oficial. De eso dependen dos cosas: a qué perfil se enlaza y si esas 146 reseñas se pueden mostrar como prueba social.

## Tasks

Formato: `T<n> · S<x> · <ruta o superficie> · <commit>`.

- T1 · S1, S2 · repo, `package.json`, `astro.config.mjs`, `netlify.toml`, `.gitignore` · 5449134
- T2 · S3, S20 · `src/data/restaurante.json`, `src/lib/esquema.ts` · 9d3f558
- T3 · S9, S20 · `src/data/destacados.json`, validación que falla sin precio · e170572
- T4 · S11, S12 · `src/assets/fonts/`, `src/styles/tokens.css`, `src/styles/base.css` · 81866c1
- T5 · S6, S7, S10 · `src/lib/estado.ts`, `src/lib/estado.test.ts`, `src/components/Estado.astro` · 26a42cb
- T6 · S4, S5 · `src/layouts/Base.astro`, `src/components/Boton.astro`, `src/lib/whatsapp.ts` · 9449596
- T7 · S13, S14, S23 · `src/pages/index.astro` y los componentes de sección · 450b006 (pendiente: lector de pantalla real)
- T8 · S15 · imágenes optimizadas en `src/assets/fotos/` y su uso con `astro:assets` · ab03c6b
- T9 · S16, S17, S18 · `src/components/JsonLd.astro`, `public/robots.txt`, `src/pages/sitemap.xml.ts` · 86dda8a
- T10 · S22, S19 · `docs/verificacion-home.md`, `scripts/auditar-home.mjs`, `tests/presupuesto.test.mjs` · 608a79b
- T11 · S24, S15, S22, S23 · `src/components/HomeHero.astro`, `src/styles/home.css`, `src/assets/fotos/`, `tests/fotos.test.mjs`, `tests/presupuesto.test.mjs` ·
- T12 · S22 · `scripts/auditar-home.mjs`, `docs/verificacion-home.md` ·

## Log

**L1** — «Hola, vamos a realizar una pagian web para un restaurante, en la siguiente carpeta esta toda la informacion: C:\Users\saave\Desktop\Brangus, Leela y tenla en tu contexto luego de eso te indicare los pasos a seguir y como vamos a ir evolucionando en el proyecto»

**L2** — «Bien, antes de empezar con esto te voy a explicar como va a ser el método de trabajo Contigo vamos a diseñar el plan que un modelo más inteligente que va a ser GPT Sol va a ejecutar Contigo vamos a diseñar el plan y Sol lo que va a hacer es ejecutar ese plan que vamos a hacer ese ODT básicamente solo lo va a ejecutar y el mismo va a alegar subagentes si quieres investiga como tenemos en ese momento mapeado internamente ese tema para que tengas un poco más de contexto contigo es con el que vamos a armar absolutamente todo pero él es el que lo va a básicamente ejecutar y alegar los subagentes precisamente porque es un modelo mucho más capaz.»

**L3** — «Me gusta tu idea de gate 0, siento que es lo que le hacia falta a feature que vamos a realizar, pero quiero que sepas, no lo vas a hacer tu solo, juntos lo vamos a construir y de la siguiente manera, primero vamos a definir que se quiere lograr con la pagina, basicamente lo que se a hacer con la pagina y como se quiere que funcione y demas, posteriormente definiremos lo que hagamos despues, pero mi idea es que entre los dos defininamos que es lo que se quiere, objetivos, etc. y luego de eso que sol se encargue de hacerlo real con nuestro feaute y su subagentisacion, entiendes?»

**L4** — Respuestas a las cuatro preguntas de definición: objetivo primario «Que vean la carta y vengan»; reservas por «WhatsApp prellenado»; eventos «Solo consulta por WhatsApp»; entrada «Google Maps / búsqueda».

**L5** — «Bien, Antes continuar quiero aclarar algo, y es que el tema de entrada, quiero diversificarlo, lograr SEO,AEO y GEO, esos oson los 3 focos que quiero dar. Ademas, me gusta las desiciones o bueno las preguntas que hiciste en el para quien, quiero que las guardes en un .md que me van a servir para justificar lo que en la pagina cuando tenga la reunion con el cliente. El tema de lo que falta en el tema de datos la 3 y 4 aun no las tengo, ya las estoy pidiendo, el 1. Vamos a usar el nombre brangus campestre, Días Horario Lunes a jueves 11:30 a. m. a 10:00 p. m. Viernes y sábado 11:30 a. m. a 11:00 p. m. Domingo 11:30 a. m. a 8:00 p. m. Ubicación: Anillo vial, al lado del barrio Bosques de Rosa Blanca. Número para reservas: 311 495 1089.» (adjunta el iframe de Google Maps de Brangus Campestre)

**L6** — «De momento, pues la verdad me gustaría tener más páginas, pero, o sea, sí, me refiero a más subpáginas, diagonal, otra cosa, o slash, otra cosa Pero pues, quiero escuchar tus ideas acerca de eso, y, sí, es Villavicencio, y ya te envío las redes que tiene: https://www.instagram.com/brangusrestaurante/»

**L7** — «Las 6 sólidas (recomendado)». Sobre stack: «Me gusta la opcion 1 y la opcion de astro, como nos vamos a enfocar en el tema de ui y ux, para que el cliente se sienta atraido en la pagina, y vamos a hacer un deploy sencillo ya sea en netifly o vercel, tambien hay que saber con que stack se va a manejar»

**L8** — «Bien, siento que no me estoy explicando muy bien, y aqui hay dos cosas que quiero diferenciar. 1. Que la UI y UX sean enfocadas en CTA y que el cliente se oriente a ir a comer al restaurante o que el cliente haga una reserva. 2. Las herramientas que se van a usar y el como se van a ver las paginas dependiendo de lo que se le ponga. Te voy a enviar tipos de webs que quiero que veas y herramientas de la misma para ver si me entiendes lo que te quiero decir, por que una cosa es el objetivo que que quiere que aunque suene un poco ambiguo es la idea que es: "Que la UI y la UX", se vean bonitas, y otra cosa completamente diferente es lo que se va a usar para llegar a ese medio. Mira este pdf: "C:\Users\saave\Downloads\Referencias_Diseno_Web.pdf"»

**L9** — «si, hazlo»

**L10** — «Me gusto en general el A, y la parte de el Lugar en el B, esa es la UI que se va a manejar?, se ve fea, aunque aqui me salio otra idea, se puede de el producto final hacer dos versiones, la ideal para que carguen los dispositivos y funcione bien, y la version con animaciones, cosas super wow y demas, que opinas? y hacer una en el medio. Que piensas de eso, por que la verda la UI esta fea»

**L11** — «con lo de los 3 sitios no me refiero para que se haga el deploy, lo digo para que la cliente vea las opciones que tiene»

**L12** — «Pues, lo que me mostraste me gusto, considero que asi como estamos ya se puede llegar a delegar a sol, y que despues de haga todo el proceso de el odd, lanze subagentes a investigar que animaciones y motion affects nos pueden servir en la pagina, y asi mismo cambios de UI y demas, que opinas?»

**L13** — Decisiones de esta iteración: tipografía base **Fraunces**; movimiento **sutil por defecto**.

**L14** — «Este es el menu:» seguido de la carta completa por categorías con precios (Entradas, Picadas, Aves, Cortes especiales, Cortes Brangus, Cerdo y pescados, Hamburguesas, Menú infantil, Platos típicos, Adiciones, Bebidas, Licores), más tres notas: los cortes especiales incluyen papa sour cream, plátano tentación y ensalada; los cortes Brangus incluyen papa sour cream, maduro y ensalada; el sancocho, el mondongo y la mojarra se ofrecen viernes, sábados, domingos y lunes festivos. Los vinos y los tragos figuran sin precio. Transcripción completa en `docs/carta-brangus.md`.

**L15** — «mira: https://maps.app.goo.gl/e48mvpfaUB3m2mVSA» — la ficha de Google del restaurante. De la redirección se confirmó el nombre «Brangus Campestre», el place ID `0x8e3e2f19a42a4f67:0xe1d61cb7a7bc752b` y las coordenadas 4.1162841, -73.6263665. La ficha no expone la dirección textual sin JavaScript, así que el dato sigue pendiente. La búsqueda reveló además cuatro negocios distintos con «Brangus» en Villavicencio y uno en Santander: ver bloqueo 6.

**L16** — «1. si, va a ser brangus campestre 2. La de brangus campestre Calle 1, Anillo Vial, Villavicencio, Meta - esta es la direccion de google maps». Cierra los bloqueos 2 y 6: la dirección oficial es «Calle 1, Anillo Vial, Villavicencio, Meta»; es la misma empresa y la marca hacia adelante es Brangus Campestre.

**L17** — Resultado de Gate 0 (F0), auditado antes de implementar. Se aceptaron y corrigieron: la escala real de S4 (el formulario con datos llega en I3, no en I1); falta de criterio objetivo en S5; bordes de apertura y cierre ausentes en S6, con `estado: 'desconocido'` cuando falta el horario; S7 verificaba el HTML crudo y confundía el literal del script con contenido publicado; S9 no detectaba un precio mal transcrito; S10 contradecía a S7; S13 se contradecía con el kickoff; S14 pedía cuatro acciones cuando en I1 existen tres; S16 declaraba un `priceRange` inventado; S17 carecía de origen para el sitemap; S22 no definía protocolo de medición. Nombres corregidos contra la fuente: «Rib eye» y «Brangus» bajo la categoría Hamburguesas. Movimiento reducido por decisión: sólo revelado de destacados; el resto de la tabla de motion fue rechazado y queda registrado. Nueva **S23** para el criterio de primer pantallazo, que el artboard no acreditaba. Se rechaza del Gate 0 una sola propuesta: mover S18 de T9 a T6, porque dejaría el chequeo de enlaces fuera de la tarea que audita el build.

**L18** — «1. Devolver la foto 2. Aun no voy a hacerle commit a nada, hasta que no tenga todo listo no hago commit Si por temas de velocidad no se esta haciendo poniendo una foto, cuando comenzemos con el tema de animaciones y secciones animadas de la pagina, vamos a tener incovenientes?» Decisión: el hero vuelve a llevar foto, y **la implementación la hace Sol desde cero**. El orquestador restauró la foto, chocó con tres tests que codifican su ausencia, editó los tests para que pasaran y se retiró por ser juez y parte. El árbol de trabajo quedó revertido al estado de `608a79b`.

Evidencia medida antes de revertir, para que Sol no la repita a ciegas:

- La foto existe en el material del cliente: `imagenes-recibidas/tabla-carnes-papa-asada.jpeg`. El encuadre que funciona es un recorte de caja `(86, 543, 1066, 1131)` → 980 × 588; el encuadre completo deja el papel aluminio y un plato plástico de salsa dentro del cuadro, y eso lee barato.
- Con la foto, Lighthouse 13.6.0 en su perfil móvil por defecto (caché fría, 4G simulada, CPU 4×): **LCP 2,0 s y 2,1 s** en dos corridas, **CLS 0,036**, y la portada se sirve en AVIF de 47,8 KB a 828 w. Entra en S22.
- El candidato más grande era el JPEG de respaldo a 980 w con calidad 80: 164 KB, fuera del rubro. Con calidad 70 quedó en 111 KB, dentro.
- **Los tests actuales contradicen el spec** y hay que corregirlos en T11: `tests/fotos.test.mjs` exige que ninguna foto esté en el primer pantallazo y `tests/presupuesto.test.mjs` exige `primerPantallazo.bytes === 0`. Se escribieron sobre la decisión de no publicar portada, que L18 revierte. Además ese test suma todos los candidatos del `srcset`, cuando `scripts/auditar-home.mjs` ya documenta en `medirImagenes` que lo correcto es `rango`: el archivo que el navegador pide.
- El velo del hero tiene que garantizar AA sobre la foto, no sólo sobre el carbón. El cálculo del degradado no es una medición: el contraste se reporta medido sobre captura.
- Pendiente de criterio en T11: la copia actual repite el h1 en el párrafo de respuesta. S16 exige que el párrafo nombre ciudad y departamento, no que copie el titular.

**L19** — T11 implementado sin commit y verificado por el orquestador. Build en 2,15 s; **107/107 tests**; la portada es una foto derivada con caja de recorte declarada, servida en AVIF y WebP, `eager` y con prioridad alta; las tres de «El lugar» siguen diferidas; cero voseo en el build. Medición de Sol con Lighthouse 13.6.0 móvil (caché fría, red simulada, CPU 4×): **LCP 2.033 ms y 1.653 ms**, **CLS 0,00049 y 0,0237**, mayor candidato emitido 95.382 B, archivo cargado a 390 × 844 DPR 3 = 75.671 B. Todo dentro de S22.

Hallazgo del orquestador: **`scripts/auditar-home.mjs` sale con código 1** y marca «Imágenes del primer pantallazo 238.347 B EXCEDIDO». Suma los doce candidatos del `srcset` —AVIF, WebP y JPEG por cuatro anchuras—, y ningún navegador descarga doce archivos: a 390 × 844 con DPR 3 baja 75.671 B, y el peor archivo único posible son 95.382 B. El test se corrigió para medir por candidato, pero el auditor, que es el instrumento que certifica S22 y alimenta `docs/verificacion-home.md`, quedó intacto y en rojo. Quedan así dos instrumentos que se contradicen sobre el mismo rubro, y el documento de verificación (15:37) describe el build anterior, sin portada. Se abre **T12** para unificar el modelo de medición en el auditor y refrescar el documento. No lo corrige el orquestador: ajustar el instrumento que certifica el trabajo ajeno es exactamente lo que L18 dejó prohibido.
