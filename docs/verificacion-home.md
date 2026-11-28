# Verificación por página — build local (T7/N2)

Medición del build que produce `npm run build` en `dist/`, servido **sólo por
loopback** (`http://127.0.0.1:4322/`). Cubre el presupuesto de peso (S22), la
ausencia de terceros (S19), la lista única de rutas excluidas (N3/S21) y la
cobertura declarada del rubro de imágenes por página. Se midió el 27 de
noviembre de 2026.

Desde T7/N2 el auditor recorre **las seis rutas generadas** y mide cada una con
el CSS, las fuentes, el JavaScript y las imágenes que **esa ruta referencia**,
no con la suma de `dist/`. Una sola corrida del CLI mide los rubros estáticos;
el rubro de imágenes se declara fuera de cobertura (T10). LCP y CLS ya no salen
de una corrida suelta: desde T9/B6 se miden con el protocolo de **tres corridas
frías por ruta** de la sección 3, que descarta la primera y publica la mediana,
el peor y las tres muestras. Si cambia el build, hay que volver a correr las dos
cosas.

T10 corrige el instrumento del rubro de imágenes: el CLI **no lo certifica con
el proxy estático**. Sin evidencia de navegador no se sabe qué imagen cae dentro
del primer viewport ni cuál baja el navegador, así que cada ruta lo declara
**fuera de cobertura** y el inventario de candidatos queda sólo como defensa de
S24. Por eso el CLI sale con **2** (medición parcial) cuando los demás rubros
están dentro y no hay hallazgos; **1** sigue reservado a un rubro medido
excedido o a un hallazgo de S19/S21. El 0 queda para una corrida con todos los
rubros medidos.

En este documento conviven dos pasadas y no se mezclan: el protocolo de T9
(sección 3, medición vigente de LCP y CLS) y la corrida única de T7/N2 (sección
3.3, que se conserva como historial y como única fuente de los bytes que bajó
el navegador).

La medición anterior del home (T10/T11/T12) se conserva al final, en
«Historial», porque describía otro build y otros números. No se borró: se separó
para que no se confunda con los de esta pasada.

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
| Servidor | `http-server` 14.1.1 sobre `127.0.0.1:4322`, sirviendo `dist/` tal cual |
| Temporal del arnés | `C:\Users\saave\AppData\Local\Temp\gpMq2iRK\gaPfPzZH\tmp.GGpZMMxA7U` (fuera del repo) |

```sh
npm run build                                # 6 page(s) built, código de salida 0
node scripts/auditar-home.mjs                # T7/N2: 0; con T10: 2 (parcial)
node <temporal>/node_modules/lighthouse/cli/index.js http://127.0.0.1:4322/ \
  --chrome-path="C:/Program Files/Google/Chrome/Application/chrome.exe" \
  --chrome-flags="--headless=new --no-first-run --no-default-browser-check" \
  --output=json --output-path=<temporal>/lh-home.json --quiet
```

La misma corrida de Lighthouse se hizo **una vez por ruta generada**:
`/`, `/carta/`, `/reservas/`, `/eventos/`, `/contacto/` y
`/preguntas-frecuentes/`. Los seis reportes quedaron en el temporal del sistema
(`lh-home.json` … `lh-preguntas-frecuentes.json`); ninguno se commiteó ni quedó
dentro de `dist/`. **Este bloque describe la corrida única de T7/N2**, que sigue
siendo la fuente de los bytes que bajó el navegador (sección 3.3); para LCP y CLS
el protocolo vigente es el de la sección 3, con tres corridas por ruta.

El servidor de `127.0.0.1:4322` ya estaba levantado y se comprobó, antes de
medir, que entrega el build actual: `GET /` devolvió 19.306 B, idénticos a
`dist/index.html`. No se mató ni se reinició ningún proceso ajeno. La medición
se hizo sobre `http-server`, no sobre `astro preview` ni Netlify: sirve los
mismos archivos sin comprimir.

## 2. S22 · presupuesto de primera carga por página

Bytes **sin comprimir**, tomados del archivo en disco del build, no del tamaño
transferido con compresión del servidor. Las seis páginas comparten la misma
hoja del shell (`/_astro/Pie.CbhlOX8b.css`, 4.293 B) y las dos fuentes
(Fraunces 36.620 B + Inter 48.256 B = 84.876 B); cada ruta las referencia y el
auditor las cuenta una vez por ruta.

| Ruta | HTML | CSS | WOFF2 | HTML + CSS + fuentes | Límite | Veredicto |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `/` | 19.306 B | 4.293 B | 84.876 B | **108.475 B** | 200 KB | dentro |
| `/carta` | 30.448 B | 4.293 B | 84.876 B | **119.617 B** | 200 KB | dentro |
| `/reservas` | 9.138 B | 4.293 B | 84.876 B | **98.307 B** | 200 KB | dentro |
| `/eventos` | 8.557 B | 4.293 B | 84.876 B | **97.726 B** | 200 KB | dentro |
| `/contacto` | 6.762 B | 4.293 B | 84.876 B | **95.931 B** | 200 KB | dentro |
| `/preguntas-frecuentes` | 6.411 B | 4.293 B | 84.876 B | **95.580 B** | 200 KB | dentro |

