import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');
const paquete = () => JSON.parse(leer('package.json'));

/**
 * S2 prohíbe «Brangus» a secas como nombre de marca, pero la carta publica un
 * plato con ese nombre exacto (la fila «Brangus» de Hamburguesas). El
 * componente Destacados.astro envuelve cada nombre de plato en `data-plato`;
 * el auditor retira sólo esos textos y falla si el marcador envuelve algo que
 * no sea un nombre declarado en destacados.json (S9/S20).
 */
const MARCA_PLATO = /<span data-plato(?:="[^"]*")?>([^<]*)<\/span>/g;

function nombresDePlato() {
  return new Set(JSON.parse(leer('src/data/destacados.json')).platos.map((plato) => plato.nombre));
}

function sinNombresDePlato(html) {
  const nombres = nombresDePlato();
  return html.replace(MARCA_PLATO, (_, nombre) => {
    assert.ok(nombres.has(nombre.trim()), `data-plato envuelve un nombre no declarado: «${nombre}»`);
    return ' ';
  });
}

/** Texto visible del sitio con los nombres de plato permitidos ya retirados. */
function marcaVisible(html) {
  return textoVisible(sinNombresDePlato(html)).split('Brangus Campestre').join(' ');
}

/** Texto visible del HTML: sin <script>, sin <style>, sin etiquetas. */
function textoVisible(html) {
  const sinScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  const sinEtiquetas = sinScripts.replace(/<[^>]+>/g, ' ');
  return sinEtiquetas
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function pisoDeNode(spec) {
  const texto = String(spec);
  const minimo = />=\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(texto);
  const match = minimo ?? /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(texto);
  return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
}

function comparar(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/**
 * S1 sólo admite JavaScript propio del build: `src` ausente (inline) o un
 * archivo emitido por el build bajo `/_astro/`. Todo lo demás —CDN, protocolo
 * relativo, dependencia en desarrollo— es tercero y falla.
 */
const SCRIPT_PROPIO = /^\/_astro\/[A-Za-z0-9._-]+\.js$/;

function srcsDeScripts(html) {
  return [...html.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/gi)].map(([, src]) => src);
}

/** Devuelve los `src` aceptados y lanza si alguno no es JavaScript propio. */
function auditarScripts(html) {
  const ajenos = srcsDeScripts(html).filter((src) => !SCRIPT_PROPIO.test(src));
  assert.deepEqual(ajenos, [], `scripts ajenos al build en el HTML: ${ajenos.join(', ')}`);
  return srcsDeScripts(html);
}

test('S1 · el build entrega dist/index.html como HTML estático', () => {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  const html = leer('dist/index.html');
  assert.match(html, /^<!DOCTYPE html>/i);
  assert.match(html, /<html\b[^>]*\blang="es"/i);
  assert.equal(existsSync(ruta('dist/_worker.js')), false, 'la salida no es estática: hay _worker.js');
  assert.equal(existsSync(ruta('dist/functions')), false, 'la salida no es estática: hay functions/');
});

test('S1 · Astro está pinneado a una versión exacta y el lock la fija', () => {
  const { dependencies } = paquete();
  const astro = dependencies?.astro;
  assert.match(String(astro), /^\d+\.\d+\.\d+$/, `astro debe ser exacta sin ^ ni ~: ${astro}`);
  assert.ok(existsSync(ruta('package-lock.json')), 'falta package-lock.json');
  const lock = JSON.parse(leer('package-lock.json'));
  assert.equal(lock.packages?.['node_modules/astro']?.version, astro);
});

test('S1 · el proyecto declara Node ≥ 20 y no por debajo de lo que exige Astro', () => {
  const { engines } = paquete();
  assert.ok(engines?.node, 'package.json debe declarar engines.node');
  const declarado = pisoDeNode(engines.node);
  assert.ok(comparar(declarado, [20, 0, 0]) >= 0, `el piso declarado baja de Node 20: ${engines.node}`);
  const exigidoPorAstro = JSON.parse(leer('node_modules/astro/package.json')).engines.node;
  assert.ok(
    comparar(declarado, pisoDeNode(exigidoPorAstro)) >= 0,
    `engines.node (${engines.node}) no cubre el mínimo de astro (${exigidoPorAstro})`,
  );
});

test('S1 · netlify.toml commitea command y publish', () => {
  const toml = leer('netlify.toml');
  assert.match(toml, /^\s*command = "npm run build"\s*$/m);
  assert.match(toml, /^\s*publish = "dist"\s*$/m);
});

test('S1 · el build de Netlify fija el Node mínimo efectivo', () => {
  const fijado = /^\s*NODE_VERSION = "([^"]+)"\s*$/m.exec(leer('netlify.toml'));
  assert.ok(fijado, 'netlify.toml debe fijar NODE_VERSION');
  const { engines } = paquete();
  assert.ok(
    comparar(pisoDeNode(`>=${fijado[1]}`), pisoDeNode(engines.node)) >= 0,
    `NODE_VERSION ${fijado[1]} no alcanza engines.node (${engines.node})`,
  );
});

