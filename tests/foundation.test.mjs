import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');
const paquete = () => JSON.parse(leer('package.json'));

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
  const html = leer('dist/index.html');
  for (const [, src] of html.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/gi)) {
    assert.doesNotMatch(src, /^(https?:)?\/\//i, `script externo en el HTML: ${src}`);
    assert.doesNotMatch(src, /@vite\/client|\/src\//, `script de desarrollo en el HTML: ${src}`);
  }
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc="[^"]*https?:/i);
});

test('S2 · el title incluye el nombre de marca y Villavicencio', () => {
  const html = leer('dist/index.html');
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html);
  assert.ok(title, 'el HTML no tiene <title>');
  assert.match(title[1], /Brangus Campestre/);
  assert.match(title[1], /Villavicencio/);
});

test('S2 · el nombre visible es «Brangus Campestre»', () => {
  const html = leer('dist/index.html');
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  assert.ok(h1, 'el home no tiene <h1>');
  assert.equal(textoVisible(h1[1]), 'Brangus Campestre');
});

test('S2 · no aparece «Brangus The Steak Place» en ningún texto del sitio', () => {
  assert.doesNotMatch(leer('dist/index.html'), /Brangus\s+The\s+Steak\s+Place/i);
});

test('S2 · «Brangus» no aparece a secas como nombre de marca', () => {
  const visible = textoVisible(leer('dist/index.html')).split('Brangus Campestre').join(' ');
  assert.doesNotMatch(visible, /Brangus/i, 'aparece «Brangus» suelto como nombre de marca');
});

test('S2 · el nombre anterior no se usa como alternateName', () => {
  assert.doesNotMatch(leer('dist/index.html'), /\balternateName\b/i);
});
