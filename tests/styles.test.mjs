import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');
const existe = (rel) => existsSync(ruta(rel));

/** Archivos de una carpeta, recursivo y relativo a la raíz del repo. */
function archivos(rel) {
  if (!existe(rel)) return [];
  return readdirSync(ruta(rel), { recursive: true })
    .map((entrada) => path.posix.join(rel, String(entrada).split(path.sep).join('/')))
    .filter((archivo) => statSync(ruta(archivo)).isFile());
}

/**
 * Superficies del sitio donde S12 prohíbe un color literal: todo lo que se
 * renderiza. `design/` es el artboard de referencia y no se audita.
 */
function superficiesDelSitio() {
  return [
    ...archivos('src/styles'),
    ...archivos('src/components'),
    ...archivos('src/layouts'),
    ...archivos('src/pages'),
  ].filter((archivo) => /\.(css|astro|ts|mjs|js)$/.test(archivo));
}

/** Colores escritos a mano: hexadecimal, o rgb()/hsl()/oklch() con números. */
const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z_-])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.]/;

const PALETA = [
  ['--color-carbon', '#100E0C'],
  ['--color-crema', '#F7F2EA'],
  ['--color-brasa', '#D06B36'],
  ['--color-accion', '#1B7A4B'],
];

const PESO_MAXIMO_FUENTES = 110 * 1024;

function fuentes() {
  return archivos('src/assets/fonts').filter((archivo) => archivo.endsWith('.woff2'));
}

/** Bloques `@font-face { … }` de una hoja de estilos. */
function caras(hoja) {
  return [...hoja.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)].map((m) => m[1]);
}

/** Bytes de los .woff2 emitidos al build, es decir, de la primera carga. */
function fuentesDelBuild() {
  return archivos('dist')
    .filter((archivo) => archivo.endsWith('.woff2'))
    .map((archivo) => ({ archivo, bytes: statSync(ruta(archivo)).size }));
}

function pesoTotal(fuentesMedidas) {
  return fuentesMedidas.reduce((total, { bytes }) => total + bytes, 0);
}

test('S11 · Fraunces e Inter viven en src/assets/fonts como WOFF2', () => {
  const woff2 = fuentes();
  assert.equal(woff2.length, 2, `se esperan dos .woff2 autoalojados, hay ${woff2.length}`);
  for (const archivo of woff2) {
    const firma = readFileSync(ruta(archivo)).subarray(0, 4).toString('latin1');
    assert.equal(firma, 'wOF2', `${archivo} no es un WOFF2`);
  }
  const nombres = woff2.map((archivo) => path.basename(archivo).toLowerCase());
  assert.ok(nombres.some((n) => n.includes('fraunces')), 'falta el WOFF2 de Fraunces');
  assert.ok(nombres.some((n) => n.includes('inter')), 'falta el WOFF2 de Inter');
});

test('S11 · las fuentes autoalojadas pesan ≤ 110 KB en total', () => {
  const medidas = fuentes().map((archivo) => ({ archivo, bytes: statSync(ruta(archivo)).size }));
  assert.equal(medidas.length, 2, 'faltan los .woff2: corré la descarga de fuentes');
  const total = pesoTotal(medidas);
  const detalle = medidas.map(({ archivo, bytes }) => `${path.basename(archivo)}=${bytes}`).join(', ');
  assert.ok(total <= PESO_MAXIMO_FUENTES, `las fuentes pesan ${total} B (> ${PESO_MAXIMO_FUENTES}): ${detalle}`);
});

test('S11 · cada fuente trae su licencia OFL del proyecto tipográfico', () => {
  const licencias = archivos('src/assets/fonts').filter((archivo) => /\.txt$/i.test(archivo));
  for (const familia of ['Fraunces', 'Inter']) {
    const licencia = licencias.find((archivo) => path.basename(archivo).toLowerCase().includes(familia.toLowerCase()));
    assert.ok(licencia, `falta la licencia OFL de ${familia} en src/assets/fonts/`);
    const texto = leer(licencia);
    assert.match(texto, /SIL Open Font License, Version 1\.1/);
    assert.match(texto, new RegExp(`Copyright [\\d]{4} The ${familia} Project Authors`));
  }
});

test('S11 · base.css declara las dos familias con font-display: optional y precarga', () => {
  const hoja = leer('src/styles/base.css');
  const declaradas = caras(hoja);
  for (const familia of ['Fraunces', 'Inter']) {
    const cara = declaradas.find((bloque) => new RegExp(`font-family:\\s*'${familia}'`).test(bloque));
    assert.ok(cara, `base.css no declara @font-face de «${familia}»`);
    // T11: `optional` en vez de `swap`. Con swap, la fuente que llega tarde reflowa
    // el texto: medido, CLS 0,209 en /preguntas-frecuentes en carga fría. Con
    // optional no hay intercambio posterior al primer pintado.
    assert.match(cara, /font-display:\s*optional/, `el @font-face de ${familia} no usa font-display: optional`);
    assert.match(cara, /format\('woff2'\)/, `el @font-face de ${familia} no sirve woff2`);
    assert.match(
      cara,
      /url\('\.\.\/assets\/fonts\/[^']+\.woff2'\)/,
      `el @font-face de ${familia} no apunta a src/assets/fonts/`,
    );
    assert.match(
      cara,
      /unicode-range:\s*U\+0000-00FF/,
      `el @font-face de ${familia} no restringe unicode-range al subset latino`,
    );
  }
});