| Ruta | JavaScript propio | Límite | Veredicto | Desglose |
| --- | ---: | ---: | --- | --- |
| `/` | **2.030 B** | 3 KB (3.072 B) | dentro | inline 1.549 (estado) + 481 (revelado); externo 0 |
| `/carta` | **0 B** | 3 KB | dentro | sin JS propio |
| `/reservas` | **3.045 B** | 3 KB (3.072 B) | dentro, con 27 B de margen | inline 3.045; externo 0 |
| `/eventos` | **0 B** | 3 KB | dentro | sin JS propio |
| `/contacto` | **0 B** | 3 KB | dentro | sin JS propio |
| `/preguntas-frecuentes` | **0 B** | 3 KB | dentro | sin JS propio |

`/reservas` es la ruta que más se acerca al límite: **3.045 B** de un máximo de
3.072 B. No se cambió el límite ni se recortó el script para maquillar la
medición. Cualquier línea nueva en `src/scripts/reserva.ts` puede romper S22 y
tiene que volver a medirse.

| Ruta | Rubro de imágenes del primer pantallazo | Límite | Inventario de candidatos (S24, referencia) |
| --- | :---: | ---: | --- |
| `/` | **sin medir: fuera de cobertura** | 150 KB | 1 imagen sin diferir · techo candidato 95.382 B (12 candidatos) |
| `/carta` | **sin medir: fuera de cobertura** | 150 KB | sin imágenes de contenido |
| `/reservas` | **sin medir: fuera de cobertura** | 150 KB | sin imágenes de contenido |
| `/eventos` | **sin medir: fuera de cobertura** | 150 KB | 0 sin diferir · 3 diferidas (proxy estático, no veredicto) |
| `/contacto` | **sin medir: fuera de cobertura** | 150 KB | sin imágenes de contenido |
| `/preguntas-frecuentes` | **sin medir: fuera de cobertura** | 150 KB | sin imágenes de contenido |

Los bytes de HTML, CSS, fuentes y JavaScript de esta sección son del build de
T7/N2. El rubro de imágenes **no tiene bytes ni veredicto**: se declara fuera de
cobertura en cada ruta. La columna de inventario conserva lo que el CLI sí puede
leer del build (qué imágenes emitió y cuáles están diferidas) y no se usa para
aprobar S22.

Salida del auditor (`node scripts/auditar-home.mjs`), transcrita completa más
abajo en la sección 4. Con el auditor de T10 sobre el build actual el comando
recorre las seis rutas y sale con **código 2** (medición parcial): los rubros
medidos están dentro y no hay hallazgos, pero las imágenes del primer
pantallazo quedan fuera de cobertura. La transcripción de la sección 4 es de ese
build; las tablas de arriba son del build de T7/N2.

### 2.1 Qué se mide y qué queda fuera de cobertura

S22 acota **el archivo que el navegador descarga** en el primer pantallazo. El
CLI estático no puede saberlo: no calcula geometría, no elige el candidato del
`srcset` y no ve qué pide el navegador. Por eso, desde T10, el rubro de imágenes
se declara **fuera de cobertura** en cada ruta y no publica bytes. No hay
veredicto de 0 B, ni pase por `loading="lazy"`, ni techo estático presentado
como medición. El CLI sale con **2** (parcial) cuando no hay fallas; **1** sigue
siendo una falla medida o un hallazgo de S19/S21, y **0** sólo se emite con
todos los rubros medidos.

El inventario de candidatos se conserva como defensa de S24 y como referencia
para una medición con navegador: distingue las imágenes sin diferir del bloque
primario (o del proxy) y las diferidas, y cuenta los candidatos emitidos. No
decide S22. La observación de navegador de la sección 3.3 es **una corrida
histórica del build anterior** y tampoco convierte el proxy en veredicto: en
`/eventos` el navegador pidió **103.781 B** en tres imágenes, pero sólo la
primera (46.100 B) estaba geométricamente arriba del pliegue; las otras dos se
pidieron por debajo del viewport. **El total descargado no es el total
geométricamente dentro del primer pantallazo.**

## 3. Protocolo reproducible: tres corridas frías por ruta (T9/B6)

B6 pide **una sola medición por rubro por iteración**. Para LCP y CLS una
corrida suelta no es una medición: es una muestra con ruido. La corrida única de
T7/N2 informó **CLS 0,1435** en `/reservas`; quien revisó ese resultado corrió la
página **cuatro veces por su cuenta** y obtuvo **0,0 en las cuatro, sin ningún
elemento con desplazamiento**. Ese es el problema que T9 resuelve: no midiendo
distinto, midiendo **más veces** y publicando **todas** las muestras.

El protocolo lo ejecuta `scripts/medir-rendimiento.mjs` (sin dependencias nuevas
en el repo: sirve `dist/` con el `node:http` de Node y llama a un CLI de
Lighthouse instalado fuera del repo):

- **3 corridas frías por ruta**, cada una en un proceso nuevo de Lighthouse y con
  su propio perfil de Chrome. Sin caché compartida entre corridas.
- **La corrida 1 se descarta**: es el arranque del servidor y del sistema de
  archivos, el momento de mayor ruido de proceso.
- Se informa **la mediana y el peor** de las 2 restantes, para LCP y para CLS. Con
  dos valores la mediana es el promedio de ambos; el peor es el máximo, porque en
  las dos métricas más alto es peor.
- **Las 3 muestras se conservan**, incluida la descartada, en el `resumen.json`.
- El script **falla** en vez de informar una mediana si falta una corrida, si un
  reporte no declara `formFactor: mobile` o si le falta la métrica numérica.

