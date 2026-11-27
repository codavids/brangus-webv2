import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { estadoDeApertura } from '../src/lib/estado.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const horarios = () => JSON.parse(leer('src/data/restaurante.json')).horarios;

/** Bloque de horario de prueba: mismo contrato que `restaurante.json`. */
const bloque = (dias, apertura, cierre) => ({
  id: 'prueba',
  etiqueta: 'Prueba',
  dias,
  apertura,
  cierre,
});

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

function dist() {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  return leer('dist/index.html');
}

/** Tabla de casos obligatoria y exacta de S6. */
const CASOS = [
  {
    utc: '2026-11-27T18:00:00Z',
    bogota: 'viernes 13:00',
    estado: 'abierto',
    texto: 'Abierto ahora · cierra a las 11:00 p. m.',
  },
  {
    utc: '2026-11-28T04:30:00Z',
    bogota: 'viernes 23:30',
    estado: 'cerrado',
    texto: 'Cerrado · abre mañana a las 11:30 a. m.',
  },
  {
    utc: '2026-11-29T03:59:00Z',
    bogota: 'sábado 22:59',
    estado: 'abierto',
    texto: 'Abierto ahora · cierra a las 11:00 p. m.',
  },
  {
    utc: '2026-11-30T02:00:00Z',
    bogota: 'domingo 21:00',
    estado: 'cerrado',
    texto: 'Cerrado · abre mañana a las 11:30 a. m.',
  },
  {
    utc: '2026-11-30T14:00:00Z',
    bogota: 'lunes 09:00',
    estado: 'cerrado',
    texto: 'Cerrado · abre hoy a las 11:30 a. m.',
  },
  {
    utc: '2026-12-01T00:00:00Z',
    bogota: 'lunes 19:00',
    estado: 'abierto',
    texto: 'Abierto ahora · cierra a las 10:00 p. m.',
  },
];

test('S6 · la tabla de casos UTC devuelve el estado y el texto exactos', () => {
  for (const { utc, bogota, estado, texto } of CASOS) {
    assert.deepEqual(
      estadoDeApertura(new Date(utc), horarios()),
      { estado, texto },
      `${utc} (${bogota} en Bogotá)`,
    );
  }
});

test('S6 · la apertura es inclusiva y el cierre es exclusivo', () => {
  // lunes 11:30 en Bogotá: la primera hora abierta.
  assert.deepEqual(estadoDeApertura(new Date('2026-12-01T16:30:00Z'), horarios()), {
    estado: 'abierto',
    texto: 'Abierto ahora · cierra a las 10:00 p. m.',
  });
  // lunes 22:00 exactas en Bogotá: ya está cerrado.
  assert.deepEqual(estadoDeApertura(new Date('2026-12-01T03:00:00Z'), horarios()), {
    estado: 'cerrado',
    texto: 'Cerrado · abre mañana a las 11:30 a. m.',
  });
  // lunes 00:00 en Bogotá: antes de abrir, abre hoy.
  assert.deepEqual(estadoDeApertura(new Date('2026-12-01T05:00:00Z'), horarios()), {
    estado: 'cerrado',
    texto: 'Cerrado · abre hoy a las 11:30 a. m.',
  });
});

test('S6 · un día sin horario configurado devuelve desconocido y sin texto', () => {
  // domingo 21:00 en Bogotá, pero el domingo no está configurado.
  const sinDomingo = horarios().filter((dia) => !dia.dias.includes(7));
  assert.deepEqual(estadoDeApertura(new Date('2026-11-30T02:00:00Z'), sinDomingo), {
    estado: 'desconocido',
    texto: null,
  });
  assert.deepEqual(estadoDeApertura(new Date('2026-11-30T02:00:00Z'), []), {
    estado: 'desconocido',
    texto: null,
  });
});

test('S6 · sin horario de la próxima apertura no se publica texto', () => {
  // viernes 23:30 y el único bloque es el de hoy: no hay próxima apertura.
  assert.deepEqual(estadoDeApertura(new Date('2026-11-28T04:30:00Z'), [bloque([5], '11:30', '23:00')]), {
    estado: 'desconocido',
    texto: null,
  });
  // La próxima apertura existe pero a más de un día: S6 no define esa frase,
  // así que no se inventa ninguna y el estado no se publica.
  const viernesYLunes = [bloque([5], '11:30', '23:00'), bloque([1], '11:30', '22:00')];
  assert.deepEqual(estadoDeApertura(new Date('2026-11-28T04:30:00Z'), viernesYLunes), {
    estado: 'desconocido',
    texto: null,
  });
  // El bloque de mañana existe pero le falta la hora de apertura: sin dato.
  const mananaSinHora = [bloque([5], '11:30', '23:00'), { ...bloque([6], '11:30', '23:00'), apertura: '' }];
  assert.deepEqual(estadoDeApertura(new Date('2026-11-28T04:30:00Z'), mananaSinHora), {
    estado: 'desconocido',
    texto: null,
  });
});

