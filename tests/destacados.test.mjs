import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { validarDestacados, formatearPrecio, textoDeVigencia } from '../src/lib/destacados.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const crudo = () => JSON.parse(leer('src/data/destacados.json'));
const datos = () => validarDestacados(crudo());
const copia = () => structuredClone(crudo());

/** Aplica una mutación al JSON crudo y exige que el esquema la rechace. */
function rechaza(mutar, patron) {
  const mutado = copia();
  mutar(mutado);
  assert.throws(() => validarDestacados(mutado), patron);
}

/** Texto visible del HTML: sin <script>, sin <style>, sin etiquetas. */
function textoVisible(html) {
  const sinScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  return sinScripts
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

const ESPERADOS = [
  ['Tomahawk', 155000],
  ['Rib eye', 76000],
  ['Churrasco', 57000],
  ['Brangus', 38000],
];

/**
 * Filas con precio de `docs/carta-brangus.md`, en orden de aparición:
 * `{ seccion, nombre, precio }`. Es la fuente de verdad de S9: acá no se
 * vuelve a escribir ningún nombre ni monto a mano.
 */
function filasDeLaCarta() {
  const filas = [];
  let seccion = null;
  for (const linea of leer('docs/carta-brangus.md').split(/\r?\n/)) {
    const titulo = /^##\s+(.+?)\s*$/.exec(linea);
    if (titulo) {
      seccion = titulo[1];
      continue;
    }
    const celdas = /^\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/.exec(linea);
    if (seccion === null || celdas === null) continue;
    const monto = /^\$([\d.]+)$/.exec(celdas[2]);
    if (monto === null) continue;
    filas.push({
      seccion,
      nombre: celdas[1],
      precio: Number(monto[1].split('.').join('')),
    });
  }
  return filas;
}

/** Tarjetas de destacado renderizadas en el build. */
function tarjetas(html) {
  return [...html.matchAll(/<li class="destacados__plato">([\s\S]*?)<\/li>/g)].map((m) => m[1]);
}

test('S9 · los cuatro destacados coinciden exactamente con la carta de docs/', () => {
  const filas = filasDeLaCarta();
  const platos = datos().platos;
  assert.equal(platos.length, 4, 'el home destaca cuatro platos');
  assert.deepEqual(
    platos.map(({ nombre, precio }) => [nombre, precio]),
    ESPERADOS,
  );
  for (const [nombre, precio] of ESPERADOS) {
    const enLaCarta = filas.filter((fila) => fila.nombre === nombre);
    assert.equal(enLaCarta.length, 1, `la carta no tiene una fila con el nombre exacto «${nombre}»`);
    assert.equal(enLaCarta[0].precio, precio, `el monto de «${nombre}» no coincide con la carta`);
  }
  assert.equal(filas.find((fila) => fila.nombre === 'Brangus').seccion, 'Hamburguesas');
});

test('S9 · el precio se formatea en miles colombianos', () => {
  assert.equal(formatearPrecio(155000), '$155.000');
  assert.equal(formatearPrecio(76000), '$76.000');
  assert.equal(formatearPrecio(57000), '$57.000');
  assert.equal(formatearPrecio(38000), '$38.000');
  assert.equal(formatearPrecio(6500), '$6.500');
  assert.equal(formatearPrecio(2500), '$2.500');
  assert.throws(() => formatearPrecio(0), /precio/);
  assert.throws(() => formatearPrecio(155000.5), /entero/);
});

test('S9 · el build falla si un destacado no tiene precio numérico mayor que cero', () => {
  rechaza((d) => {
    delete d.platos[0].precio;
  }, /«platos\[0\]\.precio» debe ser un número entero mayor que cero/);
  rechaza((d) => {
    d.platos[1].precio = 0;
  }, /«platos\[1\]\.precio» debe ser un número entero mayor que cero/);
  rechaza((d) => {
    d.platos[2].precio = -57000;
  }, /«platos\[2\]\.precio» debe ser un número entero mayor que cero/);
  rechaza((d) => {
    d.platos[3].precio = '38000';
  }, /«platos\[3\]\.precio» debe ser un número entero mayor que cero/);
  rechaza((d) => {
    d.platos[3].precio = null;
  }, /«platos\[3\]\.precio» debe ser un número entero mayor que cero/);
  rechaza((d) => {
    d.platos[0].precio = Number.NaN;
  }, /«platos\[0\]\.precio» debe ser un número entero mayor que cero/);
  assert.equal(datos().platos[0].precio, 155000, 'validar no muta el archivo real');
});

test('S20 · el esquema rechaza destacados incompletos o inventados', () => {
  rechaza((d) => {
    d.platos[0].nombre = '   ';
  }, /«platos\[0\]\.nombre» debe ser texto no vacío/);
  rechaza((d) => {
    d.platos[0].descripcion = 'El corte estrella de la casa';
  }, /campo no permitido «platos\[0\]\.descripcion»/);
  rechaza((d) => {
    d.platos.push({ nombre: 'Tomahawk', precio: 155000 });
  }, /«Tomahawk» aparece más de una vez/);
  rechaza((d) => {
    d.platos = [];
  }, /al menos un plato destacado/);
  rechaza((d) => {
    delete d.platos;
  }, /falta el campo «platos»/);
  rechaza((d) => {
    d.cartaRecibida = '   ';
  }, /«cartaRecibida» debe ser texto no vacío/);
  rechaza((d) => {
    d.menuUrl = 'https://branguscampestre.test/carta';
  }, /campo no permitido «menuUrl»/);
});

test('S9/S20 · la selección queda como vista previa local, sin datos inventados', () => {
  assert.equal(datos().publicacion, 'preview-local');
  const json = leer('src/data/destacados.json');
  assert.doesNotMatch(json, /descripcion|ingrediente|caloria|alergeno|disponibilidad/i);
  assert.match(leer('src/components/Destacados.astro'), /validarDestacados\(/);
});

test('S20 · el componente no escribe nombres ni precios literales', () => {
  const fuente = leer('src/components/Destacados.astro');
  for (const literal of ['Tomahawk', 'Rib eye', 'Churrasco', 'Brangus', '155', '76.000', '57.000', '38.000']) {
    assert.equal(fuente.includes(literal), false, `Destacados.astro escribe el literal «${literal}»`);
  }
  assert.match(fuente, /from '\.\.\/data\/destacados\.json'/);
});

test('S9 · el home renderiza los cuatro destacados con su precio formateado', () => {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  const html = leer('dist/index.html');
  const tarjetasRenderizadas = tarjetas(html);
  assert.equal(tarjetasRenderizadas.length, 4, 'el home muestra cuatro tarjetas de destacado');
  for (const [indice, [nombre, precio]] of ESPERADOS.entries()) {
    const tarjeta = tarjetasRenderizadas[indice];
    assert.match(tarjeta, new RegExp(`<span data-plato(?:="[^"]*")?>${nombre}</span>`));
    assert.ok(tarjeta.includes(formatearPrecio(precio)), `falta ${formatearPrecio(precio)} en la tarjeta de ${nombre}`);
  }
  assert.equal(
    [...html.matchAll(/<span data-plato(?:="[^"]*")?>([^<]*)<\/span>/g)].length,
    4,
    'el marcador data-plato sólo envuelve los cuatro nombres de plato',
  );
});

test('S9 · el home publica la fecha de vigencia de los precios', () => {
  assert.equal(textoDeVigencia(datos()), 'Precios de la carta recibida en noviembre de 2026.');
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  assert.match(
    textoVisible(leer('dist/index.html')),
    /Precios de la carta recibida en noviembre de 2026\./,
  );
});