| Pieza | Valor |
| --- | --- |
| Node | v22.23.4 |
| Lighthouse | 13.6.0, CLI en el temporal del sistema, fuera del repo |
| Navegador | Chrome 158.0.8127.38 (`HeadlessChrome/158.0.0.0` en los 18 reportes) |
| Servidor | servidor estático propio del script sobre `127.0.0.1:4323`, sin compresión |
| Emulación | la misma de la sección 3.3: móvil, Moto G Power 412 × 823 DSF 1,75, red simulada, CPU 4× |
| Corridas | **18** (3 × 6 rutas), en procesos separados |
| Reportes retenidos | `C:\Users\saave\AppData\Local\Temp\gpMq2iRK\ga30aaZC\rendimiento-R86QEl\` (18 JSON + `resumen.json`), fuera del repo |

```sh
npm run build                                  # 6 page(s) built, código de salida 0
export MEDIR=scripts/medir-rendimiento.mjs
export CLI=C:/Users/saave/AppData/Local/Temp/gpMq2iRK/ga30aaZC/tmp.7ZPsiNyayH/node_modules/lighthouse/cli/index.js
node $MEDIR --puerto=4323 --lighthouse=$CLI \
  --chrome="C:/Program Files/Google/Chrome/Application/chrome.exe"
```

Código de salida **0**. Cada corrida es `lighthouse <url> --form-factor=mobile
--only-categories=performance --chrome-flags="--headless=new --no-first-run
--no-default-browser-check" --output=json --quiet`: sólo la categoría que
produce LCP y CLS, sin artefactos de medición (`--save-assets` no se usa).

El puerto 4322 que usaba la corrida anterior está tomado por un `node.exe`
ajeno a esta sesión; **no se mató ni se reinició**: sirve el mismo build
(`GET /` → 19.306 B) y el protocolo se corrió en el 4323. Tampoco hay dominio
público: todo es loopback.

La medición corresponde al build que estaba en `dist/` cuando arrancó el
protocolo: el script comprueba, antes de la primera corrida, que `GET /` entrega
exactamente los bytes de `dist/index.html` —19.306 B— y aborta si no coinciden.
Después de las 18 corridas, otro proceso de este mismo árbol de trabajo volvió a
correr el build (20:29:38): `dist/index.html` pasó a 19.352 B y la hoja del shell
cambió a `Pie.z2JoHO1V.css` (5.445 B). **Estos números no se reutilizan para ese
build nuevo**: B6 dice que la medición se repite si cambia lo que mide, y cambió.
Las cifras históricas de T7/N2 se mantienen identificadas como tales. La salida
actual de la sección 4 corresponde al auditor estático ejecutado sobre el build
posterior y no lo certifica en el navegador.

### 3.1 Resultado por ruta: mediana y peor de las dos corridas retenidas

| Ruta | LCP mediana | LCP peor | CLS mediana | CLS peor |
| --- | ---: | ---: | ---: | ---: |
| `/` | **1.604 ms** | 1.831 ms | 0,0119 | 0,0119 |
| `/carta` | **909 ms** | 913 ms | 0,0024 | 0,0024 |
| `/reservas` | **844 ms** | 902 ms | 0,0757 | **0,1511** |
| `/eventos` | **1.660 ms** | 1.665 ms | 0,0002 | 0,0002 |
| `/contacto` | **756 ms** | 756 ms | 0,0005 | 0,0006 |
| `/preguntas-frecuentes` | **761 ms** | 766 ms | 0,0349 | **0,0698** |

LCP: las seis rutas quedan por debajo de los 2.500 ms de S22, con el peor caso
(`/` 1.831 ms) a un 73 % del límite. CLS: S22 **no fija límite** y no se tocó
ninguna página para bajarlo; se informa porque estaba disponible.

### 3.2 Las 18 muestras, completas (la descartada incluida)

Cada celda es `LCP ms / CLS` de una corrida, en el orden en que se corrieron.
Las cifras se redondean para mostrarlas: el protocolo calcula las medianas
sobre las muestras originales, no sobre las cifras redondeadas de esta tabla.

| Ruta | corrida 1 (descartada) | corrida 2 | corrida 3 |
| --- | ---: | ---: | ---: |
| `/` | 1.812 / 0,0119 | 1.378 / 0,0119 | 1.831 / 0,0119 |
| `/carta` | 909 / 0,0024 | 905 / 0,0024 | 913 / 0,0024 |
| `/reservas` | 926 / 0,1511 | 902 / 0,1511 | 785 / 0,0003 |
| `/eventos` | 1.671 / 0,0002 | 1.665 / 0,0002 | 1.656 / 0,0002 |
| `/contacto` | 859 / 0,0006 | 756 / 0,0006 | 755 / 0,0004 |
| `/preguntas-frecuentes` | 754 / 0,0698 | 756 / 0,0698 | 766 / 0,0000 |

Dos cosas quedan a la vista y no se maquillan:

- **El LCP es estable.** Las 18 corridas caen en dos grupos: las rutas de texto
  (0,75–0,93 s) y las dos con foto de portada o de ambiente (`/` 1,4–1,8 s,
  `/eventos` 1,66–1,67 s). La dispersión dentro de una ruta va de 4 ms
  (`/eventos`) a 453 ms (`/`, la única con una foto de portada grande); ninguna
  se acerca al límite de 2.500 ms.
