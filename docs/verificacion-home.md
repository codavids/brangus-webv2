# Verificación del home — build local (T10)

Medición del build que produce `npm run build` en `dist/`, servido **sólo por
loopback** (`http://127.0.0.1:4321/`). Cubre el presupuesto de peso (S22), la
ausencia de terceros (S19) y el rechequeo del primer pantallazo (S23) junto con
la suite de S6. Se midió el 27 de noviembre de 2026.

Ninguna cifra de este documento salió de un dominio público: no hay dominio
todavía (S17 sigue bloqueada en ese punto) y nada de esto prueba rastreo,
posicionamiento ni recomendación de un buscador.

## 1. Entorno y comandos exactos

| Pieza | Valor |
| --- | --- |
| Node | v22.23.4 |
| Astro | 7.4.13 |
| Lighthouse | 13.6.0 (instalado en el temporal del sistema, fuera del repo) |
| Navegador | Chrome 158.0.8127.38 (`HeadlessChrome/158.0.0.0` en los reportes) |
| Servidor | `astro preview` sobre `127.0.0.1:4321`, sin caché de servicio |

```sh
npm run build
npm exec astro preview -- --host 127.0.0.1 --port 4321
node scripts/auditar-home.mjs
node --test "tests/**/*.test.mjs"
```

La medición con Lighthouse 13.6.0 se corrió con el perfil móvil por defecto,
caché fría (perfil de usuario nuevo en cada corrida) y red simulada:

```sh
node node_modules/lighthouse/cli/index.js http://127.0.0.1:4321/ \
  --chrome-path="C:/Program Files/Google/Chrome/Application/chrome.exe" \
  --chrome-flags="--headless=new --no-first-run --no-default-browser-check" \
  --output=json --output-path=reporte.json --quiet
```

En el temporal del sistema también había un navegador reutilizable de
`~/.cache/puppeteer` (Chrome for Testing 154.0.8037.57); las cuatro corridas
registradas acá terminaron ejecutándose sobre Chrome 158.0.8127.38, que es la
versión que declara `environment.hostUserAgent` en cada reporte.

## 2. S22 · presupuesto de primera carga

Bytes **sin comprimir**, tomados del archivo en disco del build, no del tamaño
transferido con compresión del servidor.

| Rubro | Medido | Límite de S22 | Veredicto |
| --- | --- | --- | --- |
| HTML + CSS + fuentes | 106.660 B (104,2 KB) | 200 KB (204.800 B) | dentro |
| — HTML | 12.830 B | — | — |
| — CSS | 8.954 B | — | — |
| — WOFF2 | 84.876 B (Fraunces 36.620 + Inter 48.256) | 110 KB (S11) | dentro |
| JavaScript propio, inline incluido | 2.030 B (2,0 KB) | 3 KB (3.072 B) | dentro |
| — inline | 2.030 B (estado 1.549 + revelado 481) | — | — |
| — externo | 0 B (el build no emite `.js`) | — | — |
| Imágenes del primer pantallazo | 0 B | 150 KB (153.600 B) | dentro |
| LCP (Lighthouse) | 911,6 ms (peor corrida) | 2,5 s | dentro |

Reproducible con `node scripts/auditar-home.mjs`, que imprime los tres rubros con
su veredicto y sale con código 1 si alguno se pasa; los mismos números están
fijados en `tests/presupuesto.test.mjs`.

### LCP y protocolo

Cuatro corridas del mismo build, con la misma configuración:

| Corrida | LCP |
| --- | --- |
| 1 | 911,6 ms |
| 2 | 803,1 ms |
| 3 | 804,3 ms |
| 4 | 799,5 ms |

Protocolo, tal como lo declara el reporte (`configSettings`):

- **Form factor** `mobile`, emulación de **Moto G Power 412 × 823 px, DSF 1.75**.
- **Red simulada** (`throttlingMethod: simulate`, Lantern): RTT 150 ms,
  1.638,4 kbps de bajada, 675 kbps de subida, latencia de petición 562,5 ms.
- **CPU 4×**: `cpuSlowdownMultiplier: 4`.
- **Caché fría**: perfil de navegador nuevo por corrida.

El LCP de este home es texto (la FCP y el LCP coinciden en el reporte), porque el
primer pantallazo no trae imágenes.

### Fotos fuera del pliegue, informadas aparte

S22 acota **las imágenes del primer pantallazo**, y ahí no hay ninguna: el primer
bloque es texto y acciones. Las tres fotos de «El lugar» están más abajo y
declaran `loading="lazy"`, pero Chrome adelanta la descarga de las imágenes
perezosas que están a menos de su umbral de distancia, así que sí se piden
durante la carga:

| Medición | Imágenes pedidas al cargar | Bytes en disco |
| --- | --- | --- |
| 390 × 844, DSF 3, JS encendido | 3 AVIF de 960 w | 198.386 B (193,7 KB) |
| Perfil de Lighthouse (412 × 823, DSF 1.75) | 3 AVIF de 640 w | 104.585 B transferidos |

Esto **no** es una violación de S22 —el rubro habla del primer pantallazo— y no
se cambió la app para maquillarlo. Queda anotado como riesgo real: en un celular
de 3× el primer despliegue baja cerca de 194 KB de fotos que todavía no se ven.

