import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  LIMITES,
  RUTAS_EXCLUIDAS,
  auditarBuild,
  codigoDeSalida,
  evaluarPresupuesto,
  leerBuild,
  leerRutas,
  medirImagenes,
  medirPresupuesto,
  reporte,
} from '../scripts/auditar-home.mjs';

/**
 * Auditoría por ruta (N2, B6) — S22/S19/S21 medidos sobre los archivos que cada
 * página referencia, no sobre la suma de `dist/`.
 *
 * El caso sintético arma dos rutas con hojas, fuentes, JavaScript e imágenes
 * distintas. Así se prueba lo que un build real no separa: una hoja que existe
 * en `dist/` pero la ruta no enlaza no puede entrar en su rubro, una fuente
 * entra sólo si la CSS referenciada la declara, y un archivo repetido se cuenta
 * una vez. El HTML incluye su `<style>` y su `<script>` inline: el rubro de CSS
 * no puede volver a sumar el `<style>`, porque ya está dentro de `htmlBytes`.
 *
 * El build real se audita aparte, sin fijar números: la ruta `/reservas` es la
 * que más se acerca al límite de JavaScript propio (3 KB) y se comprueba que
 * cada página generada quede dentro de los tres rubros de S22 y sin hallazgos
 * de S19/S21.
 */
const raizDelRepo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let raiz;
let rutas;

const escribir = (rel, contenido) => {
  const destino = path.join(raiz, rel);
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, contenido);
};

const imagen = (rel, bytes) => escribir(rel, Buffer.alloc(bytes, 1));

/** HTML de una ruta sintética: cada una enlaza su propia hoja y su propio script. */
function htmlDeRuta({ hoja, inline, imagenes, ld = false }) {
  return `<!DOCTYPE html><html lang="es"><head>`
    + `<link rel="stylesheet" href="${hoja}"><link rel="stylesheet" href="${hoja}">`
    + `<style>.x{background:url(${hoja === '/_astro/a.css' ? '/_astro/a.woff2' : '/_astro/b.woff2'})format("woff2")}</style>`
    + (ld ? '<script type="application/ld+json">{"@type":"WebPage"}</script>' : '')
    + `<script type="module">${inline}</script>`
    + `</head><body>${imagenes.map(({ src, srcset, lazy, alt }) =>
      `<img src="${src}" srcset="${srcset}" alt="${alt}"${lazy ? ' loading="lazy"' : ''} width="960" height="640">`).join('')}`
    + '</body></html>';
}

before(() => {
  raiz = mkdtempSync(path.join(tmpdir(), 'auditor-rutas-'));
  const cascada = (fuente) => `@font-face{src:url(${fuente})format("woff2")}`
    + `@font-face{src:url(${fuente})format("woff2")}`
    + '.x{color:var(--color-texto)}';

  // Hojas y fuentes de cada ruta, más archivos que ninguna ruta referencia.
  escribir('dist/_astro/a.css', cascada('/_astro/a.woff2'));
  escribir('dist/_astro/b.css', cascada('/_astro/b.woff2'));
  escribir('dist/_astro/sin-uso.css', '.nada{}');
  escribir('dist/_astro/a.woff2', 'a');
  escribir('dist/_astro/b.woff2', 'bb');
  escribir('dist/_astro/sin-uso.woff2', 'sin-uso');
  escribir('dist/_astro/ruta.js', 'console.log("otra");');
  escribir('dist/_astro/sin-uso.js', 'console.log("nadie");');

  // Imágenes: distintos pesos para que el techo estático sea observable.
  imagen('dist/_astro/a-480.avif', 480);
  imagen('dist/_astro/a-640.avif', 640);
  imagen('dist/_astro/a-960.avif', 960);
  imagen('dist/_astro/b-480.avif', 480);

  escribir('dist/index.html', htmlDeRuta({
    hoja: '/_astro/a.css',
    inline: 'console.log("home-inline");',
    ld: true,
    imagenes: [
      {
        src: '/_astro/a-960.avif',
        srcset: '/_astro/a-480.avif 480w, /_astro/a-960.avif 960w, /_astro/a-960.avif 960w',
        alt: 'Portada sintética del home',
      },
    ],
  }).replace('<body>', '<body><section class="hero" data-bloque-primario>')
    .replace('</section>', '</section>')
    .replace('</body>', '</section></body>'));

  // La portada tiene que quedar dentro del bloque marcado, no antes.
  const home = readFileSync(path.join(raiz, 'dist/index.html'), 'utf8');
  const imagenHome = home.match(/<img\b[^>]*>/)?.[0] ?? '';
  const sinImagen = home.replace(imagenHome, '');
  escribir('dist/index.html', sinImagen.replace('</section>', `${imagenHome}</section>`));

  escribir('dist/otra/index.html', htmlDeRuta({
    hoja: '/_astro/b.css',
    inline: 'console.log("otra-inline");',
    imagenes: [
      {
        src: '/_astro/b-480.avif',
        srcset: '/_astro/b-480.avif 480w',
        alt: 'Foto ansiosa de otra ruta',
      },
      {
        src: '/_astro/a-960.avif',
        srcset: '/_astro/a-480.avif 480w, /_astro/a-960.avif 960w',
        lazy: true,
        alt: 'Foto diferida de otra ruta',
      },
    ],
  }).replace('</body>', '<script src="/_astro/ruta.js"></script></body>'));

  rutas = leerRutas(raiz);
});

