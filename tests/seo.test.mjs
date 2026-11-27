import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { direccionEstructurada, formatearDireccion, validarRestaurante } from '../src/lib/esquema.ts';

/**
 * SEO, AEO y GEO del build (S16, S17, S18).
 *
 * Todo se verifica sobre `dist/`, es decir sobre lo que el build entrega: un
 * JSON-LD `Restaurant` con los datos de `restaurante.json`, título y
 * descripción únicos, `robots.txt` con los rastreadores de asistentes, y un
 * `sitemap.xml` generado en el build con origen de prueba.
 *
 * S18 separa dos auditorías que no se mezclan: los enlaces internos se
 * comprueban contra las rutas que existen en `dist/` (nunca 404), y los
 * externos se listan aparte para chequearlos contra el destino en vivo. Un
 * fallo externo es un fallo externo, no una ruta faltante del build.
 *
 * El origen público sigue bloqueado (S17): el único origen admitido por ahora
 * es el de prueba `https://branguscampestre.test`.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const ORIGEN_DE_PRUEBA = 'https://branguscampestre.test';
const BOTS = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'];
const DIAS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const restaurante = () => validarRestaurante(JSON.parse(leer('src/data/restaurante.json')));

function archivosDeDist(directorio = 'dist') {
  return readdirSync(ruta(directorio), { withFileTypes: true }).flatMap((entrada) =>
    entrada.isDirectory()
      ? archivosDeDist(path.join(directorio, entrada.name))
      : [path.join(directorio, entrada.name)],
  );
}

function paginas() {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  return archivosDeDist().filter((archivo) => archivo.endsWith('.html')).map((archivo) => archivo.split(path.sep).join('/'));
}

function home() {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  return leer('dist/index.html');
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

/** Anclas del documento con `href` y texto visible. */
function anclas(html) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    href: atributo(atributos, 'href'),
    texto: interior.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  }));
}

/** Bloques JSON-LD del documento, ya parseados. */
function jsonLd(html) {
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(
    ([, contenido]) => JSON.parse(contenido),
  );
}

/** Resuelve una ruta del sitio al archivo que el build emitió, o `null`. */
function archivoDeRuta(rutaDelSitio) {
  const limpia = rutaDelSitio.replace(/^\//, '').replace(/\/$/, '');
  if (limpia === '') return 'dist/index.html';
  for (const candidato of [`dist/${limpia}`, `dist/${limpia}/index.html`, `dist/${limpia}.html`]) {
    if (existsSync(ruta(candidato))) return candidato;
  }
  return null;
}

test('S16 · title y description son únicos y no vacíos en todo el build', () => {
  const vistos = { title: new Map(), description: new Map() };
  for (const archivo of paginas()) {
    const html = leer(archivo);
    const title = /<title>([\s\S]*?)<\/title>/i.exec(html);
    const description = /<meta\b[^>]*name="description"[^>]*content="([^"]*)"/i.exec(html);
    assert.ok(title, `${archivo} no tiene <title>`);
    assert.ok(description, `${archivo} no tiene <meta name="description">`);
    assert.ok(title[1].trim().length > 0 && description[1].trim().length > 0, `${archivo} publica un metadato vacío`);
    for (const [clave, valor] of [['title', title[1].trim()], ['description', description[1].trim()]]) {
      const anterior = vistos[clave].get(valor);
      assert.equal(anterior, undefined, `${archivo} repite el ${clave} de ${anterior}`);
      vistos[clave].set(valor, archivo);
    }
  }
  assert.match(home(), /<html\b[^>]*\blang="es"/i, 'el documento no declara lang="es"');
});

test('S16 · hay un JSON-LD Restaurant armado con los datos confirmados', () => {
  const r = restaurante();
  const bloques = jsonLd(home());
  assert.equal(bloques.length, 1, `hay ${bloques.length} bloques JSON-LD, se espera uno solo`);
  const datos = bloques[0];
  assert.equal(datos['@context'], 'https://schema.org');
  assert.equal(datos['@type'], 'Restaurant');
  assert.equal(datos.name, r.nombre);
  assert.equal(datos.telephone, r.telefono);
  assert.deepEqual(datos.address, { '@type': 'PostalAddress', ...direccionEstructurada(r) });
  assert.deepEqual(datos.geo, {
    '@type': 'GeoCoordinates',
    latitude: r.coordenadas.latitud,
    longitude: r.coordenadas.longitud,
  });
  assert.deepEqual(datos.sameAs, [r.instagram]);
  assert.equal(datos.servesCuisine, 'Carnes a la parrilla');
  assert.equal(datos.hasMap, r.mapa.url);

  // Los tres bloques de horario salen del archivo de datos, sin días de más.
  assert.equal(datos.openingHoursSpecification.length, 3);
  for (const [indice, bloque] of r.horarios.entries()) {
    assert.deepEqual(datos.openingHoursSpecification[indice], {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: bloque.dias.map((dia) => `https://schema.org/${DIAS[dia - 1]}`),
      opens: bloque.apertura,
      closes: bloque.cierre,
    });
  }

  // La dirección del JSON-LD es la oficial: la referencia de llegada nunca entra.
  assert.doesNotMatch(JSON.stringify(datos), new RegExp(r.referencia, 'i'));
  assert.doesNotMatch(JSON.stringify(datos.address), /Bosques de Rosa Blanca/i);
  assert.equal(JSON.stringify(datos).includes(formatearDireccion(r)), false, 'la dirección se publica como texto corrido');
});

