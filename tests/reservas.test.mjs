import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { RUTAS_EXCLUIDAS } from '../src/lib/rutas.ts';
import { enlaceWhatsapp } from '../src/lib/whatsapp.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const negocio = () => JSON.parse(leer('src/data/restaurante.json'));

/** Mensaje prellenado exacto de S4, transcrito de la spec. */
const MENSAJE = 'Hola, quiero reservar una mesa en Brangus Campestre.';
const NUMERO = '573114951089';

const RESERVA = 'Reservar por WhatsApp';
const CARTA = 'Ver la carta y precios';

function dist() {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  return leer('dist/index.html');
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

/** Atributos crudos de cada `<a>` del HTML, en orden de aparición. */
function anclas(html) {
  return [...html.matchAll(/<a\b([^>]*)>/gi)].map(([, atributos]) => atributos);
}

/** Valor de un atributo ya escapado por el build; `null` si no está. */
function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

/** El primer bloque del home (S5), marcado por el layout con `data-bloque-primario`. */
function bloquePrimario(html) {
  const encontrado = /<section\b[^>]*\sdata-bloque-primario(?=[\s>=])[^>]*>([\s\S]*?)<\/section>/i.exec(html);
  assert.ok(encontrado, 'el home no marca su primer bloque con data-bloque-primario');
  return encontrado[1];
}

/**
 * Anclas de un fragmento con su variante. S5 pide que todo botón del bloque
 * declare su tratamiento: un ancla sin `data-variante` es un botón sin auditar.
 */
function botones(fragmento) {
  return anclas(fragmento).map((atributos) => ({
    atributos,
    variante: atributo(atributos, 'data-variante'),
    href: atributo(atributos, 'href'),
  }));
}

test('S4 · enlaceWhatsapp arma wa.me con el número y el mensaje prellenados', () => {
  const href = enlaceWhatsapp(negocio().whatsapp);
  assert.equal(
    href,
    'https://wa.me/573114951089?text=Hola%2C%20quiero%20reservar%20una%20mesa%20en%20Brangus%20Campestre.',
  );
  const url = new URL(href);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.host, 'wa.me');
  assert.equal(url.pathname, `/${NUMERO}`);
  assert.equal(url.searchParams.get('text'), MENSAJE);
  assert.doesNotMatch(href, /\s/, 'el href no puede llevar espacios sin codificar');
  assert.equal(url.searchParams.get('phone'), null, 'el número va en la ruta, no en un parámetro');
});

test('S4 · el helper no repite el número ni el mensaje: los lee de restaurante.json', () => {
  const fuente = leer('src/lib/whatsapp.ts');
  assert.doesNotMatch(fuente, new RegExp(NUMERO), 'whatsapp.ts escribe el número literal');
  assert.doesNotMatch(fuente, /quiero reservar una mesa/, 'whatsapp.ts escribe el mensaje literal');
  assert.equal(enlaceWhatsapp(negocio().whatsapp), enlaceWhatsapp(negocio().whatsapp));
});

test('S4 · el CTA de reserva del build es un enlace real con el mensaje exacto', () => {
  const html = dist();
  const reserva = anclas(html).filter((atributos) => {
    const href = atributo(atributos, 'href');
    return href !== null && href.startsWith('https://wa.me/');
  });
  // N1: la cabecera repite la reserva en todas las páginas. Lo que se exige es que
  // todos los enlaces de reserva del home apunten al mismo destino exacto.
  assert.ok(reserva.length >= 1, 'el home no publica el enlace de reserva');
  const destinos = new Set(reserva.map((atributos) => atributo(atributos, 'href')));
  assert.equal(destinos.size, 1, 'los enlaces de reserva del home no apuntan al mismo destino');
  const href = atributo(reserva[0], 'href');
  const url = new URL(href);
  assert.equal(url.pathname, `/${NUMERO}`);
  assert.equal(url.searchParams.get('text'), MENSAJE);
  assert.equal(/^on[a-z]+=/i.test(reserva[0]), false, 'el enlace no puede depender de JavaScript');
  assert.match(reserva[0], /\sdata-variante="(?:primario|contorno)"/, 'la reserva no declara variante de botón');
});

