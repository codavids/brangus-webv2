import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  validarRestaurante,
  formatearDireccion,
  direccionEstructurada,
  formatearHora12,
  formatearRangoHorario,
  horarioDelDia,
} from '../src/lib/esquema.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const crudo = () => JSON.parse(leer('src/data/restaurante.json'));
const datos = () => validarRestaurante(crudo());
const copia = () => structuredClone(crudo());

/** Aplica una mutación al JSON crudo y exige que el esquema la rechace. */
function rechaza(mutar, patron) {
  const mutado = copia();
  mutar(mutado);
  assert.throws(() => validarRestaurante(mutado), patron);
}

test('S3 · restaurante.json trae los datos confirmados del negocio', () => {
  const r = datos();
  assert.equal(r.nombre, 'Brangus Campestre');
  assert.deepEqual(r.ciudad, {
    nombre: 'Villavicencio',
    departamento: 'Meta',
    pais: 'Colombia',
  });
  assert.equal(r.telefono, '+573114951089');
  assert.equal(r.whatsapp.numero, '573114951089');
  assert.equal(r.whatsapp.mensaje, 'Hola, quiero reservar una mesa en Brangus Campestre.');
  assert.equal(r.instagram, 'https://www.instagram.com/brangusrestaurante/');
  assert.deepEqual(r.coordenadas, { latitud: 4.1162841, longitud: -73.6263665 });
  assert.equal(r.mapa.url, 'https://maps.app.goo.gl/e48mvpfaUB3m2mVSA');
  assert.deepEqual(Object.keys(crudo()).sort(), [
    'ciudad',
    'coordenadas',
    'direccion',
    'horarios',
    'instagram',
    'mapa',
    'nombre',
    'referencia',
    'telefono',
    'whatsapp',
  ]);
});

test('S3 · la dirección son calle + ciudad + departamento + país, sin la referencia', () => {
  const r = datos();
  assert.equal(r.direccion.calle, 'Calle 1, Anillo Vial');
  assert.equal(formatearDireccion(r), 'Calle 1, Anillo Vial, Villavicencio, Meta, Colombia');
  assert.deepEqual(direccionEstructurada(r), {
    streetAddress: 'Calle 1, Anillo Vial',
    addressLocality: 'Villavicencio',
    addressRegion: 'Meta',
    addressCountry: 'Colombia',
  });
  assert.equal(r.referencia, 'Al lado del barrio Bosques de Rosa Blanca');
  const publicada = JSON.stringify([formatearDireccion(r), direccionEstructurada(r)]);
  assert.doesNotMatch(publicada, /Bosques de Rosa Blanca/i);
});

test('S3 · el esquema rechaza la referencia dentro de la dirección', () => {
  rechaza((d) => {
    d.direccion.calle = 'Calle 1, Anillo Vial, al lado del barrio Bosques de Rosa Blanca';
  }, /la referencia no puede entrar en «direccion\.calle»/);
});

test('S3 · los tres bloques de horario son los confirmados y producen el texto de S8', () => {
  const r = datos();
  assert.equal(r.horarios.length, 3);
  assert.deepEqual(
    r.horarios.map(({ etiqueta, dias, apertura, cierre }) => ({ etiqueta, dias, apertura, cierre })),
    [
      { etiqueta: 'Lunes a jueves', dias: [1, 2, 3, 4], apertura: '11:30', cierre: '22:00' },
      { etiqueta: 'Viernes y sábado', dias: [5, 6], apertura: '11:30', cierre: '23:00' },
      { etiqueta: 'Domingo', dias: [7], apertura: '11:30', cierre: '20:00' },
    ],
  );
  assert.deepEqual(r.horarios.map(formatearRangoHorario), [
    '11:30 a. m. – 10:00 p. m.',
    '11:30 a. m. – 11:00 p. m.',
    '11:30 a. m. – 8:00 p. m.',
  ]);
});

test('S8 · el formateo de horas cubre los bordes de 12 horas', () => {
  assert.equal(formatearHora12('00:00'), '12:00 a. m.');
  assert.equal(formatearHora12('11:59'), '11:59 a. m.');
  assert.equal(formatearHora12('12:00'), '12:00 p. m.');
  assert.equal(formatearHora12('23:00'), '11:00 p. m.');
});