- **El CLS es bimodal en `/reservas` y en `/preguntas-frecuentes`.** No hay un
  valor «aproximado»: hay dos estados. `/reservas` da 0,1511 · 0,1511 · 0,0003 y
  `/preguntas-frecuentes` da 0,0698 · 0,0698 · 0,0000. Con dos corridas retenidas
  que no coinciden, la mediana es el punto medio (0,0757 y 0,0349) — un número
  que la página nunca mostró. Por eso el protocolo informa además el **peor**, y
  por eso conserva las tres muestras: **el peor es el que manda**.

El origen del salto está en el propio reporte (`layout-shifts`), no en una
suposición: en las dos corridas altas de `/reservas` el desplazamiento es
`body > footer.pie` con puntaje **0,1510** (el pie baja cuando termina de
acomodarse lo de arriba); en las dos altas de `/preguntas-frecuentes` es
`article.pregunta > p.pregunta__respuesta` con **0,0697** (la primera respuesta
empuja el resto de la lista). En las corridas bajas esos elementos no aparecen:
los únicos desplazamientos son de 0,0002 o menos en la cabecera.

Nota honesta sobre el descarte: en estas dos rutas la corrida que se sale **no
siempre es la primera**. Descartar la primera no elimina la inestabilidad —sirve
para sacar el calentamiento, no para elegir el número lindo—; lo que la contiene
es el peor informe junto a las muestras retenidas.

El agregado del protocolo se prueba sin abrir un navegador:
`node --test tests/protocolo-rendimiento.test.mjs` → **10 tests, 10 pasan, 0
fallan**, sobre datos sintéticos. Los tests fijan las reglas, no los números de
esta pasada: la primera de tres corridas no entra al cálculo pero se conserva,
con dos valores la mediana es el promedio, el peor es el máximo, y una ruta con
corridas de más, de menos, un reporte que no declara móvil o uno sin la métrica
numérica **fallan** con un mensaje que nombra la ruta y el motivo, en vez de
informar una mediana calculada con lo que había.

### 3.3 Corrida única de T7/N2: LCP, CLS e imágenes reales (historial)

Lo que sigue es la pasada anterior, **una sola corrida por ruta**. Los valores de
LCP y CLS de esta subsección quedaron superados por el protocolo de la sección
3; los bytes que bajó el navegador siguen siendo la única medición de ese rubro y
no se repitieron.

Protocolo exacto, igual en las seis corridas y declarado por cada reporte
(`configSettings`): **form factor `mobile`**, emulación de **Moto G Power
412 × 823 px, DSF 1,75**, red **simulada** (`throttlingMethod: simulate`,
Lantern: RTT 150 ms, 1.638,4 kbps de bajada, 675 kbps de subida, latencia de
petición 562,5 ms), **CPU 4×** (`cpuSlowdownMultiplier: 4`) y **caché fría**
(perfil de navegador nuevo por corrida). Lighthouse 13.6.0; el
`environment.hostUserAgent` de los seis reportes declara
`HeadlessChrome/158.0.0.0`, que corresponde al Chrome 158.0.8127.38 instalado.

| Ruta | LCP | CLS | FCP | TBT | Performance | Elemento LCP |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `/` | **1.806 ms** | 0,0119 | 906 ms | 13 ms | 100 | `<img>` de portada |
| `/carta` | **903 ms** | 0,00219 | 903 ms | 12 ms | 100 | párrafo de entrada (texto) |
| `/reservas` | **755 ms** | 0,1435 | 755 ms | 0 ms | 95 | párrafo de entrada (texto) |
| `/eventos` | **1.655 ms** | 0,000309 | 754 ms | 29 ms | 100 | primera `<img>` de ambiente |
| `/contacto` | **754 ms** | 0,000915 | 754 ms | 0 ms | 100 | `<h1>` (texto) |
| `/preguntas-frecuentes` | **755 ms** | 0,0499 | 755 ms | 0 ms | 100 | primera respuesta (texto) |

Las seis rutas quedan por debajo de los 2.500 ms de LCP de S22. El CLS **no**
tiene límite en S22; se informa porque estaba disponible. Dos valores merecen
quedar a la vista: `/reservas` 0,1435 y `/preguntas-frecuentes` 0,0499. No se
tocó la página para bajarlos en esta tarea. El protocolo de la sección 3 midió
esos dos rubros tres veces por ruta y encontró que son **inestables**: ver 3.2.

#### 3.3.1 Imágenes que el navegador pidió de verdad

La tabla siguiente sale de `network-requests` del mismo reporte de Lighthouse.
Los bytes son `resourceSize` (el archivo, no el transferido con cabeceras). La
columna «arriba del pliegue» usa el rectángulo del elemento LCP que publica
`lcp-breakdown-insight`; Lighthouse no expone el rectángulo de cada imagen, así
que las imágenes no-LCP se informan como **pedidas en la carga**, no como
geométricamente arriba del pliegue.