after(() => {
  if (raiz) rmSync(raiz, { recursive: true, force: true });
});

const bytes = (rel) => readFileSync(path.join(raiz, rel)).length;
const deRuta = (ruta) => rutas.find((build) => build.ruta === ruta);
const rubro = (medido, id) => evaluarPresupuesto(medido).find((r) => r.id === id);

test('N2 · el auditor descubre cada ruta generada y no lee dist/ como un solo agregado', () => {
  assert.deepEqual(rutas.map((build) => build.ruta), ['/', '/otra']);
  assert.equal(deRuta('/').archivo, 'dist/index.html');
  assert.equal(deRuta('/otra').archivo, 'dist/otra/index.html');

  // `leerBuild` sigue siendo el consumidor por defecto del home: devuelve su ruta.
  const home = leerBuild(raiz);
  assert.equal(home.ruta, '/');
  assert.deepEqual(home.css.map(({ archivo }) => archivo), ['_astro/a.css']);
  assert.deepEqual(home.fuentes.map(({ archivo }) => archivo), ['_astro/a.woff2']);
});

test('N2 · cada ruta mide sólo las hojas y fuentes que referencia, deducidas una vez', () => {
  const home = deRuta('/');
  const otra = deRuta('/otra');

  // La hoja está enlazada dos veces y la fuente declarada dos veces en la CSS:
  // el rubro cuenta el archivo una sola vez.
  assert.deepEqual(home.css.map(({ archivo }) => archivo), ['_astro/a.css']);
  assert.deepEqual(home.fuentes.map(({ archivo }) => archivo), ['_astro/a.woff2']);
  assert.deepEqual(otra.css.map(({ archivo }) => archivo), ['_astro/b.css']);
  assert.deepEqual(otra.fuentes.map(({ archivo }) => archivo), ['_astro/b.woff2']);

  // `sin-uso.css`, `sin-uso.woff2` y `sin-uso.js` existen en dist/ y no entran:
  // el rubro es el de la ruta, no el del directorio del build.
  const totalHome = rubro(medirPresupuesto(home), 'html-css-fuentes');
  assert.equal(totalHome.bytes, home.htmlBytes + bytes('dist/_astro/a.css') + bytes('dist/_astro/a.woff2'));
  assert.ok(totalHome.bytes < home.htmlBytes + bytes('dist/_astro/a.css') + bytes('dist/_astro/b.woff2'));
  assert.equal(totalHome.desglose.css, bytes('dist/_astro/a.css'));
  assert.equal(totalHome.desglose.fuentes, bytes('dist/_astro/a.woff2'));

  const totalOtra = rubro(medirPresupuesto(otra), 'html-css-fuentes');
  assert.equal(totalOtra.bytes, otra.htmlBytes + bytes('dist/_astro/b.css') + bytes('dist/_astro/b.woff2'));
});

test('N2 · el CSS inline no se suma dos veces y el JS propio no cuenta el JSON-LD', () => {
  const home = deRuta('/');
  const medido = medirPresupuesto(home);

  // El `<style>` ya vive dentro de htmlBytes: el rubro de CSS sólo suma hojas
  // enlazadas. Si se sumara aparte, el mismo byte entraría dos veces.
  const estiloInline = home.html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i)?.[1] ?? '';
  assert.ok(estiloInline.length > 0, 'el caso sintético no tiene CSS inline');
  assert.equal(medido.rubros[0].desglose.css, bytes('dist/_astro/a.css'));
  assert.ok(!home.css.some(({ archivo }) => archivo === home.archivo));

  const js = rubro(medido, 'js-propio');
  const inlineEsperado = [...home.html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, atributos]) => !/application\/ld\+json/i.test(atributos))
    .reduce((total, [, , cuerpo]) => total + Buffer.byteLength(cuerpo), 0);
  assert.equal(js.bytes, inlineEsperado, 'el JSON-LD o el HTML inflaron el rubro de JavaScript');
  assert.equal(js.desglose.externo, 0);
  assert.equal(home.scriptsInline.length, 1, 'el JSON-LD se contó como JavaScript propio');
});

