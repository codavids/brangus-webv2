# Brangus Campestre — Espaciado superior de portadas en móvil y escritorio

Pierna: corregir el hueco vacío entre la cabecera y el contenido en las portadas (home, interiores y 404), y evitar que la barra fija inferior tape los CTA de la portada en móvil. Riesgo: none (solo CSS de layout; se prueba en navegador antes de deployar).

## Specs

- **S1 · Portada sin hueco arriba en móvil.** En `/` con anchos 360×640, 360×740, 375×667, 390×844, 412×915 y 440×956, la distancia entre el borde inferior de `header.sb-cab` y el borde superior de `.sb-hero__ojo` es ≤ 40 px.
- **S2 · Portada sin hueco arriba en escritorio.** En `/` con 1366×768, 1440×900 y 1920×1080, la misma distancia `header.sb-cab` → `.sb-hero__ojo` es ≤ 40 px.
- **S3 · Interiores sin hueco arriba.** En `/carta/`, `/reservas/`, `/eventos/`, `/contacto/`, `/preguntas-frecuentes/` y `/404.html`, la distancia entre el borde inferior de la cabecera y `.sb-ojo` de `.sb-cabeza` es ≤ 40 px en los mismos anchos móviles y de escritorio.
- **S4 · CTA de portada visibles sobre la barra fija.** En los anchos móviles de S1, cada enlace de `.sb-hero__acciones` tiene 0 px de solapamiento vertical con `.sb-barra` en el primer viewport (sin scroll).
- **S5 · Sin regresiones de render.** En los dispositivos de S1–S3, todas las rutas mantienen `scrollWidth <= innerWidth` (sin overflow horizontal), 0 errores de consola y 0 respuestas HTTP ≥ 400; el build sale con código 0.
- **S6 · Alcance negativo.** No se cambian videos, textos, datos, SEO, estructura de secciones ni el diseño de escritorio más allá del espaciado superior de la portada. No se deploya hasta observar S1–S5.
- **S7 · Stack y deploy.** Astro 7.4.13 estático con las hojas sin-brief; los cambios se commitean y se pushean a `codavids/brangus-web` y `codavids/brangus-webv2` (Vercel) después de las pruebas.
- **S8 · Sin hueco movido abajo en móvil.** En anchos < 60rem, `.sb-hero` (home) y `.sb-cabeza--foto` (interiores y 404) terminan como máximo a 48 px del borde inferior de su último contenido visible (`heroBottomGap ≤ 48 px`), sin dejar un bloque vacío de media pantalla debajo del contenido. En escritorio (≥ 60rem) las secciones mantienen su altura completa.

## Supuestos

- `[inferido]` «espacio arriba» del reporte es el hueco entre la cabecera y el primer contenido de la portada, que crece porque el contenido está alineado al fondo de una sección de 100svh/78svh.
- `[técnico]` Se mantiene la portada a pantalla completa, pero con el contenido alineado arriba y padding superior que descuenta la cabecera fija (`4.5rem`).
- `[técnico]` En pantallas móviles de poca altura (≤ 700 px) se compacta el espacio entre bloques de la portada y el padding superior para que los CTA queden por encima de `.sb-barra`.
- `[técnico]` Las pruebas de layout se hacen con Chrome headless (CDP) midiendo geometría real y capturando pantallas; no hay un test unitario de CSS que mida layout.

## Tasks

- T1 · S1, S2, S3 · `src/styles/sin-brief.css`, `src/styles/sin-brief-paginas.css` · 2bffa63
- T2 · S4 · `src/styles/sin-brief.css` · 2bffa63
- T3 · S5 · medición headless en 13 dispositivos × 8 rutas + capturas · 2bffa63
- T4 · S7 · commit y push a ambos repos + verificación en Vercel · 2bffa63 + commit de este documento
- T5 · S8 · `src/styles/sin-brief.css`, `src/styles/sin-brief-paginas.css` · a987245
- T6 · S7, S8 · push a ambos repos + verificación en Vercel · a987245

## Log