| Ruta | Referencia de navegador: imagen LCP (`currentSrc` real) | Bytes | Rectángulo del LCP | Imágenes pedidas en la carga |
| --- | --- | ---: | --- | --- |
| `/` | `/portada-parrilla…21PaSj.avif` (AVIF 828 w) | **58.239 B** | `top 723 / bottom 942` (entra parcialmente en 823 px) | 4: portada 58.239 + 3 AVIF diferidas 46.100 + 32.893 + 24.788 = 162.020 B |
| `/carta` | — (LCP de texto) | 0 B | párrafo, `250–301` | 0 imágenes de contenido (sólo `favicon.svg`, 347 B) |
| `/reservas` | — (LCP de texto) | 0 B | párrafo, `223–300` | 0 imágenes de contenido; un SVG `data:` de 263 B del control del formulario |
| `/eventos` | `/terraza-mesa-larga…Z9NJC9.avif` (AVIF 640 w) | **46.100 B** | `top 358 / bottom 843` (arriba del pliegue) | 3: la del LCP 46.100 + 32.893 + 24.788 = 103.781 B |
| `/contacto` | — (LCP de texto) | 0 B | `<h1>`, `205–279` | 0 imágenes de contenido (sólo `favicon.svg`) |
| `/preguntas-frecuentes` | — (LCP de texto) | 0 B | párrafo, `423–551` | 0 imágenes de contenido (sólo `favicon.svg`) |

En `/` las tres fotos diferidas de «El lugar» se piden igual (prioridad `Low`):
Chrome adelanta las imágenes perezosas que están a menos de su umbral. Suman
103.781 B y **no** son el primer pantallazo: están debajo del pliegue según el
layout de la página. En `/eventos`, en cambio, la primera diferida **sí** cae
arriba del pliegue: empieza en 358 px y termina en 843 px, con el viewport en
823 px. El proxy estático de aquella pasada decía 0 B; el navegador bajó 46.100
B para el LCP. Las dos restantes (32.893 + 24.788 B) se piden pero quedan por
debajo.

La observación de navegador de aquella pasada quedó así (no es veredicto):

| Ruta | Techo candidato de aquella pasada | Imagen real arriba del pliegue | Referencia de navegador (no veredicto) |
| --- | ---: | ---: | --- |
| `/` | 95.382 B | 58.239 B (portada AVIF 828 w) | dentro de 150 KB |
| `/carta` | 0 B | 0 B | sin imágenes |
| `/reservas` | 0 B | 0 B | sin imágenes |
| `/eventos` | 0 B (proxy histórico) | 46.100 B (primera AVIF 640 w) | dentro de 150 KB, pero el total pedido fue 103.781 B |
| `/contacto` | 0 B | 0 B | sin imágenes |
| `/preguntas-frecuentes` | 0 B | 0 B | sin imágenes |

Esta tabla es una **observación de navegador de una corrida del build anterior**,
no el veredicto del rubro y no una medición vigente. El rubro sigue fuera de
cobertura hasta que una corrida por ruta verifique el archivo elegido y su
geometría. En `/eventos` el total descargado (103.781 B) incluye peticiones por
debajo del viewport: los 46.100 B de la imagen LCP son la referencia geométrica,
no la suma de las tres descargas; **el total descargado no es el total
geométricamente dentro del primer pantallazo**.

## 4. Salida exacta del auditor (build actual en `dist/`)

Transcripción de `node scripts/auditar-home.mjs` sobre el build que hoy está en
`dist/` (HTML del home 19.352 B, hoja del shell 5.445 B), con **código de salida
2**: los rubros medidos están dentro de presupuesto y no hay hallazgos, pero el
rubro de imágenes queda fuera de cobertura en las seis rutas. Las tablas de la
sección 2 son del build de T7/N2; esta salida es del build posterior que ya
anotaba la sección 3.

