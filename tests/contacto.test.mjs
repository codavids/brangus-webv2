import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  direccionEstructurada,
  formatearDireccion,
  formatearRangoHorario,
  validarRestaurante,
} from '../src/lib/esquema.ts';

/**
 * Contacto (K1–K4).
 *
 * Lo que se prueba es clase «caro» (B7): un teléfono, una dirección, un enlace
 * de Maps o un horario que no coinciden con el home es un cliente que llama al
 * número equivocado o llega al lugar equivocado, y un dato estructurado distinto
 * del publicado es el que un asistente cita. El copy y la composición no se
 * testean: se miran.
 *
 * K1 se verifica en los dos sentidos: cada valor publicado en `/contacto` sale
 * de `restaurante.json`, y el conjunto de valores publicados en `/contacto` es
 * idéntico al del home, comparado carácter por carácter sobre el HTML
 * entregado. La comparación no codifica los datos: los lee de la fuente.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const CONTACTO = 'dist/contacto/index.html';
const HOME = 'dist/index.html';

const negocio = () => validarRestaurante(JSON.parse(leer('src/data/restaurante.json')));

function pagina(rel) {
  assert.ok(existsSync(ruta(rel)), `falta ${rel}: corré \`npm run build\``);
  return leer(rel);
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

/** Texto visible de un fragmento, sin etiquetas ni comentarios del build. */
function textoVisible(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Anclas del documento con sus atributos crudos y su texto visible. */
function anclas(html) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    atributos,
    href: atributo(atributos, 'href'),
    texto: textoVisible(interior),
  }));
}

/**
 * Texto del elemento que lleva un atributo de datos (`data-direccion`,
 * `data-referencia`, `data-marca`): el mismo gancho en las dos páginas, para
 * comparar lo publicado y no el marcado que lo envuelve.
 */
function textoDe(html, marca) {
  const apertura = new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*\\s${marca}(?:\\s[^>]*)?>`, 'i').exec(html);
  assert.ok(apertura, `el documento no publica ningún elemento con ${marca}`);
  const etiqueta = apertura[1];
  const inicio = apertura.index + apertura[0].length;
  const cierre = html.indexOf(`</${etiqueta}>`, inicio);
  assert.notEqual(cierre, -1, `el elemento con ${marca} no cierra`);
  return textoVisible(html.slice(inicio, cierre));
}

/**
 * Valores de contacto publicados en una página, por tipo de dato. Los enlaces
 * `tel:` y `https://wa.me/` se comparan por su `href` completo: ahí viaja el
 * número y, en WhatsApp, el saludo prellenado carácter por carácter.
 */
function valoresDeContacto(html, r) {
  const hrefs = anclas(html)
    .map(({ href }) => href)
    .filter((href) => href !== null);
  const unicos = (destinos) => [...new Set(destinos)].sort();
  return {
    nombre: textoDe(html, 'data-marca'),
    direccion: textoDe(html, 'data-direccion'),
    referencia: textoDe(html, 'data-referencia'),
    telefonos: unicos(hrefs.filter((href) => href.startsWith('tel:'))),
    whatsapp: unicos(hrefs.filter((href) => href.startsWith('https://wa.me/'))),
    instagram: unicos(hrefs.filter((href) => href === r.instagram)),
    mapas: unicos(hrefs.filter((href) => href === r.mapa.url)),
  };
}

/** Bloques JSON-LD del documento, ya parseados. */
function jsonLd(html) {
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(
    ([, contenido]) => JSON.parse(contenido),
  );
}

/** Bloque de horario publicado, sin el pie ni el resto de la página. */
function bloqueDeHorario(html) {
  const encontrado = /<section class="horario"[\s\S]*?<\/section>/i.exec(html);
  assert.ok(encontrado, 'la página no publica el bloque de horario');
  return encontrado[0];
}

test('K1 · /contacto publica los datos de restaurante.json y ningún otro', () => {
  const r = negocio();
  const html = pagina(CONTACTO);
  const valores = valoresDeContacto(html, r);

  assert.equal(valores.nombre, r.nombre, 'el nombre publicado no es el de la fuente');
  assert.equal(valores.direccion, formatearDireccion(r), 'la dirección publicada no es la de la ficha');
  assert.equal(valores.referencia, `Referencia: ${r.referencia}.`, 'la referencia de llegada no es la de la fuente');
  assert.deepEqual(valores.telefonos, [`tel:${r.telefono}`], 'el teléfono publicado no es el de la fuente');
  assert.deepEqual(
    valores.whatsapp,
    [`https://wa.me/${r.whatsapp.numero}?text=${encodeURIComponent(r.whatsapp.mensaje)}`],
    'el enlace de WhatsApp no lleva el número y el saludo de la fuente',
  );
  assert.deepEqual(valores.instagram, [r.instagram], 'el Instagram publicado no es el de la fuente');
  assert.deepEqual(valores.mapas, [r.mapa.url], 'el enlace de Maps no es el de la fuente');

  // El número también se lee como texto: quien no usa lector de pantalla lo ve.
  assert.ok(
    textoVisible(html).includes(r.telefono),
    `la página no muestra el teléfono ${r.telefono} como texto`,
  );
});

test('K1 · los valores de contacto son los mismos en / y en /contacto', () => {
  const r = negocio();
  const enHome = valoresDeContacto(pagina(HOME), r);
  const enContacto = valoresDeContacto(pagina(CONTACTO), r);

  for (const [canal, valor] of Object.entries(enHome)) {
    assert.notEqual(valor.length, 0, `el home no publica «${canal}», así que no hay nada que comparar`);
  }
  // Igualdad carácter por carácter: el home es la referencia publicada.
  assert.deepEqual(enContacto, enHome, 'los datos de /contacto y del home no coinciden');
});

test('K2 · el mapa es un iframe de Google Maps con carga diferida y el enlace a Maps sigue presente', () => {
  const r = negocio();
  const html = pagina(CONTACTO);

  const iframes = [...html.matchAll(/<iframe\b([^>]*)>/gi)].map(([, attrs]) => attrs);
  assert.equal(iframes.length, 1, `la página publica ${iframes.length} iframes, se espera uno solo`);
  assert.doesNotMatch(html, /<object\b|<embed\b|<frame\b/i, 'la página incrusta otro recurso embebido');

  const attrs = iframes[0];
  const src = atributo(attrs, 'src') ?? '';
  const url = new URL(src);
  assert.equal(url.origin, 'https://www.google.com', 'el iframe no es de Google Maps');
  assert.equal(url.pathname, '/maps', 'el iframe no apunta a /maps');
  assert.equal(url.searchParams.get('q'), `${r.coordenadas.latitud},${r.coordenadas.longitud}`, 'el iframe no usa las coordenadas de la fuente');
  assert.equal(url.searchParams.get('output'), 'embed', 'el iframe no usa la vista embebida de Google Maps');
  assert.equal(atributo(attrs, 'loading'), 'lazy', 'el iframe no difiere la carga');
  assert.equal(atributo(attrs, 'referrerpolicy'), 'no-referrer-when-downgrade', 'el iframe no limita el referrer');
  const title = atributo(attrs, 'title') ?? '';
  assert.ok(title.length > 10 && title.includes(r.nombre), 'el iframe no tiene un title descriptivo con el nombre del restaurante');

  // Fuera del iframe del mapa no hay otros recursos remotos en la página.
  for (const [, etiqueta, attrsDeRecurso] of html.matchAll(
    /<(script|img|source|video|audio|track|object|embed)\b([^>]*)>/gi,
  )) {
    for (const [, nombre, valor] of attrsDeRecurso.matchAll(/\b(src|srcset|data-src)="([^"]*)"/gi)) {
      assert.doesNotMatch(
        valor,
        /^(?:[a-z]+:)?\/\//i,
        `<${etiqueta.toLowerCase()}> ${nombre} carga un recurso fuera del origen: ${valor}`,
      );
    }
  }

  const sinEstructurados = html.replace(/<script\b[\s\S]*?<\/script>/gi, ' ');
  const enAnclas = anclas(sinEstructurados).filter(({ href }) => href === r.mapa.url);
  assert.equal(enAnclas.length >= 1, true, 'la página no enlaza la ficha de Google Maps');
  const fueraDeAnclas = sinEstructurados.replace(/<a\b[\s\S]*?<\/a>/gi, ' ');
  assert.equal(fueraDeAnclas.includes(r.mapa.url), false, 'el enlace de Maps aparece fuera de un <a>');
});