test('S4 · reservar funciona sin JavaScript: ancla con href, sin scripts ni formularios', () => {
  const html = dist();
  assert.ok(textoVisible(html).includes(RESERVA), `el home no ofrece el rótulo «${RESERVA}»`);
  assert.doesNotMatch(html, /<button\b[^>]*wa\.me/i, 'la reserva no puede ser un <button> que dependa de JS');
  assert.doesNotMatch(html, /<form\b/i, 'S4 prohíbe formularios que envíen datos');
  assert.doesNotMatch(html, /<(?:input|textarea|select)\b/i, 'el home no recolecta datos personales');
  const fuente = leer('src/components/Boton.astro');
  assert.doesNotMatch(fuente, /<script\b/, 'Boton.astro no necesita JavaScript');
  assert.doesNotMatch(fuente, /client:/, 'Boton.astro no se hidrata');
});

test('S5 · el primer bloque tiene un solo botón relleno y el resto es de contorno', () => {
  const botonesDelBloque = botones(bloquePrimario(dist()));
  assert.ok(botonesDelBloque.length >= 1, 'el primer bloque no tiene botones');
  for (const boton of botonesDelBloque) {
    assert.ok(
      boton.variante === 'primario' || boton.variante === 'contorno',
      `botón con variante no auditada: ${boton.variante}`,
    );
  }
  const primarios = botonesDelBloque.filter((boton) => boton.variante === 'primario');
  assert.equal(primarios.length, 1, `el primer bloque tiene ${primarios.length} botones rellenos, se espera uno`);
  // B1 · el primario sigue la existencia de /carta, en los dos sentidos.
  const hayCarta = botonesDelBloque.some((boton) => boton.href === '/carta');
  assert.equal(
    primarios[0].href,
    hayCarta ? '/carta' : enlaceWhatsapp(negocio().whatsapp),
    hayCarta ? 'con /carta en el build, el primario es la carta' : 'sin /carta, el primario es la reserva',
  );
  if (hayCarta) {
    assert.ok(
      botonesDelBloque.some((boton) => boton.variante === 'contorno' && boton.href === enlaceWhatsapp(negocio().whatsapp)),
      'la reserva tiene que quedar como botón de contorno',
    );
  }
  for (const contorno of botonesDelBloque.filter((boton) => boton.variante === 'contorno')) {
    assert.ok(contorno.href, 'un botón de contorno sin destino');
  }
});

test('S5 · el primario sigue la existencia de /carta y no se enlaza lo que no existe', () => {
  const html = dist();
  const visible = textoVisible(html);
  assert.ok(visible.includes(RESERVA), `falta el rótulo «${RESERVA}»`);
  const hayCarta = anclas(html).some((atributos) => atributo(atributos, 'href') === '/carta');
  if (hayCarta) {
    assert.ok(visible.includes(CARTA), `con /carta en el build falta el rótulo «${CARTA}»`);
  } else {
    assert.equal(visible.includes(CARTA), false, `«${CARTA}» no puede aparecer mientras /carta no exista`);
  }
  for (const excluida of RUTAS_EXCLUIDAS) {
    const enlaces = anclas(html).filter((atributos) => {
      const href = atributo(atributos, 'href');
      if (href === null) return false;
      const destino = href.split(/[?#]/)[0].replace(/\/$/, '') || '/';
      return destino === excluida;
    });
    assert.deepEqual(enlaces, [], `el home enlaza la ruta fuera de alcance ${excluida}`);
  }
});

test('S5 · Boton.astro pinta el relleno con el color de acción y el contorno sin fondo', () => {
  const fuente = leer('src/components/Boton.astro');
  const regla = (selector) => {
    const encontrada = new RegExp(`${selector.replace('.', '\\.')}\\s*\\{([\\s\\S]*?)\\}`).exec(fuente);
    assert.ok(encontrada, `Boton.astro no declara ${selector}`);
    return encontrada[1];
  };
  assert.match(regla('.boton--primario'), /background-color:\s*var\(--color-accion\)/);
  assert.match(regla('.boton--contorno'), /background-color:\s*transparent/);
  assert.match(fuente, /prefers-reduced-motion:\s*reduce/, 'el botón respeta el movimiento reducido (S13)');
});

test('S5 · el home conserva estado, horarios, destacados y el h1 de T5', () => {
  const html = dist();
  assert.match(html, /\sdata-estado(?=[\s>=])/, 'falta el badge de estado de T5');
  assert.match(html, /<section[^>]*class="horario"/, 'falta la tabla de horarios de T5');
  assert.match(html, /<section[^>]*class="destacados"/, 'falta la selección de destacados de T3');
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  assert.ok(h1, 'el home no tiene <h1>');
  // S16: el h1 nombra producto y ciudad; la marca se lee en la cabecera.
  assert.ok(textoVisible(h1[1]).includes(negocio().ciudad.nombre), 'el h1 no nombra la ciudad');
});