test('S6 · con dato completo el estado nunca queda sin texto', () => {
  const inicio = Date.UTC(2026, 10, 27, 0, 0, 0);
  for (let hora = 0; hora < 24 * 7; hora += 1) {
    const fecha = new Date(inicio + hora * 3_600_000);
    const { estado, texto } = estadoDeApertura(fecha, horarios());
    assert.notEqual(estado, 'desconocido', `${fecha.toISOString()} no tiene dato con la tabla real`);
    assert.equal(typeof texto, 'string', `${fecha.toISOString()} quedó sin texto`);
  }
});

test('S6 · la función es pura: no muta los horarios ni depende del reloj', () => {
  const entrada = horarios();
  const copia = structuredClone(entrada);
  const primera = estadoDeApertura(new Date('2026-11-27T18:00:00Z'), entrada);
  const segunda = estadoDeApertura(new Date('2026-11-27T18:00:00Z'), entrada);
  assert.deepEqual(primera, segunda);
  assert.deepEqual(entrada, copia, 'estadoDeApertura mutó los horarios');
  assert.doesNotMatch(leer('src/lib/estado.ts'), /Date\.now/, 'estado.ts no debe leer Date.now()');
});

test('S8 · la tabla de horarios y la advertencia son contenido estático exacto', () => {
  const html = dist();
  const visible = textoVisible(html);
  const filas = [
    ['Lunes a jueves', '11:30 a. m. – 10:00 p. m.'],
    ['Viernes y sábado', '11:30 a. m. – 11:00 p. m.'],
    ['Domingo', '11:30 a. m. – 8:00 p. m.'],
  ];
  assert.deepEqual(
    horarios().map((dia) => dia.etiqueta),
    filas.map(([etiqueta]) => etiqueta),
    'las etiquetas se leen de restaurante.json',
  );
  for (const [etiqueta, rango] of filas) {
    assert.ok(visible.includes(`${etiqueta} ${rango}`), `falta la fila «${etiqueta} ${rango}»`);
  }
  const aviso = 'Festivos y cierres especiales se confirman por WhatsApp antes de venir.';
  assert.equal(visible.split(aviso).length - 1, 1, 'la advertencia aparece una sola vez');
});

test('S8/S7 · los tres bloques se publican sólo en la tabla de horarios', () => {
  const visible = textoVisible(dist());
  for (const rango of ['11:30 a. m. – 10:00 p. m.', '11:30 a. m. – 11:00 p. m.', '11:30 a. m. – 8:00 p. m.']) {
    assert.equal(visible.split(rango).length - 1, 1, `«${rango}» aparece ${visible.split(rango).length - 1} veces`);
  }
  const tabla = /<section[^>]*class="horario"[^>]*>([\s\S]*?)<\/section>/.exec(dist());
  assert.ok(tabla, 'el HTML no tiene la sección de horarios');
  assert.match(textoVisible(tabla[1]), /^Horario\b/, 'la tabla de horarios necesita su encabezado');
});

test('S7 · el estado no se publica como contenido del HTML', () => {
  const html = dist();
  const visible = textoVisible(html);
  assert.doesNotMatch(visible, /Abierto ahora|abre (hoy|mañana) a las|cierra a las/);
  assert.doesNotMatch(visible, /Cerrado\s*·/);
  assert.doesNotMatch(visible, /desconocido/i);
});

test('S7 · el badge nace oculto y vacío; sólo el script lo completa', () => {
  const html = dist();
  // El script también nombra el selector; acá sólo cuentan las etiquetas.
  const etiquetas = [...html.matchAll(/<[a-z][^>]*\sdata-estado(?=[\s>=])[^>]*>/gi)];
  assert.equal(etiquetas.length, 1, 'hay más de un badge de estado');
  const badge = /<[a-z][^>]*\sdata-estado(?=[\s>=])[^>]*>([\s\S]*?)<\/[a-z]+>/i.exec(html);
  assert.ok(badge, 'el HTML no tiene el badge de estado');
  assert.match(etiquetas[0][0], /\shidden(?=[\s>=])/, 'el badge debe nacer con hidden');
  assert.equal(badge[1].trim(), '', 'el badge nace sin texto');
});

test('S7 · el literal del estado vive en el script, nunca en el JSON-LD', () => {
  const html = dist();
  const jsonLd = [...html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const [, contenido] of jsonLd) {
    assert.doesNotMatch(contenido, /Abierto ahora|abre (hoy|mañana) a las|cierra a las/);
  }
});

test('S10 · la página no hace peticiones ni hidrata contenido', () => {
  const html = dist();
  assert.doesNotMatch(html, /\bXMLHttpRequest\b/);
  assert.doesNotMatch(html, /sendBeacon/);
  assert.doesNotMatch(html, /astro-island|client:(load|idle|visible|media|only)/);
  const propios = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/gi)].map((m) => m[1]);
  for (const src of propios) {
    assert.match(src, /^\/_astro\/[^"]+\.js$/, `script ajeno al build: ${src}`);
  }
  const archivos = existsSync(ruta('dist/_astro'))
    ? readdirSync(ruta('dist/_astro')).filter((nombre) => nombre.endsWith('.js'))
    : [];
  for (const archivo of archivos) {
    const fuente = leer(path.join('dist/_astro', archivo));
    assert.doesNotMatch(fuente, /\bfetch\s*\(|XMLHttpRequest|sendBeacon/, `petición en ${archivo}`);
  }
  assert.doesNotMatch(html, /\bfetch\s*\(/, 'hay fetch en el HTML');
});
