import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { formatearDireccion, validarRestaurante } from '../src/lib/esquema.ts';
import { enlaceWhatsapp } from '../src/lib/whatsapp.ts';

/**
 * Home editorial de T7 (S13, S14, S23, más el trabajo de AEO del hero en S16).
 *
 * El primer pantallazo de S23 se mide en un navegador real a 390 × 844 px; acá
 * se fija el contrato estático que lo hace posible: qué textos y acciones
 * existen en el build, en qué orden y sin depender de JavaScript.
 *
 * Los límites de movimiento de S13 también son estáticos: un solo
 * `IntersectionObserver` propio, minificado y por debajo de 1 KB, usado sólo
 * para el revelado de los destacados, sin escalonado, y apagado bajo
 * `prefers-reduced-motion: reduce`.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const restaurante = () => validarRestaurante(JSON.parse(leer('src/data/restaurante.json')));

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

/** Atributos y texto visible de cada `<a>` del HTML, en orden de aparición. */
function anclas(html) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    atributos,
    texto: textoVisible(interior),
  }));
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

/** Primer bloque del home (S5), marcado con `data-bloque-primario`. */
function bloquePrimario(html) {
  const encontrado = /<section\b[^>]*\sdata-bloque-primario(?=[\s>=])[^>]*>([\s\S]*?)<\/section>/i.exec(html);
  assert.ok(encontrado, 'el home no marca su primer bloque con data-bloque-primario');
  return encontrado[0];
}

/** Contenido de los `<script>` inline del documento (sin `src`). */
function scriptsInline(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, atributos]) => !/\bsrc=/.test(atributos))
    .map(([, , contenido]) => contenido);
}