test('K3 · el horario de /contacto es el del home, con su mismo aviso', () => {
  const r = negocio();
  const enContacto = textoVisible(bloqueDeHorario(pagina(CONTACTO)));
  const enHome = textoVisible(bloqueDeHorario(pagina(HOME)));

  assert.equal(enContacto, enHome, 'el horario publicado en /contacto difiere del home');
  for (const bloque of r.horarios) {
    assert.ok(enContacto.includes(bloque.etiqueta), `el horario no publica «${bloque.etiqueta}»`);
    assert.ok(
      enContacto.includes(formatearRangoHorario(bloque)),
      `el horario no publica el rango de «${bloque.etiqueta}»`,
    );
  }
  assert.match(enContacto, /festivos[^.]*whatsapp/i, 'el horario no avisa que los festivos se confirman por WhatsApp');
});

test('K4 · el Restaurant del JSON-LD lleva hasMap y la dirección publicada, sin priceRange', () => {
  const r = negocio();
  const html = pagina(CONTACTO);
  const restaurantes = jsonLd(html).filter((bloque) => bloque['@type'] === 'Restaurant');
  assert.equal(restaurantes.length, 1, `hay ${restaurantes.length} bloques Restaurant, se espera uno solo`);

  const datos = restaurantes[0];
  assert.equal(datos.name, r.nombre);
  assert.equal(datos.hasMap, r.mapa.url, 'el JSON-LD no publica el enlace de Maps de la fuente');
  assert.deepEqual(
    datos.address,
    { '@type': 'PostalAddress', ...direccionEstructurada(r) },
    'la dirección estructurada no es la de la fuente',
  );

  // La dirección estructurada reconstruye, campo por campo, la que se publica
  // como texto: las dos formas dicen lo mismo.
  const { streetAddress, addressLocality, addressRegion, addressCountry } = datos.address;
  assert.equal(
    [streetAddress, addressLocality, addressRegion, addressCountry].join(', '),
    textoDe(html, 'data-direccion'),
    'la dirección estructurada no coincide con la publicada en el texto',
  );

  const serializado = JSON.stringify(datos);
  assert.equal(serializado.includes('priceRange'), false, 'el JSON-LD publica priceRange, que no tiene fuente');
  assert.equal(serializado.includes(r.referencia), false, 'la referencia de llegada entra en el JSON-LD');
});

test('K4 · el Restaurant de /contacto es el mismo que publica el home', () => {
  const delHome = jsonLd(pagina(HOME)).find((bloque) => bloque['@type'] === 'Restaurant');
  const delContacto = jsonLd(pagina(CONTACTO)).find((bloque) => bloque['@type'] === 'Restaurant');
  assert.ok(delHome, 'el home no publica un Restaurant');
  assert.ok(delContacto, '/contacto no publica un Restaurant');
  assert.deepEqual(delContacto, delHome, 'el dato estructurado de /contacto difiere del home');
});