test('S6 · horarioDelDia agrupa los días y no inventa un día sin dato', () => {
  const r = datos();
  for (const dia of [1, 2, 3, 4]) {
    assert.equal(horarioDelDia(r.horarios, dia)?.cierre, '22:00', `día ISO ${dia}`);
  }
  for (const dia of [5, 6]) {
    assert.equal(horarioDelDia(r.horarios, dia)?.cierre, '23:00', `día ISO ${dia}`);
  }
  assert.equal(horarioDelDia(r.horarios, 7)?.cierre, '20:00');
  const sinDomingo = r.horarios.filter((b) => !b.dias.includes(7));
  assert.equal(horarioDelDia(sinDomingo, 7), null);
  assert.throws(() => horarioDelDia(r.horarios, 0), /día ISO/);
});

test('S3 · la plantilla del home no escribe datos de negocio literales', () => {
  const fuente = leer('src/pages/index.astro');
  for (const literal of [
    'Brangus',
    '311',
    'Calle 1',
    'Anillo Vial',
    '11:30',
    'wa.me',
    'maps.app.goo.gl',
    '4.1162841',
    '-73.6263665',
    'brangusrestaurante',
    'Villavicencio',
    'Meta',
  ]) {
    assert.equal(fuente.includes(literal), false, `index.astro escribe el literal «${literal}»`);
  }
  assert.match(fuente, /from '\.\.\/data\/restaurante\.json'/);
  assert.match(fuente, /validarRestaurante\(/);
});

test('S2/S3 · el title y el h1 del build se arman con restaurante.json', () => {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  const html = leer('dist/index.html');
  const r = datos();
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html);
  assert.ok(title, 'el HTML no tiene <title>');
  assert.equal(title[1], `${r.nombre} · Parrilla en ${r.ciudad.nombre}`);
  // S16: el h1 nombra producto y ciudad; la marca vive en la cabecera (S2).
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  assert.ok(h1, 'el home no tiene <h1>');
  const texto = h1[1].replace(/<[^>]+>/g, '').trim();
  assert.match(texto, /parrilla/i, `el h1 no nombra el producto: «${texto}»`);
  assert.ok(texto.includes(r.ciudad.nombre), `el h1 no nombra la ciudad: «${texto}»`);
  assert.notEqual(texto, r.nombre, 'el h1 repite la marca');
});

test('S20 · el esquema rechaza campos de negocio no autorizados', () => {
  rechaza((d) => {
    d.capacidadEventos = 80;
  }, /campo no permitido «capacidadEventos»/);
  rechaza((d) => {
    d.mapa.telefono = '+573000000000';
  }, /campo no permitido «mapa\.telefono»/);
});

test('S20 · el esquema falla sin el dato en vez de completarlo', () => {
  rechaza((d) => {
    delete d.telefono;
  }, /falta el campo «telefono»/);
  rechaza((d) => {
    delete d.horarios;
  }, /falta el campo «horarios»/);
  rechaza((d) => {
    d.whatsapp.mensaje = '   ';
  }, /«whatsapp\.mensaje» debe ser texto no vacío/);
});

test('S20 · el esquema rechaza horarios inválidos', () => {
  rechaza((d) => {
    d.horarios[0].apertura = '25:00';
  }, /«horarios\[0\]\.apertura» debe tener formato HH:MM/);
  rechaza((d) => {
    d.horarios[1].dias = [4, 5];
  }, /el día 4 aparece en más de un bloque/);
  rechaza((d) => {
    d.horarios[2].cierre = '11:00';
  }, /«horarios\[2\]\.cierre» debe ser posterior a la apertura/);
  rechaza((d) => {
    d.horarios.pop();
  }, /tres bloques de horario/);
  rechaza((d) => {
    d.horarios[0].dias = [1, 1];
  }, /«horarios\[0\]\.dias» debe ser una lista de días ISO 1–7 sin repetir/);
});

test('S20 · el esquema rechaza teléfono inconsistente con WhatsApp y coordenadas imposibles', () => {
  rechaza((d) => {
    d.whatsapp.numero = '3000000000';
  }, /el WhatsApp debe coincidir con «telefono»/);
  rechaza((d) => {
    d.telefono = '3114951089';
  }, /«telefono» debe estar en formato E\.164/);
  rechaza((d) => {
    d.coordenadas.latitud = 91;
  }, /«coordenadas\.latitud» debe ser un número entre -90 y 90/);
});

test('S20 · restaurante.json no trae datos que el cliente no confirmó', () => {
  const texto = leer('src/data/restaurante.json');
  assert.doesNotMatch(texto, /priceRange|capacidad|parqueadero|mediosDePago|resenas|calificacion/i);
  assert.doesNotMatch(texto, /Brangus\s+The\s+Steak\s+Place/i);
});