/** Enlaces de una hoja de estilos, sin comentarios. */
function sinComentarios(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

test('S14 · landmarks: un solo main, header, nav y footer, con salto al contenido primero', () => {
  const html = dist();
  assert.equal(html.match(/<main\b/gi)?.length, 1, 'el home debe tener un solo <main>');
  assert.match(html, /<header\b/i, 'falta el landmark <header>');
  assert.match(html, /<nav\b/i, 'falta el landmark <nav>');
  assert.match(html, /<footer\b/i, 'falta el landmark <footer>');
  const primera = anclas(html)[0];
  assert.ok(primera, 'el documento no tiene enlaces');
  assert.equal(primera.texto, 'Saltar al contenido', 'el primer enlace debe ser el salto al contenido');
  assert.equal(atributo(primera.atributos, 'href'), '#contenido');
  assert.match(html, /<main\b[^>]*\sid="contenido"/, 'el <main> no tiene el id del salto al contenido');
});

test('S16 · hay un solo h1 y nombra producto y ciudad, no la marca', () => {
  const html = dist();
  assert.equal(html.match(/<h1\b/gi)?.length, 1, 'el home debe tener un solo <h1>');
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const texto = textoVisible(h1[1]);
  assert.match(texto, /parrilla/i, `el h1 no nombra el producto: «${texto}»`);
  assert.ok(texto.includes(restaurante().ciudad.nombre), `el h1 no nombra la ciudad: «${texto}»`);
  assert.notEqual(texto, restaurante().nombre, 'el h1 repite la marca en vez de nombrar producto y ciudad');
});

test('S14 · las tres acciones de I1 llegan con teclado y tienen nombre accesible', () => {
  const r = restaurante();
  const enlaces = anclas(dist());
  const destinos = [
    ['reservar por WhatsApp', enlaceWhatsapp(r.whatsapp)],
    ['llamar', `tel:${r.telefono}`],
    ['abrir el mapa', r.mapa.url],
  ];
  for (const [accion, destino] of destinos) {
    const encontrados = enlaces.filter(({ atributos }) => atributo(atributos, 'href') === destino);
    assert.ok(encontrados.length >= 1, `no hay enlace para ${accion} (${destino})`);
    for (const { texto } of encontrados) {
      assert.notEqual(texto, '', `el enlace de ${accion} no tiene nombre accesible`);
    }
  }
  const html = dist();
  assert.equal(/tabindex="[1-9]/.test(html), false, 'hay un tabindex positivo que impone otro orden de foco');
  assert.equal(/<(?:div|span)\b[^>]*role="button"/.test(html), false, 'hay un botón simulado sin teclado nativo');
});

test('S14 · el foco visible no se borra en la hoja del home', () => {
  const css = sinComentarios(leer('src/styles/home.css'));
  assert.doesNotMatch(css, /outline\s*:\s*(?:none|0)\b/i, 'home.css borra el indicador de foco');
  assert.match(
    sinComentarios(leer('src/styles/base.css')),
    /:focus-visible[^{]*\{[^}]*outline\s*:/,
    'falta la regla de foco visible',
  );
});

test('S23 · marca, estado, dirección completa y CTA viven en el primer bloque estático', () => {
  const html = dist();
  const r = restaurante();
  const hero = bloquePrimario(html);
  assert.match(hero, /\sdata-estado(?=[\s>=])/, 'el primer bloque no trae el estado de apertura');
  const direccion = /<[a-z][^>]*\sdata-direccion(?=[\s>=])[^>]*>([\s\S]*?)<\/[a-z]+>/i.exec(hero);
  assert.ok(direccion, 'el primer bloque no trae la dirección con data-direccion');
  assert.equal(textoVisible(direccion[1]), formatearDireccion(r));
  assert.match(hero, /\sdata-variante="primario"/, 'el primer bloque no trae el CTA primario');
  // Sólo el badge nace oculto (S7): el resto del primer bloque se pinta sin JS.
  const ocultos = [...hero.matchAll(/<[a-z][^>]*\shidden(?=[\s>=])[^>]*>/gi)];
  assert.equal(ocultos.length, 1, `hay ${ocultos.length} elementos ocultos en el primer bloque, se espera uno`);
  assert.match(ocultos[0][0], /\sdata-estado(?=[\s>=])/, 'el único oculto del primer bloque debe ser el badge');
  const marca = /<header\b[\s\S]*?<\/header>/i.exec(html);
  assert.ok(marca, 'falta la cabecera');
  assert.ok(marca.index < html.indexOf(hero), 'la marca debe leerse antes del primer bloque');
  assert.ok(textoVisible(marca[0]).includes(r.nombre), 'la cabecera no muestra la marca');
});

test('S23 · el horario completo sigue al primer bloque y se alcanza con un salto', () => {
  const html = dist();
  const hero = html.indexOf(bloquePrimario(html));
  const horario = /<section\b[^>]*\sid="horario"[^>]*>/i.exec(html);
  assert.ok(horario, 'la tabla de horarios no tiene id="horario"');
  assert.ok(horario.index > hero, 'el horario debe venir después del primer bloque');
  // N1 (revisado): la cabecera es la misma en las seis páginas y ya no lleva
  // anclas de sección. El horario sigue en su lugar, con su id, a un scroll.
  const cabecera = /<header class="cabecera"[^>]*>([\s\S]*?)<\/header>/.exec(html);
  assert.ok(cabecera, 'el home no renderiza la cabecera compartida');
  assert.doesNotMatch(cabecera[1], /href="#/, 'la cabecera del home volvió a llevar anclas de sección');
  assert.doesNotMatch(html, /<section\b[^>]*\sid="horario"[^>]*>[^<]*<script/i, 'el horario no debe depender de JS');
});

test('S13 · el único movimiento propio es el revelado de los destacados', () => {
  const html = dist();
  const revelado = scriptsInline(html).filter((contenido) => contenido.includes('IntersectionObserver'));
  assert.equal(revelado.length, 1, `hay ${revelado.length} scripts con IntersectionObserver, se espera uno`);
  const script = revelado[0];
  assert.ok(script.length < 1024, `el revelado pesa ${script.length} B sin comprimir (S13 pide < 1024 B)`);
  assert.match(script, /prefers-reduced-motion:\s*no-preference/, 'el revelado no se apaga con movimiento reducido');
  assert.match(script, /\.destacados__plato/, 'el observador no está atado a los destacados');
  assert.doesNotMatch(script, /transition-delay|setTimeout\(/, 'el revelado no puede tener escalonado');
  assert.equal(
    html.match(/IntersectionObserver/g)?.length,
    1,
    'hay más de un IntersectionObserver en el documento (S13 permite uno solo)',
  );
});

test('S13 · el revelado se apaga y el contenido queda visible con movimiento reducido', () => {
  const css = sinComentarios(leer('src/styles/home.css'));
  const sinMovimiento = /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{([\s\S]*?)\n\}/.exec(css);
  assert.ok(sinMovimiento, 'home.css no limita el revelado a prefers-reduced-motion: no-preference');
  assert.match(sinMovimiento[1], /\[data-revelar\][^}]*\{[^}]*opacity:\s*0/, 'el revelado no se activa por atributo');
  assert.match(sinMovimiento[1], /transition:\s*opacity/, 'el revelado no declara su transición');
  const reducido = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?)\n\}/.exec(css);
  assert.ok(reducido, 'home.css no declara el caso de movimiento reducido');
  assert.match(reducido[1], /\.destacados__plato[^{]*\{[^}]*opacity:\s*1/, 'sin movimiento reducido el contenido no queda visible');
  assert.match(reducido[1], /transition:\s*none/, 'sin movimiento reducido queda una transición');
});

test('S13 · el home no anima nada más que el revelado', () => {
  const css = sinComentarios(leer('src/styles/home.css'));
  for (const prohibido of [/@keyframes/i, /\banimation\s*:/i, /(?:^|[;{\s])transform\s*:/i, /will-change/i, /scroll-behavior/i]) {
    assert.doesNotMatch(css, prohibido, `home.css declara movimiento fuera de alcance: ${prohibido}`);
  }
  const sinRevelado = css.replace(/@media\s*\(prefers-reduced-motion:[^)]*\)\s*\{[\s\S]*?\n\}/g, ' ');
  assert.doesNotMatch(sinRevelado, /\btransition\s*:/i, 'home.css anima algo además del revelado');
});

test('S3 · la referencia se publica como referencia de llegada, nunca como dirección', () => {
  const html = dist();
  const r = restaurante();
  const direccion = /<[a-z][^>]*\sdata-direccion(?=[\s>=])[^>]*>([\s\S]*?)<\/[a-z]+>/i.exec(html);
  assert.ok(direccion, 'falta la dirección con data-direccion');
  assert.doesNotMatch(textoVisible(direccion[1]), new RegExp(r.referencia, 'i'), 'la referencia entró en la dirección');
  const referencia = /<[a-z][^>]*\sdata-referencia(?=[\s>=])[^>]*>([\s\S]*?)<\/[a-z]+>/i.exec(html);
  assert.ok(referencia, 'falta la referencia de llegada');
  const texto = textoVisible(referencia[1]);
  assert.match(texto, /^Referencia:/, `la referencia no se presenta como tal: «${texto}»`);
  assert.ok(texto.includes(r.referencia), 'la referencia publicada no es la del archivo de datos');
});

test('S16 · el hero trae un párrafo de respuesta directa, sin datos inventados', () => {
  const html = dist();
  const r = restaurante();
  const respuesta = /<p\b[^>]*\sdata-respuesta(?=[\s>=])[^>]*>([\s\S]*?)<\/p>/i.exec(bloquePrimario(html));
  assert.ok(respuesta, 'el primer bloque no trae el párrafo de respuesta con data-respuesta');
  const texto = textoVisible(respuesta[1]);
  assert.ok(texto.includes(r.ciudad.nombre), `la respuesta no nombra la ciudad: «${texto}»`);
  assert.ok(texto.includes(r.ciudad.departamento), `la respuesta no nombra el departamento: «${texto}»`);
  assert.ok(texto.length > 60, `la respuesta es demasiado corta: «${texto}»`);
});

test('S15 · el bloque del lugar publica fotos de ambiente con medidas, alt y sin platos', () => {
  const html = dist();
  const lugar = /<section\b[^>]*\sdata-lugar(?=[\s>=])[^>]*>([\s\S]*?)<\/section>/i.exec(html);
  assert.ok(lugar, 'el home no tiene el bloque El lugar');

  // Las fotos son de ambiente: no representan ningún plato de la carta (S15).
  const figuras = [...lugar[1].matchAll(/<figure\b([^>]*)>([\s\S]*?)<\/figure>/gi)];
  assert.ok(figuras.length >= 1, 'el bloque del lugar no publica ninguna foto');
  for (const [, atributos, interior] of figuras) {
    const img = /<img\b([^>]*)>/i.exec(interior);
    assert.ok(img, 'una figura del lugar no trae <img>');
    assert.ok(atributo(atributos, 'data-foto'), 'la figura no declara data-foto');
    assert.ok(Number(atributo(img[1], 'width')) > 0 && Number(atributo(img[1], 'height')) > 0, 'la foto no declara width y height reales');
    assert.ok((atributo(img[1], 'alt') ?? '').length > 30, 'la foto no trae un alt descriptivo en español');
    assert.doesNotMatch(atributo(img[1], 'alt') ?? '', /hamburgues|\bcarne|\bcorte|tomahawk|rib\s?eye|churrasco|brangus|pescado|bistec|plato/i, 'el alt presenta la foto como un plato');
  }

  // El bloque conserva su titular y no gana texto que asocie foto y plato.
  const titulo = /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(lugar[1]);
  assert.ok(titulo, 'el bloque del lugar no tiene encabezado');
  assert.match(textoVisible(titulo[1]), /Techo de palma, mesas de madera y luces cálidas/);
});
