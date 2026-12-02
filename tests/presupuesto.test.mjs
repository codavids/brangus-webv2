import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  LIMITES,
  RUTAS_EXCLUIDAS,
  archivos,
  auditarBuild,
  bloquePrimario,
  evaluarPresupuesto,
  leerBuild,
  medirImagenes,
  medirPresupuesto,
} from '../scripts/auditar-home.mjs';

/**
 * Presupuesto de la primera carga (S22) y terceros (S19) medidos sobre el build
 * de `dist/`, sin red y sin comprimir: lo que el navegador recibe del servidor
 * local es el archivo tal cual.
 *
 * S22 acota las imágenes del primer pantallazo al **archivo que el navegador
 * pide**, es decir al mayor candidato emitido del `srcset`, y nunca a la suma de
 * todos los candidatos: sumarlos cuenta archivos que ningún navegador descarga.
 * La portada de S24 es la única imagen de ese rubro y acá se lee por candidato.
 *
 * El LCP no se mide acá —necesita navegador y red simulada— y se documenta con
 * su protocolo en `docs/verificacion-home.md`; el test sólo exige que ese
 * número exista, declare el método y siga por debajo de 2,5 s.
 *
 * Cada auditor tiene su caso sintético: si el chequeo dejara de mirar lo que
 * dice mirar, el test de sensibilidad lo delata.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => readFileSync(path.join(raiz, rel), 'utf8');

function build() {
  assert.ok(existsSync(path.join(raiz, 'dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  return leerBuild(raiz);
}

const rubro = (medido, id) => evaluarPresupuesto(medido).find((r) => r.id === id);

/** Imágenes emitidas al build, para armar casos sintéticos con bytes reales. */
function imagenesDelBuild() {
  const encontradas = archivos('dist', raiz).filter((archivo) => /\.(?:avif|webp|jpe?g)$/.test(archivo));
  assert.ok(encontradas.length >= 2, 'el build no emitió las imágenes de S15/S24 en dist/');
  return encontradas.map((archivo) => `/${archivo.replace(/^dist\//, '')}`);
}

function imagenDelBuild() {
  return imagenesDelBuild()[0];
}