## 3. S19 · sin analítica ni terceros

Medición de runtime a 390 × 844 px, JS encendido, con Chrome 158.0.8127.38 por
CDP (método distinto al de Lighthouse; se informa por eso).

| Qué se contó | Resultado |
| --- | --- |
| Iframes cargados automáticamente | 0 |
| Peticiones al cargar | 6 propias: documento, 1 CSS, 2 WOFF2, 3 AVIF |
| Cookies (`document.cookie`) | vacío |
| Cookies (`Network.getAllCookies`) | 0 |
| Cabeceras `Set-Cookie` | ninguna |
| `localStorage` / `sessionStorage` | 0 / 0 |
| `CacheStorage` / `IndexedDB` / service workers | 0 / 0 / 0 |
| Recursos de terceros (script, iframe, hoja, imagen) | 0 |
| Analítica o píxeles en el HTML y en el JS propio | 0 |
| `document.cookie`, `fetch`, `XMLHttpRequest`, `sendBeacon` en el JS propio | 0 |

Observación: el navegador pide `/favicon.ico` por su cuenta y el build no publica
favicon, así que esa petición devuelve 404. No es analítica, no es tercero y no
rompe S19, pero aparece como error de consola y es la única razón por la que
Lighthouse baja a 96 en *best practices*. No se corrigió: el favicon queda fuera
del alcance de T10.

## 4. S23 · primer pantallazo a 390 × 844 px (rechequeo)

Navegador real, viewport 390 × 844, DSF 3, zona `America/Bogota` y **reloj UTC
congelado en `2026-11-27T18:00:00Z`** (viernes 13:00 en Bogotá, para que el estado
tenga texto: «Abierto ahora · cierra a las 11:00 p. m.»).

Con JavaScript encendido, sin scroll, todo dentro de los 844 px:

| Elemento | Texto | Arriba / abajo (px) |
| --- | --- | --- |
| Marca | «Brangus Campestre» | 16 / 45 |
| CTA primario | «Reservar por WhatsApp» | 268 / 338 |
| Estado | «Abierto ahora · cierra a las 11:00 p. m.» | 444 / 485 |
| Dirección completa | «Calle 1, Anillo Vial, Villavicencio, Meta, Colombia» | 493 / 544 |
| Tabla de horarios | los tres bloques + la advertencia | 568 / 950 (empieza en pantalla) |

Con JavaScript desactivado: marca 16/45, CTA primario 268/338, dirección 444/495,
el badge de estado sigue `hidden` y vacío (sin texto), y la tabla de horarios
completa arranca en 519 y termina en 901, es decir **a un scroll**.

Movimiento reducido (`prefers-reduced-motion: reduce`): el documento no marca
`data-revelar`, los destacados están en opacidad 1 desde el inicio y ninguna
transición ni animación queda activa (`0s`, `animation-name: none`,
`transform: none`).

Teclado: ocho tabulaciones recorren «Saltar al contenido», la marca, «Horario»,
«El lugar», «Reservar por WhatsApp», «Llamar», «Cómo llegar» y «Llamar al
restaurante», todas con foco visible (contorno sólido de 3 px en brasa
`#D06B36`). Las tres acciones de I1 —reservar, llamar y abrir el mapa— se
alcanzan con teclado.

Capturas de esta medición (fuera del repo, en el temporal del sistema):
`s23-390x844-js-on.png`, `s23-390x844-js-off.png`,
`s23-390x844-movimiento-reducido.png`.

**No se usó un lector de pantalla real**: la prueba de árbol de accesibilidad
existe de T7 y no se repite acá. Este documento no afirma cómo suena el sitio
leído en voz alta.

## 5. Rechequeo de la suite

`node --test "tests/**/*.test.mjs"` → **103 tests, 103 pasan, 0 fallan**. Incluye
lo que se pidió rechequear:

- S6: la tabla exacta de los seis instantes UTC, los bordes de apertura
  inclusiva y cierre exclusivo, el día sin horario y la ausencia de reloj dentro
  de la función (`tests/estado.test.mjs`).
- S7: el estado no aparece como contenido del HTML ni en el JSON-LD.
- S16: un solo JSON-LD `Restaurant` con los datos confirmados y sin `priceRange`,
  `hasMenu` ni estado en vivo.
- S18: todo enlace interno apunta a algo que existe en `dist/`.
- S2/S20/S21: sin el nombre anterior, sin datos inventados y sin rutas fuera de I1
  (lo último también lo audita `tests/presupuesto.test.mjs`).

## 6. Límites de esta verificación

- El LCP es de red **simulada** en un equipo de escritorio, no de un celular real
  en Villavicencio. Es el protocolo que pide S22 y se informa como tal.
- Las fotos que Chrome adelanta bajo el pliegue (198.386 B en DSF 3) quedan como
  riesgo abierto: S22 no las acota, pero pesan en la primera carga.
- El `/favicon.ico` da 404 (ver §3).
- Sigue pendiente la validación con origen público del sitemap y de `robots.txt`
  (S17): no hay dominio.
- Nada de esto se midió contra Netlify ni contra un CDN: es el build local.
