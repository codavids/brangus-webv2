import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * N1 · La cabecera es la misma en las seis páginas y siempre ofrece una acción.
 *
 * Pedido del humano: el header del home era distinto al de las otras cinco, y
 * quería un CTA siempre disponible. Lo que se verifica acá es la consistencia
 * estructural —marca, navegación y acción— no el aspecto: la composición la
 * decide el modelo de UI sobre esta base.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => readFileSync(path.join(raiz, rel), 'utf8');
const textoVisible = (html) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const RUTAS = ['/', '/carta/', '/reservas/', '/eventos/', '/contacto/', '/preguntas-frecuentes/'];

const cabeceraDe = (ruta) => {
  const html = leer(path.join('dist', ruta, 'index.html'));
  const encontrada = /<header class="cabecera"[^>]*>([\s\S]*?)<\/header>/.exec(html);
  assert.ok(encontrada, `/${ruta.replace(/^\/|\/$/g, '')} no renderiza la cabecera compartida`);
  return encontrada[1];
};

test('N1 · la cabecera es idéntica en las seis páginas', () => {
  const firmas = RUTAS.map((ruta) => {
    const bloque = cabeceraDe(ruta);
    const marca = /<a class="cabecera__marca"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(bloque);
    assert.ok(marca, `la cabecera de ${ruta} no tiene marca`);
    // La navegación se compara por etiquetas en orden. Cuál de ellas sea la página
    // actual cambia por página: eso se verifica aparte, no acá.
    const nav = /<nav class="cabecera__nav"[^>]*>([\s\S]*?)<\/nav>/.exec(bloque);
    assert.ok(nav, `la cabecera de ${ruta} no tiene navegación`);
    // Una sola navegación por cabecera: un segundo `nav` (el de secciones que
    // tenía /carta) se superpone con el índice de la página y rompe la igualdad.
    assert.equal(
      (bloque.match(/<nav\b/g) ?? []).length,
      1,
      `la cabecera de ${ruta} tiene más de una navegación`,
    );
    const items = [
      ...nav[1].matchAll(
        /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|<span class="cabecera__actual"[^>]*>([\s\S]*?)<\/span>/g,
      ),
    ].map(([, , textoEnlace, textoActual]) => textoVisible(textoEnlace ?? textoActual));
    const current = /<span class="cabecera__actual"[^>]*>([\s\S]*?)<\/span>/.exec(nav[1]);
    assert.ok(current, `la cabecera de ${ruta} no marca la página actual`);
    const cta = /<a class="cabecera__cta"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(bloque);
    assert.ok(cta, `la cabecera de ${ruta} no tiene CTA`);
    return {
      ruta,
      marca: `${marca[1]} → ${textoVisible(marca[2])}`,
      items,
      actual: textoVisible(current[1]),
      cta: textoVisible(cta[2]),
    };
  });

  const referencia = firmas[0];
  for (const firma of firmas.slice(1)) {
    assert.deepEqual(
      firma.items,
      referencia.items,
      `la navegación de ${firma.ruta} no coincide con la del home`,
    );
    assert.equal(firma.marca, referencia.marca, `la marca de ${firma.ruta} difiere de la del home`);
    assert.equal(firma.cta, referencia.cta, `el CTA de ${firma.ruta} difiere del del home`);
    // Cada página marca la suya: si todas marcaran la misma, la cabecera no sería
    // la misma pieza, sería una copia con el dato equivocado.
    assert.notEqual(firma.actual, referencia.actual, `${firma.ruta} marca la misma página actual que el home`);
    assert.ok(firma.items.includes(firma.actual), `la página actual de ${firma.ruta} no está en su propia navegación`);
  }
});

test('N1 · cada cabecera ofrece el mismo CTA y no enlaza la página actual', () => {
  const reservas = new Set();
  for (const ruta of RUTAS) {
    const bloque = cabeceraDe(ruta);
    const cta = /<a class="cabecera__cta"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(bloque);
    assert.ok(cta, `la cabecera de ${ruta} no tiene CTA`);
    assert.equal(textoVisible(cta[2]), 'Reservar', `el CTA de ${ruta} no se rotula «Reservar»`);
    assert.match(cta[1], /^https:\/\/wa\.me\/\d+\?text=/, `el CTA de ${ruta} no abre WhatsApp con mensaje`);
    reservas.add(cta[1]);

    // N1: la página actual aparece como texto, nunca como enlace a sí misma.
    const actual = /<span class="cabecera__actual"[^>]*>([\s\S]*?)<\/span>/.exec(bloque);
    assert.ok(actual, `la cabecera de ${ruta} no marca la página actual`);
    const propia = ruta === '/' ? '/' : ruta.replace(/\/$/, '');
    const navegacion = [...bloque.matchAll(/<nav class="cabecera__nav"[^>]*>([\s\S]*?)<\/nav>/g)]
      .flatMap(([, nav]) => [...nav.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href));
    assert.ok(
      !navegacion.includes(propia),
      `la cabecera de ${ruta} se enlaza a sí misma (${propia})`,
    );
  }
  assert.equal(reservas.size, 1, 'las seis cabeceras no apuntan al mismo CTA de WhatsApp');
});