```text
Auditoría del build local — T7/N2 · S22, S19 y S21 por página
Códigos de salida: 0 = todos los rubros medidos dentro de presupuesto · 1 = rubro excedido o hallazgo S19/S21 · 2 = medición parcial (imágenes del primer pantallazo fuera de cobertura)
Rutas generadas: 6 · / · /carta · /reservas · /eventos · /contacto · /preguntas-frecuentes

/ · dist/index.html · 19.352 B

S22 · presupuesto de primera carga (bytes sin comprimir)
  HTML + CSS + fuentes                  109.673 B ≤    204.800 B ( 200.0 KB)  OK
  JavaScript propio (inline incluido)      2.030 B ≤      3.072 B (   3.0 KB)  OK
  Imágenes del primer pantallazo        sin medir ≤    153.600 B ( 150.0 KB)  FUERA DE COBERTURA
  desglose HTML 19.352 B · CSS 5.445 B · WOFF2 84.876 B
  desglose JS inline 2.030 B · externo 0 B
  referencias medidas: 1 CSS · 2 WOFF2 · 0 JS externo (sin duplicados)
  fotos fuera del pliegue: 3 diferidas · 0 ansiosas (inventario, no veredicto)
  cobertura del rubro de imágenes: FUERA DE COBERTURA en / · sin navegador no se sabe qué cae dentro del primer viewport
  inventario de imágenes (S24, no es veredicto de S22): 1 sin diferir · techo candidato 95.382 B (mayor de 12 candidato(s); la suma 661.653 B no se reporta como rubro)
  método del inventario: bloque marcado con data-bloque-primario · la geometría y el archivo elegido requieren navegador
  evidencia de navegador: el CLI no abre navegador; las observaciones por ruta están en docs/verificacion-home.md y no convierten el proxy en veredicto

S19 · terceros, iframes y datos del visitante
  iframes 0 · recursos de terceros 0 · datos del cliente en JS 0

S21/N3 · rutas excluidas y S20 · relleno
  rutas excluidas 0 · marcadores de relleno 0

/carta · dist/carta/index.html · 30.488 B

S22 · presupuesto de primera carga (bytes sin comprimir)
  HTML + CSS + fuentes                  120.809 B ≤    204.800 B ( 200.0 KB)  OK
  JavaScript propio (inline incluido)          0 B ≤      3.072 B (   3.0 KB)  OK
  Imágenes del primer pantallazo        sin medir ≤    153.600 B ( 150.0 KB)  FUERA DE COBERTURA
  desglose HTML 30.488 B · CSS 5.445 B · WOFF2 84.876 B
  desglose JS inline 0 B · externo 0 B
  referencias medidas: 1 CSS · 2 WOFF2 · 0 JS externo (sin duplicados)
  fotos fuera del pliegue: 0 diferidas · 0 ansiosas (inventario, no veredicto)
  cobertura del rubro de imágenes: FUERA DE COBERTURA en /carta · sin navegador no se sabe qué cae dentro del primer viewport
  inventario de imágenes (S24, no es veredicto de S22): 0 sin diferir · techo candidato 0 B (mayor de 0 candidato(s); la suma 0 B no se reporta como rubro)
  método del inventario: proxy estático, imágenes sin loading="lazy" · la geometría y el archivo elegido requieren navegador
  evidencia de navegador: el CLI no abre navegador; las observaciones por ruta están en docs/verificacion-home.md y no convierten el proxy en veredicto

S19 · terceros, iframes y datos del visitante
  iframes 0 · recursos de terceros 0 · datos del cliente en JS 0

S21/N3 · rutas excluidas y S20 · relleno
  rutas excluidas 0 · marcadores de relleno 0

/reservas · dist/reservas/index.html · 9.308 B

S22 · presupuesto de primera carga (bytes sin comprimir)
  HTML + CSS + fuentes                   99.629 B ≤    204.800 B ( 200.0 KB)  OK
  JavaScript propio (inline incluido)      3.045 B ≤      3.072 B (   3.0 KB)  OK
  Imágenes del primer pantallazo        sin medir ≤    153.600 B ( 150.0 KB)  FUERA DE COBERTURA
  desglose HTML 9.308 B · CSS 5.445 B · WOFF2 84.876 B
  desglose JS inline 3.045 B · externo 0 B
  referencias medidas: 1 CSS · 2 WOFF2 · 0 JS externo (sin duplicados)
  fotos fuera del pliegue: 0 diferidas · 0 ansiosas (inventario, no veredicto)
  cobertura del rubro de imágenes: FUERA DE COBERTURA en /reservas · sin navegador no se sabe qué cae dentro del primer viewport
  inventario de imágenes (S24, no es veredicto de S22): 0 sin diferir · techo candidato 0 B (mayor de 0 candidato(s); la suma 0 B no se reporta como rubro)
  método del inventario: proxy estático, imágenes sin loading="lazy" · la geometría y el archivo elegido requieren navegador
  evidencia de navegador: el CLI no abre navegador; las observaciones por ruta están en docs/verificacion-home.md y no convierten el proxy en veredicto

S19 · terceros, iframes y datos del visitante
  iframes 0 · recursos de terceros 0 · datos del cliente en JS 0

S21/N3 · rutas excluidas y S20 · relleno
  rutas excluidas 0 · marcadores de relleno 0

/eventos · dist/eventos/index.html · 8.727 B

S22 · presupuesto de primera carga (bytes sin comprimir)
  HTML + CSS + fuentes                   99.048 B ≤    204.800 B ( 200.0 KB)  OK
  JavaScript propio (inline incluido)          0 B ≤      3.072 B (   3.0 KB)  OK
  Imágenes del primer pantallazo        sin medir ≤    153.600 B ( 150.0 KB)  FUERA DE COBERTURA
  desglose HTML 8.727 B · CSS 5.445 B · WOFF2 84.876 B
  desglose JS inline 0 B · externo 0 B
  referencias medidas: 1 CSS · 2 WOFF2 · 0 JS externo (sin duplicados)
  fotos fuera del pliegue: 3 diferidas · 0 ansiosas (inventario, no veredicto)
  cobertura del rubro de imágenes: FUERA DE COBERTURA en /eventos · sin navegador no se sabe qué cae dentro del primer viewport
  inventario de imágenes (S24, no es veredicto de S22): 0 sin diferir · techo candidato 0 B (mayor de 0 candidato(s); la suma 0 B no se reporta como rubro)
  método del inventario: proxy estático, imágenes sin loading="lazy" · la geometría y el archivo elegido requieren navegador
  evidencia de navegador: el CLI no abre navegador; las observaciones por ruta están en docs/verificacion-home.md y no convierten el proxy en veredicto

S19 · terceros, iframes y datos del visitante
  iframes 0 · recursos de terceros 0 · datos del cliente en JS 0

S21/N3 · rutas excluidas y S20 · relleno
  rutas excluidas 0 · marcadores de relleno 0

/contacto · dist/contacto/index.html · 6.932 B

S22 · presupuesto de primera carga (bytes sin comprimir)
  HTML + CSS + fuentes                   97.253 B ≤    204.800 B ( 200.0 KB)  OK
  JavaScript propio (inline incluido)          0 B ≤      3.072 B (   3.0 KB)  OK
  Imágenes del primer pantallazo        sin medir ≤    153.600 B ( 150.0 KB)  FUERA DE COBERTURA
  desglose HTML 6.932 B · CSS 5.445 B · WOFF2 84.876 B
  desglose JS inline 0 B · externo 0 B
  referencias medidas: 1 CSS · 2 WOFF2 · 0 JS externo (sin duplicados)
  fotos fuera del pliegue: 0 diferidas · 0 ansiosas (inventario, no veredicto)
  cobertura del rubro de imágenes: FUERA DE COBERTURA en /contacto · sin navegador no se sabe qué cae dentro del primer viewport
  inventario de imágenes (S24, no es veredicto de S22): 0 sin diferir · techo candidato 0 B (mayor de 0 candidato(s); la suma 0 B no se reporta como rubro)
  método del inventario: proxy estático, imágenes sin loading="lazy" · la geometría y el archivo elegido requieren navegador
  evidencia de navegador: el CLI no abre navegador; las observaciones por ruta están en docs/verificacion-home.md y no convierten el proxy en veredicto

S19 · terceros, iframes y datos del visitante
  iframes 0 · recursos de terceros 0 · datos del cliente en JS 0

S21/N3 · rutas excluidas y S20 · relleno
  rutas excluidas 0 · marcadores de relleno 0

/preguntas-frecuentes · dist/preguntas-frecuentes/index.html · 6.581 B

S22 · presupuesto de primera carga (bytes sin comprimir)
  HTML + CSS + fuentes                   96.902 B ≤    204.800 B ( 200.0 KB)  OK
  JavaScript propio (inline incluido)          0 B ≤      3.072 B (   3.0 KB)  OK
  Imágenes del primer pantallazo        sin medir ≤    153.600 B ( 150.0 KB)  FUERA DE COBERTURA
  desglose HTML 6.581 B · CSS 5.445 B · WOFF2 84.876 B
  desglose JS inline 0 B · externo 0 B
  referencias medidas: 1 CSS · 2 WOFF2 · 0 JS externo (sin duplicados)
  fotos fuera del pliegue: 0 diferidas · 0 ansiosas (inventario, no veredicto)
  cobertura del rubro de imágenes: FUERA DE COBERTURA en /preguntas-frecuentes · sin navegador no se sabe qué cae dentro del primer viewport
  inventario de imágenes (S24, no es veredicto de S22): 0 sin diferir · techo candidato 0 B (mayor de 0 candidato(s); la suma 0 B no se reporta como rubro)
  método del inventario: proxy estático, imágenes sin loading="lazy" · la geometría y el archivo elegido requieren navegador
  evidencia de navegador: el CLI no abre navegador; las observaciones por ruta están en docs/verificacion-home.md y no convierten el proxy en veredicto

S19 · terceros, iframes y datos del visitante
  iframes 0 · recursos de terceros 0 · datos del cliente en JS 0

S21/N3 · rutas excluidas y S20 · relleno
  rutas excluidas 0 · marcadores de relleno 0

Auditoría: rubros medidos dentro de presupuesto y sin terceros ni iframes; imágenes del primer pantallazo fuera de cobertura.
Código de salida 2 (medición parcial). 0 sólo cuando todos los rubros están medidos.
```