test('N2 · el JavaScript externo entra sólo si la ruta lo referencia', () => {
  const otra = deRuta('/otra');
  const js = rubro(medirPresupuesto(otra), 'js-propio');
  assert.deepEqual(otra.scriptsExternos.map(({ archivo }) => archivo), ['_astro/ruta.js']);
  assert.equal(js.desglose.externo, bytes('dist/_astro/ruta.js'));
  assert.ok(js.bytes >= bytes('dist/_astro/ruta.js'));
  assert.ok(!otra.scriptsExternos.some(({ archivo }) => archivo === '_astro/sin-uso.js'));

  const home = deRuta('/');
  assert.deepEqual(home.scriptsExternos, [], 'el home contó un .js que no referencia');
});

test('T10 · el rubro de imágenes del primer pantallazo queda fuera de cobertura por ruta', () => {
  const home = deRuta('/');

  // El inventario de candidatos se conserva como defensa de S24: dice qué
  // emitió cada imagen y cuáles están diferidas. No certifica S22.
  assert.equal(home.imagenes.primerPantallazo.metodo, 'bloque-primario');
  assert.equal(home.imagenes.primerPantallazo.cantidad, 1);
  assert.equal(home.imagenes.primerPantallazo.mayor.bytes, 960);
  assert.equal(home.imagenes.primerPantallazo.mayor.bytes, home.imagenes.primerPantallazo.techoCandidato);

  // `/otra` no marca bloque primario: el proxy estático son las imágenes sin
  // `loading="lazy"`. La diferida no entra al inventario, aunque su geometría
  // real pueda quedar en el primer pantallazo; eso sólo lo ve un navegador.
  const otra = deRuta('/otra');
  assert.equal(otra.imagenes.primerPantallazo.metodo, 'ansiosas');
  assert.equal(otra.imagenes.primerPantallazo.cantidad, 1);
  assert.equal(otra.imagenes.primerPantallazo.mayor.bytes, 480);
  assert.equal(otra.imagenes.diferidas.length, 1);
  assert.equal(otra.imagenes.ansiosasFueraDelPliegue.length, 0);
  assert.equal(otra.imagenes.primerPantallazo.proxy, true);

  // El rubro no hereda el techo del inventario: sin evidencia de navegador se
  // declara fuera de cobertura en cada ruta, con o sin candidatos emitidos.
  for (const build of rutas) {
    const medido = rubro(medirPresupuesto(build), 'imagenes-primer-pantallazo');
    assert.equal(medido.cobertura, 'fuera-de-cobertura', `${build.ruta}: el rubro de imágenes se certificó sin navegador`);
    assert.equal(medido.estado, 'fuera-de-cobertura', `${build.ruta}: el rubro de imágenes no se declaró fuera de cobertura`);
    assert.equal(medido.bytes, null, `${build.ruta}: el rubro de imágenes publicó bytes estáticos como medición`);
    assert.equal(medido.ok, null, `${build.ruta}: el rubro de imágenes se marcó como pase o falla`);
  }

  // Una ruta sin imágenes tampoco es un pase de 0 B: sigue sin evidencia.
  const sinImagenes = {
    ...home,
    imagenes: medirImagenes('<main><section data-bloque-primario></section></main>', raiz),
  };
  assert.equal(sinImagenes.imagenes.primerPantallazo.cantidad, 0);
  const vacia = rubro(medirPresupuesto(sinImagenes), 'imagenes-primer-pantallazo');
  assert.equal(vacia.estado, 'fuera-de-cobertura');
  assert.equal(vacia.bytes, null);
  assert.notEqual(vacia.bytes, 0, 'un cero estático no puede hacer pasar el rubro');
});

test('T10 · el CLI distingue medición completa, parcial y falla (no imagen incluida)', () => {
  assert.equal(codigoDeSalida({ falla: false, parcial: false }), 0, 'una medición completa no sale con 0');
  assert.equal(codigoDeSalida({ falla: false, parcial: true }), 2, 'una medición parcial no se distingue del pase completo');
  assert.equal(codigoDeSalida({ falla: true, parcial: false }), 1, 'una falla medida no sale con 1');
  assert.equal(codigoDeSalida({ falla: true, parcial: true }), 1, 'una falla no puede quedar tapada por lo parcial');

  const build = deRuta('/otra');
  const resultado = reporte(build, medirPresupuesto(build), auditarBuild(build));
  assert.equal(resultado.falla, false, 'el caso sintético no tiene fallas ajenas a imágenes');
  assert.equal(resultado.parcial, true, 'la ruta sin evidencia de navegador no se reportó parcial');
  const texto = resultado.lineas.join('\n');
  assert.match(texto, /fuera de cobertura/i, 'el reporte no declara la falta de evidencia');
  assert.doesNotMatch(texto, /Imágenes del primer pantallazo\s+0 B/, 'el reporte publicó un pase de 0 B');
  assert.equal(codigoDeSalida(resultado), 2, 'la corrida parcial no sale con 2');

  const conTercero = auditarBuild({
    ...build,
    html: build.html.replace('</head>', '<script src="https://cdn.ejemplo.com/x.js"></script></head>'),
  });
  const conFalla = reporte(build, medirPresupuesto(build), conTercero);
  assert.equal(conFalla.falla, true, 'un tercero no es una falla');
  assert.equal(codigoDeSalida(conFalla), 1, 'una falla que no es de imágenes no sale con 1');
});

