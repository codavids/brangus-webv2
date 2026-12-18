# Brangus Campestre — Cierre de preproducción (404, sincronización y decisión del mapa)

Pierna: ítems 2, 3 y 4 del backlog de la auditoría: página 404, sincronización del trabajo sin commitear y conservar el iframe de Google Maps. Riesgo: ítem 5 — se registran commits en `main` y el deploy de vista previa está en Vercel, no en Netlify.

## Specs

- **S1 · Página 404.** El build estático emite `dist/404.html`. La página tiene un único `<h1>`, `<meta name="robots" content="noindex">`, título y descripción propios, la cabecera del sitio con su CTA de reserva, enlaces a «Inicio», «Carta», «Reservas» y «Contacto» (`/`, `/carta/`, `/reservas/`, `/contacto/`), un CTA de WhatsApp (`https://wa.me/`), y el pie con dirección y horario. `dist/sitemap.xml` no incluye `/404`. Un test sobre `dist/404.html` lo verifica.
- **S2 · Trabajo sincronizado y commiteado.** El trabajo que estaba sin commitear en `C:/Users/saave/Desktop/Brangus-fix` queda registrado en commits de `main`. El worktree `flounder` queda apuntando al mismo commit que `main` (`git rev-parse HEAD` igual en ambos). No se hace push.
- **S3 · El iframe de Google Maps se conserva.** `/contacto` mantiene un único `<iframe>` de Google Maps con las coordenadas de `restaurante.json`, `title` descriptivo, `loading="lazy"` y `referrerpolicy="no-referrer-when-downgrade"`; el enlace «Abrir en Google Maps» sigue presente. El comentario de `src/pages/contacto.astro`, el test K2 y este documento registran la decisión del humano del 2026-12-17 de conservarlo.
- **S4 · Alcance negativo.** No se cambia el dominio de prueba `https://branguscampestre.test` ni `public/robots.txt`; no se crean páginas legales; no se agregan quick wins no pedidos (width/height de imágenes, tap targets, headers de seguridad); no se agrega `vercel.json` ni configuración de hosting; no se quita el iframe de `/contacto`.
- **S5 · Stack y restricciones.** Astro 7.4.13 con `output: 'static'`; estilos sin-brief existentes; el build sale con código 0; los commits usan Conventional Commits sin atribución a IA; el deploy de vista previa es Vercel (`https://brangus-webv2.vercel.app/`), no Netlify.

## Supuestos

- `[inferido]` Vercel sirve automáticamente `dist/404.html` para rutas desconocidas; no se puede probar contra el hosting hasta desplegar.
- `[técnico]` La página 404 reutiliza los componentes sin-brief (`CabeceraSB`, `CabezaPagina`, `HorarioHoy`, `PieSB`, `BarraAcciones`) y toma sus datos de `restaurante.json` y `contacto.ts`.
- `[técnico]` El copy del 404 («Esta página no existe», «Ir al inicio», …) es propuesta de interfaz; se puede cambiar sin tocar los datos.
- `[técnico]` Los archivos `t.log`, `v.json`, `v2-movil.png` y `docs/carta-3-raw.txt` son material de depuración del 2-dic y quedan fuera de los commits, sin borrarse.

## Tasks

- T1 · S1 · `tests/404.test.mjs` · 3b479d8
- T2 · S1 · `src/pages/404.astro` · 3b479d8
- T3 · S2 · repositorio `main` y worktree `flounder` · dcb4010 + 3b479d8 + commit de este documento
- T4 · S3 · `src/pages/contacto.astro`, `tests/contacto.test.mjs`, `odd/tasks/brangus-web-04-cierre-produccion.md` · 3b479d8

## Log

**L1** — «Haz el 2,3,4 y deja el iframe de google, aun no se a comprado el dominio ni el hosting, por ende aun no se puede hacer ni el primero ni el ultimo, ademas que la pagina tiene deploy para ver como se ve pero este en vercel no esta netlify
https://brangus-webv2.vercel.app/»

**Evidencia de partida (2026-12-17).** Auditoría previa: `flounder` estaba en `0f2bc84`; `Desktop\Brangus-fix` tenía 56 archivos modificados/nuevos sin commitear; `npm run build` exit 0 (7 páginas); `node --test` 115/185 por contrato viejo; `dist/404.html` ausente.

**Decisión del humano (2026-12-17).** Se conserva el iframe de Google Maps en `/contacto`; no se elimina. Queda documentado en S3 y en el comentario de `src/pages/contacto.astro`.

**Evidencia de sincronización.** `dcb4010` — `feat: apply sin-brief redesign with videos, photos and links page` (157 archivos del trabajo pendiente de Desktop). `3b479d8` — `feat: add 404 page and keep Google Maps iframe on contact` (404, tests, comentario K2 y este documento). Los archivos de depuración (`t.log`, `v.json`, `v2-movil.png`, `docs/carta-3-raw.txt`) quedaron sin commitear.

**Verificación (2026-12-17).** RED de S1 observado antes de crear la página: 3 de 4 pruebas de `tests/404.test.mjs` fallaban. Verde tras implementar: `npm run build` exit 0 con 8 páginas (incluye `dist/404.html`); `node --test tests/404.test.mjs` 4/4; `node --test --test-name-pattern "K2" tests/contacto.test.mjs` 1/1; suite completa 120 pass / 69 fail (las 69 restantes son el contrato viejo del esqueleto, ajenas a esta iteración). Render del 404 en 390×844, 768×1024 y 1440×900: 0 overflow horizontal, 0 errores de consola, 0 respuestas ≥400. `flounder` quedó actualizado al mismo `HEAD` que `main`.