El 2 no es una falla: es la marca de medición parcial. Un rubro medido excedido
o un hallazgo de S19/S21 sigue saliendo con 1, y 0 sólo se emite cuando todos
los rubros están medidos.

No hubo hallazgos de S19 ni de S21 en ninguna ruta: cero iframes, cero recursos
de terceros, cero datos del visitante en el JavaScript propio, cero enlaces a
`/el-lugar` (la única ruta de `RUTAS_EXCLUIDAS`, definida una sola vez en
`src/lib/rutas.ts` y reexportada por el auditor) y cero marcadores de relleno.

## 5. S19 · sin analítica ni terceros, por página

El auditor revisa el HTML y el JavaScript propio de cada ruta. Las seis rutas
dan **0 iframes, 0 recursos de terceros y 0 usos de datos del visitante**
(`document.cookie`, `localStorage`, `sessionStorage`, `indexedDB`,
`sendBeacon`, `XMLHttpRequest`, `fetch(`). Lighthouse no encontró terceros en
ninguna corrida: las únicas peticiones fueron al mismo `127.0.0.1:4322`.

El mapa de `/contacto` sigue siendo un enlace, no un iframe. No se tocó ninguna
página en esta tarea.

## 6. N3/S21 · una sola lista de rutas excluidas

`RUTAS_EXCLUIDAS` se define una vez en `src/lib/rutas.ts` y el auditor la
importa; no hay una copia local en `scripts/auditar-home.mjs`. La lista sólo
contiene `/el-lugar`, que no existe en el build y ninguna página enlaza. El
auditor revisa las seis rutas y no encontró enlaces a esa ruta.

## 7. Suite completa

`node --test "tests/**/*.test.mjs"` → **185 tests, 185 pasan, 0 fallan**.
Incluye `tests/auditor-rutas.test.mjs`, que prueba con un build sintético de dos
rutas que una hoja, una fuente o un `.js` que la ruta no referencia no entra en
su rubro, que los archivos repetidos se cuentan una vez, que el `<style>` inline
no se suma dos veces y que el JSON-LD no cuenta como JavaScript. Desde T10 el
mismo archivo comprueba que el rubro de imágenes queda **fuera de cobertura**
en cada ruta, con o sin candidatos emitidos, que el inventario de S24 se
conserva aparte y que el CLI distingue 0, 2 y 1. También audita el build real
por ruta y comprueba que `/reservas` mide su JavaScript inline dentro de los
3.072 B de S22.