**L1** — «mira como se mira en mobile: [Image #1] realiza pruebas primero antes de hacer deploy, verifica que en varios dispostivos mobiles se mire bien, ademas de eso en desktop tambien tiene espacio arriba»

**Medición inicial (2026-12-18, antes del cambio).** En `/`: hueco cabecera→ojo de 423 px en 440×956, 300 px en 412×915, 235 px en 390×844, 68 px en 375×667; en escritorio 331 px en 1920×1080, 225 px en 1440×900, 145 px en 1366×768. Los botones de `.sb-hero__acciones` se solapan con `.sb-barra` 25–31 px en 360×740, 375×667, 390×844, 412×915 y 28 px en 440×956. En interiores el hueco cabecera→ojo llega a 413–436 px en 1920×1080 y 440×956.

**Cambio aplicado.** `.sb-hero__in` pasa de `align-self: end` a `align-self: start` con `padding-block-start: calc(4.5rem + 2rem)`; en móvil con `max-height: 700px` se compacta el gap a `--espacio-sm` y el padding superior a `calc(4.5rem + var(--espacio-sm))`. `.sb-cabeza__in` pasa a `align-self: start` y `.sb-cabeza--foto .sb-cabeza__in` usa el mismo `padding-block-start` de `calc(4.5rem + 2rem)`.

**Verificación (2026-12-18, antes del deploy).** Build exit 0 con 8 páginas. `node --test` sigue en 120 pass / 69 fail (las 69 fallas viejas del contrato anterior, sin cambios). Medición Chrome headless (CDP) en 13 dispositivos × 8 rutas = 104 renders (Android 360×640, Galaxy S8 360×740, iPhone SE 375×667, iPhone 12 390×844, iPhone 14 Pro 393×852, Pixel 7 412×915, iPhone XR 414×896, iPhone 16 Pro Max 440×956, iPad mini 768×1024, laptop 1366×768, escritorio 1440×900, 1920×1080 y 2560×1440):
- S1/S2/S3: hueco cabecera→primer contenido entre 12 y 33 px en `/` y 32–33 px en `/carta/`, `/reservas/`, `/eventos/`, `/contacto/`, `/preguntas-frecuentes/` y `/404.html` (antes llegaba a 423 px).
- S4: 0 px de solapamiento entre `.sb-hero__acciones` y `.sb-barra` en todos los dispositivos móviles (antes 25–31 px).
- S5: 0 overflow horizontal, 0 errores de consola en los 104 renders. Capturas revisadas en 360×640, 375×667, 440×956 y 1920×1080.

**Deploy verificado (2026-12-18).** `2bffa63` pusheado a `codavids/brangus-web` y `codavids/brangus-webv2`; Vercel redeployó y la medición en vivo confirmó: hueco de 20 px en iPhone SE 375×667, 32 px en iPhone 16 Pro Max 440×956 y 32 px en escritorio 1920×1080 (home, `/carta/`, `/reservas/`, `/404.html`); 0 solapamiento de CTA con la barra fija, 0 overflow horizontal, 0 errores de consola; `/404.html` sigue devolviendo la página propia con estado 404.

**L2** — «ya se arreglo en desktop, pero en mobil se movio hacia abajo: [Image #1]»

**Corrección (2026-12-18).** El hueco superior desapareció, pero al alinear arriba se trasladó al fondo en móvil: `.sb-hero` seguía con `min-block-size: 100svh` y `.sb-cabeza--foto` con `78svh`. Se agregó en `@media (max-width: 59.99rem)` `min-block-size: auto` para `.sb-hero` y `.sb-cabeza--foto`; en escritorio se mantiene la altura completa. Verificación local en los 13 dispositivos × 8 rutas: `heroBottomGap` móvil entre 32 y 48 px (antes hasta ~390 px), hueco superior ≤ 34 px, 0 solapamiento con la barra, 0 overflow, 0 errores de consola; build exit 0 y tests 120 pass / 69 fail preexistentes.

**Deploy verificado (2026-12-18).** `a987245` pusheado a `codavids/brangus-web` y `codavids/brangus-webv2`; Vercel redeployó. Medición en vivo: en 360×640, 375×667, 390×844 y 440×956 el `heroBottomGap` quedó en 29–48 px y el hueco superior en 12–32 px; solapamiento con la barra 0 px, overflow 0, errores de consola 0, también en `/carta/`, `/reservas/` y `/404.html`. Escritorio 1920×1080 mantiene la portada completa y el 404 propio sigue respondiendo 404.