test('S1 · cero JavaScript de terceros en el navegador', () => {
  auditarScripts(leer('dist/index.html'));
});

test('S1 · el auditor de scripts acepta sólo JavaScript propio', () => {
  assert.doesNotThrow(() => auditarScripts('<script src="/_astro/estado.abc123.js"></script>'));
  assert.doesNotThrow(() => auditarScripts('<script>console.log(1)</script>'));
  for (const ajeno of [
    'https://cdn.ejemplo.com/x.js',
    '//cdn.ejemplo.com/x.js',
    '/@vite/client',
    '/src/main.ts',
    'js/estado.js',
  ]) {
    assert.throws(() => auditarScripts(`<script src="${ajeno}"></script>`), /scripts ajenos al build/);
  }
});

test('S2 · el title incluye el nombre de marca y Villavicencio', () => {
  const html = leer('dist/index.html');
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html);
  assert.ok(title, 'el HTML no tiene <title>');
  assert.match(title[1], /Brangus Campestre/);
  assert.match(title[1], /Villavicencio/);
});

test('S2 · el nombre visible es «Brangus Campestre»', () => {
  // S16 mueve el <h1> a producto y ciudad; la marca vive en la cabecera, que
  // es el primer texto del documento y se lee sin JavaScript.
  const html = leer('dist/index.html');
  const marca = /<header\b[\s\S]*?\sdata-marca(?=[\s>=])[^>]*>([\s\S]*?)<\/a>/i.exec(html);
  assert.ok(marca, 'la cabecera no marca la marca con data-marca');
  assert.equal(textoVisible(marca[1]), 'Brangus Campestre');
});

test('S2 · no aparece «Brangus The Steak Place» en ningún texto del sitio', () => {
  assert.doesNotMatch(leer('dist/index.html'), /Brangus\s+The\s+Steak\s+Place/i);
});

test('S2 · «Brangus» no aparece a secas como nombre de marca', () => {
  assert.doesNotMatch(
    marcaVisible(leer('dist/index.html')),
    /Brangus/i,
    'aparece «Brangus» suelto como nombre de marca',
  );
});

test('S2/S9 · el auditor de marca sólo perdona los nombres de plato declarados', () => {
  assert.match(marcaVisible('<p>Brangus</p>'), /Brangus/i, 'el auditor deja pasar «Brangus» suelto');
  assert.match(
    marcaVisible('<p class="destacados__nombre">Brangus</p>'),
    /Brangus/i,
    'el auditor no perdona nombres de plato fuera del marcador data-plato',
  );
  assert.doesNotMatch(marcaVisible('<span data-plato>Brangus</span>'), /Brangus/i);
  assert.throws(
    () => marcaVisible('<span data-plato>Nombre inventado</span>'),
    /data-plato envuelve un nombre no declarado/,
  );
  assert.throws(
    () => marcaVisible('<span data-plato>Brangus Campestre</span>'),
    /data-plato envuelve un nombre no declarado/,
  );
});

test('S2 · el nombre anterior no se usa como alternateName', () => {
  assert.doesNotMatch(leer('dist/index.html'), /\balternateName\b/i);
});

test('S1 · el documento común se arma en un layout con slots para T7 y T9', () => {
  const layout = leer('src/layouts/Base.astro');
  assert.match(layout, /<!DOCTYPE html>/i);
  assert.match(layout, /<html\b[^>]*\blang="es"/i);
  assert.match(layout, /<meta\b[^>]*name="viewport"/i);
  assert.match(layout, /<title>\{titulo\}<\/title>/, 'el title lo compone la página, no el layout');
  assert.match(layout, /<slot name="head"\s*\/>/, 'falta el slot head para el JSON-LD de T9');
  assert.match(layout, /<slot\s*\/>/, 'falta el slot del cuerpo');
  assert.doesNotMatch(layout, /<h1\b/, 'el h1 es de la página, no del layout');
  assert.match(leer('src/pages/index.astro'), /<Base\b/, 'el home no usa el layout común');
});