T9 agregó `tests/protocolo-rendimiento.test.mjs` (**10 tests**): `node --test
tests/protocolo-rendimiento.test.mjs` → 10 pasan, 0 fallan. Las 18 corridas de
LCP y CLS de la sección 3 y sus muestras quedan intactas; son del build
anterior y no se repitieron en T10.

## 8. Límites de esta verificación

- El LCP es de red **simulada** en un equipo de escritorio, no de un celular real
  en Villavicencio. Es el protocolo que pide S22 y se informa como tal.
- El rubro de imágenes **no tiene veredicto estático**: el CLI lo declara fuera
  de cobertura en cada ruta (T10) y no publica 0 B ni un pase por proxy. La
  observación de navegador de la sección 3.3 —una corrida del build anterior—
  informa el `currentSrc` y los bytes que pidió Lighthouse, pero no se usa como
  certificación vigente. En `/eventos` el total pedido (103.781 B) incluye
  imágenes por debajo del viewport; el total descargado no es el total
  geométricamente dentro del primer pantallazo.
- Lighthouse no publica el rectángulo de cada imagen. Se informa el rectángulo
  del elemento LCP y las imágenes **pedidas** en la carga; dos de las tres fotos
  de `/eventos` y las tres de «El lugar» del home se saben pedidas, pero no se
  clasifican geométricamente una por una. Queda como **no verificado** cuánto de
  cada una entra exactamente en el primer viewport.
- El CLS de `/reservas` (0,1511 en dos de tres corridas, 0,0003 en la tercera) y
  el de `/preguntas-frecuentes` (0,0698 y 0,0698, 0,0000 en la tercera) se
  informan con mediana, peor y las tres muestras, sin veredicto: S22 no fija
  límite de CLS y no se tocó ninguna página para bajarlo. Que un valor no se
  repita no se declara «no medible»: se informa el peor de las corridas
  retenidas, que es el que reproduce el estado malo.
- El protocolo de T9 corre **tres** corridas por ruta, no más. Con dos corridas
  retenidas que discrepan (CLS de `/reservas`), la mediana es el punto medio y no
  describe ninguno de los dos estados; el número que se sostiene es el peor. Si
  en una próxima iteración hace falta saber cuál de los dos estados es el normal,
  hace falta un protocolo con más corridas, y eso no se decide acá.
- No se midió contra Netlify ni contra un CDN: es el build local servido por
  `http-server` sobre loopback.
- Sigue pendiente la validación con origen público del sitemap y de `robots.txt`
  (S17): no hay dominio.
- No se verificó con lector de pantalla real ni en un dispositivo físico.
- El arnés de Lighthouse y los seis reportes JSON viven en el temporal del
  sistema, fuera del repo; no se commiteó ningún artefacto de medición.

## Historial: medición anterior del home (T10/T11/T12)

Esta sección conserva la medición que reemplazó T12, para que el cambio de
instrumento y de build no se pierda. **No son los números de esta pasada**: son
de un build anterior, con otra hoja y otro HTML.

- T10 midió un build **sin foto de portada**: 0 B de imágenes en el primer
  pantallazo y LCP de texto de 911,6 ms.
- T11 publicó la portada de S24 y midió con Lighthouse 13.6.0 móvil (caché fría,
  red simulada, CPU 4×): **LCP 2.033 ms y 1.654 ms**, **CLS 0,00049 y 0,0237**,
  mayor candidato emitido 95.382 B, archivo cargado a 390 × 844 DSF 3 =
  75.671 B. Todo dentro de S22.
- T12 encontró que `scripts/auditar-home.mjs` sumaba los doce candidatos del
  `srcset` (238.347 B de los cuatro JPEG: 27.244 + 44.959 + 70.762 + 95.382) y
  daba un veredicto falso de excedido. El rubro pasó a medirse por candidato y
  el comando terminó en 0. El documento de esa pasada informaba además
  HTML 13.946 B, CSS 9.116 B, WOFF2 84.876 B, total 107.938 B y JavaScript
  propio 2.030 B.
- T7/N2 mide cada ruta por separado. El home cambió a HTML
  19.306 B + CSS 4.293 B + WOFF2 84.876 B = 108.475 B porque el shell pasó a
  una sola hoja compartida y el HTML creció con la navegación de seis rutas.
  El techo de imágenes del home sigue en 95.382 B y el LCP de esa pasada, **de
  una sola corrida**, fue 1.806 ms.
- T9/B6 (sección 3) reemplazó la corrida suelta por **tres corridas frías por
  ruta**, con la primera descartada, mediana y peor para LCP y CLS, y las tres
  muestras retenidas. El CLS 0,1435 de `/reservas` que aparece en la tabla de
  3.3 **no era reproducible**: quien revisó el resultado corrió la página cuatro
  veces por su cuenta y obtuvo 0,0 con cero elementos desplazados. Las tres
  corridas del protocolo explican las dos observaciones: 0,1511 en dos corridas
  y 0,0003 en la otra. Ninguna de las dos lecturas era falsa; faltaba medir más
  de una vez. El reporte de T9 no editó ninguna página.
- T10 declara el rubro de imágenes **fuera de cobertura** por ruta en vez de
  certificarlo con el proxy estático. El inventario de candidatos queda como
  defensa de S24 y el CLI pasa a distinguir 0 (medición completa), 2 (parcial)
  y 1 (falla medida o hallazgo de S19/S21). Las 18 muestras de T9 no se
  repitieron: siguen siendo del build anterior.