test('S16 · el JSON-LD no inventa precio, menú, nombre alterno ni estado en vivo', () => {
  const texto = JSON.stringify(jsonLd(home()));
  for (const prohibido of ['priceRange', 'hasMenu', '"menu"', 'alternateName', 'reviewRating', 'aggregateRating']) {
    assert.equal(texto.includes(prohibido), false, `el JSON-LD publica «${prohibido}», que no tiene fuente autorizada`);
  }
  assert.doesNotMatch(texto, /abierto|cerrado/i, 'el JSON-LD publica el estado de apertura (S7)');
});

test('S17 · robots.txt permite explícitamente a los rastreadores de asistentes', () => {
  const robots = leer('public/robots.txt');
  for (const bot of BOTS) {
    const bloque = new RegExp(`User-agent:\\s*${bot}\\s*\\n\\s*Allow:\\s*/`, 'i');
    assert.match(robots, bloque, `robots.txt no permite explícitamente a ${bot}`);
  }
  const sitemap = /^\s*Sitemap:\s*(\S+)\s*$/im.exec(robots);
  assert.ok(sitemap, 'robots.txt no apunta al sitemap');
  assert.equal(sitemap[1], `${ORIGEN_DE_PRUEBA}/sitemap.xml`, 'robots.txt no usa el origen de prueba del sitemap');
  assert.doesNotMatch(
    robots,
    /garantiza|posicionamiento asegurado|recomendad[oa] por un (?:buscador|asistente)/i,
    'robots.txt presenta las directivas como prueba de rastreo o posicionamiento',
  );
  assert.ok(existsSync(ruta('dist/robots.txt')), 'el build no copia robots.txt a dist/');
});

test('S17 · el sitemap se genera en el build con el origen de prueba', () => {
  assert.ok(existsSync(ruta('dist/sitemap.xml')), 'el build no genera dist/sitemap.xml');
  const xml = leer('dist/sitemap.xml');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc.replace(/&amp;/g, '&'));
  assert.ok(locs.length >= 1, 'el sitemap no publica ninguna URL');
  assert.equal(new Set(locs).size, locs.length, 'el sitemap repite URLs');
  for (const loc of locs) {
    assert.ok(loc.startsWith(`${ORIGEN_DE_PRUEBA}/`), `el sitemap publica una URL fuera del origen de prueba: ${loc}`);
    const delSitio = new URL(loc);
    assert.equal(delSitio.origin, ORIGEN_DE_PRUEBA, `el sitemap cambia de origen en ${loc}`);
    assert.ok(archivoDeRuta(delSitio.pathname) !== null, `el sitemap publica una ruta que no existe en dist/: ${loc}`);
  }
  assert.ok(locs.includes(`${ORIGEN_DE_PRUEBA}/`), 'el sitemap no incluye el home');
});

test('S17 · el sitemap cubre todas las páginas del build y ninguna de más', () => {
  const xml = leer('dist/sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc.replace(/&amp;/g, '&'));
  const publicadas = new Set(locs.map((loc) => new URL(loc).pathname));
  for (const archivo of paginas()) {
    const relativo = archivo.replace(/^dist\//, '');
    if (/(?:^|\/)(?:404|500)\.html$/.test(relativo)) continue;
    const delSitio = relativo.endsWith('index.html')
      ? `/${relativo.slice(0, -'index.html'.length)}`
      : `/${relativo}`;
    assert.ok(publicadas.has(delSitio), `el sitemap omite ${delSitio}, que el build emitió en ${archivo}`);
  }
  assert.equal(publicadas.size, paginas().length, 'el sitemap publica rutas que el build no emitió');
});

test('S18 · todo enlace interno del home apunta a algo que existe en dist/', () => {
  const html = home();
  const internos = anclas(html).filter(({ href }) => href !== null && !/^(?:[a-z]+:|\/\/)/i.test(href));
  assert.ok(internos.length >= 3, 'el home no publica enlaces internos');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id));
  for (const { href, texto } of internos) {
    assert.notEqual(texto, '', `el enlace interno ${href} no tiene texto`);
    const [rutaDelSitio, fragmento] = href.split('#');
    if (fragmento !== undefined) {
      assert.ok(ids.has(fragmento), `el enlace «${texto}» apunta al fragmento #${fragmento}, que no existe en el documento`);
    }
    if (rutaDelSitio !== '') {
      assert.ok(archivoDeRuta(rutaDelSitio) !== null, `el enlace «${texto}» apunta a ${rutaDelSitio}, que no existe en dist/`);
    }
  }
});

test('S18 · los enlaces externos se auditan aparte y no llevan datos de más', () => {
  const r = restaurante();
  const externos = anclas(home()).filter(({ href }) => href !== null && /^https?:/i.test(href));
  const destinos = new Set(externos.map(({ href }) => new URL(href).origin));
  assert.deepEqual(
    [...destinos].sort(),
    ['https://maps.app.goo.gl', 'https://wa.me', 'https://www.instagram.com'],
    'aparece un destino externo fuera del conjunto público conocido',
  );

  // La reserva sólo lleva el mensaje prellenado de S4: nada de nombre, fecha ni personas.
  const reservas = externos.filter(({ href }) => href.startsWith('https://wa.me/'));
  assert.equal(reservas.length >= 1, true, 'el home no enlaza la reserva por WhatsApp');
  for (const { href } of reservas) {
    const url = new URL(href);
    assert.equal(url.pathname, `/${r.whatsapp.numero}`, 'el enlace de reserva no apunta al número confirmado');
    assert.deepEqual([...url.searchParams.keys()], ['text'], 'el enlace de reserva lleva parámetros de más');
    assert.equal(url.searchParams.get('text'), r.whatsapp.mensaje);
  }

  assert.ok(
    externos.some(({ href }) => href === r.mapa.url),
    'el home no enlaza la ficha de Google Maps',
  );
  assert.ok(
    externos.some(({ href }) => href === r.instagram),
    'el home no enlaza Instagram',
  );
});