test('S19/S21 · la auditoría de cada ruta conserva terceros, iframes, rutas y relleno', () => {
  const base = deRuta('/otra');
  assert.deepEqual(auditarBuild(base).terceros, []);
  assert.deepEqual(auditarBuild(base).rutasExcluidas, []);
  assert.deepEqual(auditarBuild(base).marcadoresDeRelleno, []);

  const conTercero = auditarBuild({
    ...base,
    html: base.html.replace('</head>', '<script src="https://cdn.ejemplo.com/x.js"></script></head>'),
  });
  assert.ok(conTercero.terceros.includes('https://cdn.ejemplo.com/x.js'));

  const conIframe = auditarBuild({ ...base, html: base.html.replace('</body>', '<iframe src="https://maps.example.com/x"></iframe></body>') });
  assert.equal(conIframe.iframes, 1);

  const conRutaExcluida = auditarBuild({
    ...base,
    html: base.html.replace('</body>', `<a href="${RUTAS_EXCLUIDAS[0]}">El lugar</a></body>`),
  });
  assert.deepEqual(conRutaExcluida.rutasExcluidas, [...RUTAS_EXCLUIDAS]);

  const conRelleno = auditarBuild({ ...base, html: base.html.replace('</body>', '<p>Contenido pendiente</p></body>') });
  assert.deepEqual(conRelleno.marcadoresDeRelleno, ['pendiente']);
});

test('N2/S22 · el build real audita cada página y /reservas cabe en el límite de JS propio', () => {
  const delBuild = leerRutas(raizDelRepo);
  const publicas = delBuild.map((build) => build.ruta);
  for (const ruta of ['/', '/carta', '/reservas', '/eventos', '/contacto', '/preguntas-frecuentes']) {
    assert.ok(publicas.includes(ruta), `el auditor no descubrió la ruta ${ruta}`);
  }

  for (const build of delBuild) {
    const medido = medirPresupuesto(build);
    for (const rubroMedido of evaluarPresupuesto(medido)) {
      if (rubroMedido.estado === 'fuera-de-cobertura') {
        assert.equal(rubroMedido.id, 'imagenes-primer-pantallazo', `${build.ruta}: hay un rubro fuera de cobertura inesperado`);
        assert.equal(rubroMedido.ok, null, `${build.ruta}: un rubro sin medir no puede pasar`);
        continue;
      }
      assert.ok(
        rubroMedido.ok,
        `${build.ruta}: ${rubroMedido.etiqueta} = ${rubroMedido.bytes} B (> ${rubroMedido.limite} B)`,
      );
    }
    const imagenes = rubro(medido, 'imagenes-primer-pantallazo');
    assert.equal(
      imagenes.cobertura,
      'fuera-de-cobertura',
      `${build.ruta}: el rubro de imágenes se certificó sin evidencia de navegador`,
    );
    const auditado = auditarBuild(build);
    assert.deepEqual(auditado.terceros, [], `${build.ruta}: recursos de terceros`);
    assert.deepEqual(auditado.datosDelCliente, [], `${build.ruta}: datos del visitante en JS`);
    assert.deepEqual(auditado.rutasExcluidas, [], `${build.ruta}: enlaces a rutas excluidas`);
    assert.deepEqual(auditado.marcadoresDeRelleno, [], `${build.ruta}: texto de relleno`);
    assert.equal(auditado.iframes, 0, `${build.ruta}: iframe sin toque explícito`);
  }

  const reservas = delBuild.find((build) => build.ruta === '/reservas');
  const jsReservas = rubro(medirPresupuesto(reservas), 'js-propio');
  assert.ok(jsReservas.bytes > 0, 'la ruta /reservas no mide su JavaScript inline');
  assert.ok(
    jsReservas.bytes <= LIMITES.jsPropio,
    `/reservas mide ${jsReservas.bytes} B de JS propio y el límite es ${LIMITES.jsPropio} B`,
  );
});
