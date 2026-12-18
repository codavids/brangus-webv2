import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { formatearDireccion, formatearRangoHorario, validarRestaurante } from '../src/lib/esquema.ts';

/**
 * 404 (S1) — página no encontrada del sitio estático.
 *
 * Se verifica sobre `dist/404.html`, que es lo que entrega el build (y lo que
 * Vercel sirve para rutas desconocidas): `noindex`, un único `<h1>`, título y
 * descripción propios, accesos a las rutas principales, CTA de WhatsApp, pie
 * con dirección y horario, y ausencia en el sitemap.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const PAGINA = 'dist/404.html';

const restaurante = () => validarRestaurante(JSON.parse(leer('src/data/restaurante.json')));

function html404() {
  assert.ok(existsSync(ruta(PAGINA)), 'falta dist/404.html: corré `npm run build`');
  return leer(PAGINA);
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

function archivoDeRuta(rutaDelSitio) {
  const limpia = rutaDelSitio.replace(/^\//, '').replace(/\/$/, '');
  if (limpia === '') return 'dist/index.html';
  for (const candidato of [`dist/${limpia}`, `dist/${limpia}/index.html`, `dist/${limpia}.html`]) {
    if (existsSync(ruta(candidato))) return candidato;
  }
  return null;
}

function paginasDeDist(directorio = 'dist') {
  if (!existsSync(ruta(directorio))) return [];
  return readdirSync(ruta(directorio), { withFileTypes: true }).flatMap((entrada) =>
    entrada.isDirectory()
      ? paginasDeDist(path.join(directorio, entrada.name))
      : [path.join(directorio, entrada.name)],
  );
}

test('S1 · el build emite 404.html con noindex, un h1 y metadatos propios', () => {
  const html = html404();
  assert.match(html, /<html\b[^>]*\blang="es"/i, 'el 404 no declara lang="es"');

  const metaRobots = [...html.matchAll(/<meta\b([^>]*)>/gi)]
    .map(([, attrs]) => attrs)
    .filter((attrs) => /name="robots"/i.test(attrs));
  assert.ok(
    metaRobots.some((attrs) => /content="[^"]*noindex/i.test(attrs)),
    'el 404 no publica <meta name="robots" content="noindex">',
  );

  const h1s = [...html.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi)];
  assert.equal(h1s.length, 1, `el 404 tiene ${h1s.length} <h1>; se espera uno`);

  const title = /<title>([\s\S]*?)<\/title>/i.exec(html);
  const description = /<meta\b[^>]*name="description"[^>]*content="([^"]*)"/i.exec(html);
  assert.ok(title && title[1].trim() !== '', 'el 404 no tiene <title>');
  assert.ok(description && description[1].trim() !== '', 'el 404 no tiene meta description');

  const repetidos = paginasDeDist()
    .filter((archivo) => archivo.endsWith('.html') && archivo.replace(/\\/g, '/') !== PAGINA)
    .filter((archivo) => {
      const otro = leer(archivo);
      return otro.includes(`<title>${title[1]}</title>`) || otro.includes(`content="${description[1]}"`);
    });
  assert.deepEqual(repetidos, [], 'el título o la descripción del 404 repiten los de otra página');
});

test('S1 · el 404 lleva al visitante de vuelta al sitio con accesos reales', () => {
  const html = html404();
  const anclas = [...html.matchAll(/<a\b([^>]*)>/gi)].map(([, attrs]) => atributo(attrs, 'href')).filter(Boolean);

  for (const destino of ['/', '/carta/', '/reservas/', '/contacto/']) {
    assert.ok(anclas.includes(destino), `el 404 no enlaza ${destino}`);
    assert.notEqual(archivoDeRuta(destino), null, `${destino} no existe en dist/`);
  }
  assert.ok(
    anclas.some((href) => href.startsWith('https://wa.me/')),
    'el 404 no publica el CTA de reserva por WhatsApp',
  );

  for (const href of anclas.filter((h) => !/^(?:[a-z]+:|\/\/|#)/i.test(h))) {
    const soloRuta = href.split(/[?#]/)[0];
    if (soloRuta !== '') {
      assert.notEqual(archivoDeRuta(soloRuta), null, `el 404 enlaza ${href}, que no existe en dist/`);
    }
  }
});

test('S1 · el pie del 404 publica la dirección y el horario de restaurante.json', () => {
  const html = html404();
  const r = restaurante();
  assert.ok(html.includes(formatearDireccion(r)), 'el 404 no publica la dirección formateada');
  for (const bloque of r.horarios) {
    assert.ok(html.includes(formatearRangoHorario(bloque)), `el 404 no publica el horario de «${bloque.etiqueta}»`);
  }
});

test('S1 · el sitemap no publica el 404', () => {
  assert.ok(existsSync(ruta('dist/sitemap.xml')), 'falta dist/sitemap.xml');
  const xml = leer('dist/sitemap.xml');
  assert.doesNotMatch(xml, /<loc>[^<]*\/404\/?(?:<\/loc>|\.html<\/loc>)/i, 'el sitemap incluye la página 404');
});