const bytesDeURL = (url) => statSync(path.join(raiz, 'dist', url.replace(/^\//, ''))).size;

const htmlSintetico = (dentro, fuera = '') =>
  `<main><section class="hero" data-bloque-primario>${dentro}</section>${fuera}</main>`;

test('S22 · HTML, CSS y fuentes suman ≤ 200 KB sin comprimir', () => {
  const medido = medirPresupuesto(build());
  const total = rubro(medido, 'html-css-fuentes');
  const { html, css, fuentes } = total.desglose;
  assert.ok(
    total.ok,
    `HTML + CSS + fuentes = ${total.bytes} B (> ${LIMITES.htmlCssFuentes} B): html=${html}, css=${css}, fuentes=${fuentes}`,
  );
  assert.ok(html > 0 && css > 0 && fuentes > 0, 'el rubro no puede medir cero en un build real');
});

test('S22 · el JavaScript propio, inline incluido, pesa ≤ 3 KB', () => {
  const construido = build();
  const total = rubro(medirPresupuesto(construido), 'js-propio');
  assert.ok(total.ok, `JavaScript propio = ${total.bytes} B (> ${LIMITES.jsPropio} B)`);
  assert.equal(construido.scriptsExternos.length, 0, 'el home no debe emitir archivos .js propios');
  assert.ok(construido.scriptsInline.length > 0, 'se espera al menos el script del estado inline');
  // El literal del JSON-LD no es JavaScript: si se contara, inflaría el rubro.
  assert.ok(
    !construido.scriptsInline.some((script) => /application\/ld\+json/.test(script.codigo)),
    'el JSON-LD entró en la cuenta de JavaScript propio',
  );
});

test('S22 · el primer pantallazo baja una sola foto y se mide por candidato, no por suma', () => {
  const construido = build();
  const imagenes = construido.imagenes;
  assert.equal(imagenes.primerPantallazo.cantidad, 1, 'el primer bloque publica una sola foto (S24)');

  const [portada] = imagenes.primerPantallazo.imagenes;
  assert.equal(portada.enPrimerBloque, true, 'la portada no se contó en el primer bloque');
  assert.equal(portada.diferida, false, 'la portada está diferida y es el LCP del primer bloque');
  assert.ok(portada.archivos.length > 1, 'la portada emite un srcset: el rubro no puede leerse de un solo archivo');
  assert.ok(portada.rango[0] > 0, `la portada no emitió candidatos: ${portada.alt}`);
  assert.ok(
    portada.rango[1] <= LIMITES.imagenesPrimerPantallazo,
    `el mayor candidato de la portada pesa ${portada.rango[1]} B (> ${LIMITES.imagenesPrimerPantallazo} B)`,
  );

  assert.equal(imagenes.ansiosasFueraDelPliegue.length, 0, 'alguna foto fuera del pliegue se pide sin loading="lazy"');
  assert.equal(imagenes.diferidas.length, 3, 'se esperan las tres fotos de «El lugar» diferidas');
  for (const foto of imagenes.diferidas) {
    assert.ok(foto.rango[0] > 0, `la foto diferida sin candidatos emitidos: ${foto.alt}`);
  }
});

test('S22 · con srcset, el rubro de imágenes es el mayor candidato y no la suma', () => {
  const porTamano = imagenesDelBuild().sort((a, b) => bytesDeURL(a) - bytesDeURL(b));
  const primera = porTamano[0];
  const segunda = porTamano[porTamano.length - 1];
  assert.ok(bytesDeURL(segunda) > bytesDeURL(primera), 'el build no tiene dos candidatos de distinto peso para el caso sintético');
  const img = `<img src="${primera}" srcset="${primera} 480w, ${segunda} 980w" alt="Foto de prueba" width="980" height="588">`;
  const medido = medirImagenes(htmlSintetico(img), raiz);
  const [portada] = medido.primerPantallazo.imagenes;

  assert.equal(portada.rango[1], Math.max(bytesDeURL(primera), bytesDeURL(segunda)), 'el rango no informa el mayor candidato');
  assert.equal(portada.bytes, bytesDeURL(primera) + bytesDeURL(segunda), 'la suma del srcset cuenta archivos que el navegador no pide');
  assert.ok(portada.bytes > portada.rango[1], 'el caso sintético no distingue suma de candidato');
});

test('S22 · sólo las imágenes del primer bloque cuentan para el primer pantallazo', () => {
  const foto = `<img src="${imagenDelBuild()}" alt="Foto de prueba" width="960" height="1280">`;
  const dentro = medirImagenes(htmlSintetico(foto), raiz);
  assert.ok(dentro.primerPantallazo.bytes > 0, 'la imagen del primer bloque no se contó');

  const fuera = medirImagenes(htmlSintetico('', foto), raiz);
  assert.equal(fuera.primerPantallazo.bytes, 0, 'la imagen fuera del primer bloque se contó en el primer pantallazo');
  assert.equal(fuera.ansiosasFueraDelPliegue.length, 1, 'la foto sin loading="lazy" no se marcó como ansiosa');

  const diferida = medirImagenes(htmlSintetico('', foto.replace('>', ' loading="lazy">')), raiz);
  assert.equal(diferida.ansiosasFueraDelPliegue.length, 0, 'loading="lazy" no sacó la foto del rubro ansioso');
  assert.equal(diferida.diferidas.length, 1, 'loading="lazy" no marcó la foto como diferida');

  assert.throws(() => bloquePrimario('<main><section class="hero"></section></main>'), /data-bloque-primario/);
});

test('S22 · el auditor marca excedido cualquier rubro por encima de su límite', () => {
  const medido = {
    rubros: [
      { id: 'html-css-fuentes', etiqueta: 'HTML + CSS + fuentes', bytes: LIMITES.htmlCssFuentes + 1, limite: LIMITES.htmlCssFuentes },
      { id: 'js-propio', etiqueta: 'JavaScript propio', bytes: LIMITES.jsPropio, limite: LIMITES.jsPropio },
      { id: 'imagenes-primer-pantallazo', etiqueta: 'Imágenes del primer pantallazo', bytes: 0, limite: LIMITES.imagenesPrimerPantallazo },
    ],
  };
  const veredictos = evaluarPresupuesto(medido);
  assert.equal(veredictos[0].ok, false, 'un byte por encima del límite debe fallar');
  assert.equal(veredictos[1].ok, true, 'exactamente el límite está dentro del presupuesto');
  // T10: el rubro de imágenes no se certifica con bytes estáticos, ni siquiera 0.
  assert.equal(veredictos[2].estado, 'fuera-de-cobertura', 'el rubro de imágenes se verificó sin evidencia de navegador');
  assert.equal(veredictos[2].ok, null, 'un rubro fuera de cobertura no puede reportarse como pase');
});

test('S19 · el build no carga iframes ni recursos de terceros', () => {
  const auditado = auditarBuild(build());
  assert.equal(auditado.iframes, 0, 'el home carga un iframe sin toque explícito');
  assert.deepEqual(auditado.terceros, [], `recursos o analítica de terceros: ${auditado.terceros.join(', ')}`);
  assert.deepEqual(auditado.datosDelCliente, [], `el JS propio toca datos del visitante: ${auditado.datosDelCliente.join(', ')}`);
});

test('S19 · el auditor detecta iframes, terceros y datos del visitante inyectados', () => {
  const base = build();
  const conIframe = auditarBuild({ ...base, html: `${base.html}<iframe src="https://maps.example.com/x"></iframe>` });
  assert.equal(conIframe.iframes, 1, 'no detectó el iframe');

  const conTercero = auditarBuild({
    ...base,
    html: base.html.replace('</head>', '<script src="https://cdn.ejemplo.com/a.js"></script></head>'),
  });
  assert.ok(conTercero.terceros.includes('https://cdn.ejemplo.com/a.js'), 'no detectó el script de terceros');

  const conAnalitica = auditarBuild({ ...base, html: base.html.replace('</body>', '<script>gtag("config","G-1")</script></body>') });
  assert.ok(conAnalitica.terceros.includes('gtag('), 'no detectó la analítica inline');

  const conCookie = auditarBuild({
    ...base,
    scriptsInline: [...base.scriptsInline, { posicion: 99, bytes: 20, codigo: 'document.cookie = "a=1"' }],
  });
  assert.deepEqual(conCookie.datosDelCliente, ['document.cookie'], 'no detectó el uso de cookies propio');
});

test('S21 · el build no enlaza rutas fuera de I1 ni publica relleno', () => {
  const auditado = auditarBuild(build());
  assert.deepEqual(auditado.rutasExcluidas, [], `rutas que no existen en I1: ${auditado.rutasExcluidas.join(', ')}`);
  for (const ruta of RUTAS_EXCLUIDAS) {
    assert.ok(!auditado.enlacesInternos.includes(ruta), `el home enlaza ${ruta}`);
  }
  assert.deepEqual(auditado.marcadoresDeRelleno, [], `texto de relleno publicado: ${auditado.marcadoresDeRelleno.join(', ')}`);
  // La navegación primaria enlaza cada página generada además del CTA del
  // primer bloque: el conjunto de destinos internos es el de las páginas del
  // build, en los dos sentidos de B1 —al existir `/reservas` su enlace entra, y
  // una ruta que el build no generó no puede entrar—. La lista no se codifica
  // acá: se descubre, así que T2–T6 no tienen que reescribir este bloque.
  const paginasDelBuild = archivos('dist', raiz)
    .filter((archivo) => archivo.endsWith('/index.html'))
    .map((archivo) => `/${archivo.replace(/^dist\//, '').replace(/index\.html$/, '')}`)
    .map((rutaPublica) => rutaPublica.replace(/\/$/, '') || '/')
    .sort();
  assert.deepEqual(
    [...new Set(auditado.enlacesInternos)].sort(),
    paginasDelBuild,
    'el home enlaza exactamente las páginas que el build generó',
  );
});

test('S22 · la medición de LCP queda documentada con número, equipo y protocolo', () => {
  const documento = path.join('docs', 'verificacion-home.md');
  assert.ok(existsSync(path.join(raiz, documento)), `falta ${documento} con el resultado de la medición`);
  const texto = leer(documento);

  const lcp = /LCP[^\n]*?(\d+(?:[.,]\d+)?)\s*ms/i.exec(texto);
  assert.ok(lcp, 'el documento no reporta el LCP en milisegundos');
  const milisegundos = Number(lcp[1].replace(',', '.'));
  assert.ok(milisegundos > 0 && milisegundos < 2500, `el LCP documentado no baja de 2,5 s: ${milisegundos} ms`);

  assert.match(texto, /simulate/, 'el documento no declara la simulación de red de Lighthouse');
  assert.match(texto, /4\s*×|4x/, 'el documento no declara la ralentización de CPU 4×');
  assert.match(texto, /Chrome\s+\d+\.\d+\.\d+\.\d+/, 'el documento no declara la versión exacta del navegador');
  assert.match(texto, /Lighthouse\s+\d+\.\d+\.\d+/, 'el documento no declara la versión de Lighthouse');
  assert.match(texto, /127\.0\.0\.1/, 'el documento no declara que la medición fue sobre loopback');
});

test('S22/S19 · la medición no deja capturas ni cachés en el repo', () => {
  // Las capturas de S23 y los reportes de Lighthouse viven en el temporal del
  // sistema; en el repo sólo quedan el script y este test.
  const artefactos = [
    ...readdirSync(raiz).filter((entrada) => /^(?:capturas|\.lighthouseci|\.codegraph|\.cache)$/i.test(entrada)),
    ...readdirSync(path.join(raiz, 'scripts')).filter((archivo) => !archivo.endsWith('.mjs')),
  ];
  assert.deepEqual(artefactos, [], `hay artefactos de medición en el repo: ${artefactos.join(', ')}`);
});