test('S11 · el build no pide fuentes a Google ni a ningún CDN', () => {
  const emitidos = archivos('dist').filter((archivo) => /\.(html|css)$/.test(archivo));
  assert.ok(emitidos.length > 0, 'falta el build: corré `npm run build`');
  for (const archivo of emitidos) {
    const texto = leer(archivo);
    assert.doesNotMatch(texto, /fonts\.googleapis\.com|fonts\.gstatic\.com/i, `${archivo} pide fuentes a Google`);
    assert.doesNotMatch(texto, /@import\s+url\(\s*['"]?https?:/i, `${archivo} importa una hoja remota`);
  }
  const html = leer('dist/index.html');
  for (const [, href] of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/gi)) {
    assert.doesNotMatch(href, /^https?:\/\//i, `el home enlaza un recurso externo: ${href}`);
  }
});

test('S11 · la primera carga baja sólo los dos WOFF2 y no supera 110 KB', () => {
  const medidas = fuentesDelBuild();
  assert.equal(medidas.length, 2, `el build emite ${medidas.length} .woff2, se esperan dos`);
  const total = pesoTotal(medidas);
  assert.ok(total <= PESO_MAXIMO_FUENTES, `la primera carga de fuentes pesa ${total} B (> ${PESO_MAXIMO_FUENTES})`);
});

test('S12 · el archivo de tokens guarda los cuatro colores de la dirección A', () => {
  const tokens = leer('src/styles/tokens.css');
  for (const [token, valor] of PALETA) {
    const declarado = new RegExp(`${token}\\s*:\\s*${valor}\\b`, 'i');
    assert.match(tokens, declarado, `tokens.css no declara ${token}: ${valor}`);
    assert.equal(
      tokens.match(new RegExp(valor, 'gi'))?.length,
      1,
      `${valor} debe estar una sola vez en tokens.css`,
    );
  }
});

test('S12 · los tokens de color viven en un único archivo', () => {
  for (const archivo of archivos('src/styles').filter((nombre) => nombre.endsWith('.css'))) {
    if (archivo === 'src/styles/tokens.css') continue;
    assert.doesNotMatch(leer(archivo), /--color-[a-z-]+\s*:/, `${archivo} declara tokens de color`);
  }
});

test('S12 · ningún componente escribe un color literal', () => {
  const superficies = superficiesDelSitio();
  assert.ok(superficies.includes('src/pages/index.astro'), 'no se encontró el home');
  for (const archivo of superficies) {
    if (archivo === 'src/styles/tokens.css') continue;
    const encontrado = COLOR_LITERAL.exec(leer(archivo));
    assert.equal(encontrado, null, `${archivo} escribe el color literal «${encontrado?.[0]}»`);
  }
});

test('S12 · las fuentes se consumen por token y no por nombre suelto', () => {
  const tokens = leer('src/styles/tokens.css');
  assert.match(tokens, /--fuente-titulos:\s*'Fraunces'/);
  assert.match(tokens, /--fuente-texto:\s*'Inter'/);
  const base = leer('src/styles/base.css');
  assert.match(base, /font-family:\s*var\(--fuente-texto\)/, 'base.css no usa --fuente-texto');
  assert.match(base, /font-family:\s*var\(--fuente-titulos\)/, 'base.css no usa --fuente-titulos');
});

test('S11/S12 · el home carga tokens.css y base.css, en ese orden', () => {
  const home = leer('src/pages/index.astro');
  const tokens = home.indexOf("'../styles/tokens.css'");
  const base = home.indexOf("'../styles/base.css'");
  assert.ok(tokens >= 0, 'index.astro no importa tokens.css');
  assert.ok(base >= 0, 'index.astro no importa base.css');
  assert.ok(tokens < base, 'tokens.css debe cargarse antes que base.css');
});

test('S11 · el intercambio de fuente no mueve el texto (fallback estable)', () => {
  const base = leer('src/styles/base.css');
  assert.match(base, /font-size-adjust:\s*from-font/, 'base.css no normaliza el fallback con font-size-adjust');
  assert.doesNotMatch(base, /font-size:\s*[\d.]+px/, 'base.css fija font-size en px en vez de rem');
  for (const [, valor] of base.matchAll(/line-height:\s*([^;}]+)/g)) {
    const texto = valor.trim();
    if (texto.startsWith('var(')) {
      const token = /var\((--[a-z-]+)\)/.exec(texto)?.[1];
      const declarado = new RegExp(`${token}:\\s*([^;}]+)\\s*[;}]`).exec(leer('src/styles/tokens.css'));
      assert.ok(declarado, `el token ${token} de line-height no existe en tokens.css`);
      assert.match(declarado[1].trim(), /^\d+(?:\.\d+)?$/, `el token ${token} no guarda un número sin unidad`);
      continue;
    }
    assert.match(texto, /^\d+(?:\.\d+)?$/, `line-height sin unidad: ${texto}`);
  }
});
