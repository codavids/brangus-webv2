import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * Eventos (E1–E4).
 *
 * Lo que se prueba es clase «caro» (B7): una cifra de personas o un precio que
 * nadie confirmó es un compromiso comercial; una foto publicada sin el `alt`
 * que ya está declarado o una foto con logo que no debía salir es un error de
 * marca; el mensaje de WhatsApp de eventos, si se confunde con el de reservas,
 * manda a la persona al trámite equivocado. El copy y la composición no se
 * testean: se miran.
 *
 * La fuente de la descripción es `src/imagenes.json` (terraza con techo de
 * palma, salón con cava y mesas largas); las tres fotos de ambiente y sus
 * `alt` son las que ya publica el bloque «El lugar» del home, que esta tarea no
 * toca. El test compara contra `ElLugar.astro` para que los dos lugares no se
 * separen con el tiempo.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

/** Saludo de eventos de E3, transcrito de la regla. */
const MENSAJE_EVENTO = 'Hola, quiero consultar por un evento en Brangus Campestre.';

/** Las tres fotos de ambiente publicadas, por el nombre del archivo original. */
const FOTOS_PUBLICADAS = ['terraza-mesa-larga', 'terraza-nocturna', 'exterior-guirnaldas'];

/** La foto del salón con cava: acredita la descripción, no se publica (lleva logo). */
const FOTO_DEL_SALON = 'salon-mesa-decorada-y-cava';

const negocio = () => JSON.parse(leer('src/data/restaurante.json'));

function pagina() {
  const archivo = 'dist/eventos/index.html';
  assert.ok(existsSync(ruta(archivo)), `falta ${archivo}: corré \`npm run build\``);
  return leer(archivo);
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

/** Anclas del documento con sus atributos crudos y su texto visible. */
function anclas(html) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    atributos,
    href: atributo(atributos, 'href'),
    texto: interior
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim(),
  }));
}

/** Texto visible del documento, sin etiquetas ni entidades. */
function textoVisible(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Bloques JSON-LD del documento, ya parseados. */
function jsonLd(html) {
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(
    ([, contenido]) => JSON.parse(contenido),
  );
}

/** Fotos publicadas: `src` de cada `<img>`, sin el hash del build. */
function fotos(html) {
  return [...html.matchAll(/<img\b([^>]*)>/gi)].map(([, atributos]) => ({
    atributos,
    src: atributo(atributos, 'src'),
    alt: atributo(atributos, 'alt'),
  }));
}

/** Alts declarados en el bloque «El lugar», que esta tarea no puede tocar. */
function altsDeElLugar() {
  return [...leer('src/components/ElLugar.astro').matchAll(/\balt:\s*'([^']+)'/g)].map(([, alt]) => alt);
}

test('E1 · la página no publica cifras de personas, precios, menús ni paquetes', () => {
  const html = pagina();
  const texto = textoVisible(html);

  for (const cifra of [/\d+\s*(?:personas|pax|invitados|comensales)/i, /\baforo\b|\bcapacidad\b/i]) {
    const encontrado = cifra.exec(texto);
    assert.equal(encontrado, null, `la página afirma «${encontrado?.[0]}», que no tiene fuente`);
  }
  for (const invento of [/\$\s?[\d.]/, /\bprecios?\b/i, /\bpaquetes?\b/i, /men[uú] de evento/i, /\bpor persona\b/i]) {
    const encontrado = invento.exec(texto);
    assert.equal(encontrado, null, `la página publica «${encontrado?.[0]}», que no tiene fuente autorizada`);
  }

  // El JSON-LD no puede afirmar lo que el texto no afirma (E4 completo abajo).
  const serializado = JSON.stringify(jsonLd(html));
  for (const prohibido of ['capacity', 'offers', 'price']) {
    assert.equal(serializado.includes(prohibido), false, `el JSON-LD publica «${prohibido}», que no tiene fuente`);
  }
  // «Eventos» es el nombre de la página: lo que no puede aparecer es el tipo `Event`.
  assert.doesNotMatch(serializado, /"@type"\s*:\s*"(?:[A-Za-z]*Event[A-Za-z]*)"/, 'el JSON-LD declara un tipo de evento');
});

test('E2 · el espacio se describe con los tres hechos que acredita el inventario de fotos', () => {
  const texto = textoVisible(pagina());
  for (const hecho of ['Terraza techada con techo de palma', 'salón con cava', 'mesas largas para grupos']) {
    assert.ok(texto.includes(hecho), `la descripción no publica «${hecho}», que el inventario acredita`);
  }
});

test('E2 · las tres fotos de ambiente son las publicadas, con el alt ya declarado en el home', () => {
  const html = pagina();
  const publicadas = fotos(html);
  assert.equal(publicadas.length, 3, `la página publica ${publicadas.length} fotos, se esperan tres de ambiente`);

  const alts = altsDeElLugar();
  assert.equal(alts.length, 3, 'el bloque «El lugar» cambió: no declara tres alts');
  assert.deepEqual(
    publicadas.map((foto) => foto.alt).sort(),
    [...alts].sort(),
    'las fotos de eventos no llevan los alts declarados en el bloque «El lugar»',
  );

  for (const foto of publicadas) {
    const origen = FOTOS_PUBLICADAS.find((nombre) => foto.src?.includes(nombre));
    assert.ok(origen, `la foto ${foto.src} no es una de las tres de ambiente publicadas`);
    assert.match(foto.atributos, /\bwidth="\d+"/, `la foto ${origen} no reserva el ancho`);
    assert.match(foto.atributos, /\bheight="\d+"/, `la foto ${origen} no reserva el alto`);
    assert.match(foto.atributos, /\bloading="lazy"/, `la foto ${origen} no está diferida`);
  }
});

test('E2 · la foto del salón con cava no se publica, aunque acredite la descripción', () => {
  const html = pagina();
  assert.equal(html.includes(FOTO_DEL_SALON), false, 'la página publica la foto del salón, que lleva logo');
  assert.equal(
    [FOTO_DEL_SALON, 'salon'].some((nombre) => fotos(html).some((foto) => foto.src?.includes(nombre))),
    false,
    'alguna foto publicada sale del archivo del salón con cava',
  );
});

test('E3 · el CTA es un único enlace de WhatsApp con el mensaje de eventos y el teléfono', () => {
  const negocioLeido = negocio();
  const html = pagina();

  // N1: la cabecera ofrece la reserva en todas las páginas. El CTA de eventos es
  // el del contenido, y es distinto a propósito.
  const whatsapp = anclas(html).filter(
    (ancla) => ancla.href !== null && ancla.href.startsWith('https://wa.me/') && ancla.texto !== 'Reservar',
  );
  assert.equal(whatsapp.length, 1, `la página publica ${whatsapp.length} CTAs de WhatsApp de contenido, se espera uno solo`);

  const url = new URL(whatsapp[0].href);
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, `/${negocioLeido.whatsapp.numero}`, 'el enlace no usa el número de restaurante.json');
  assert.deepEqual([...url.searchParams.keys()], ['text'], 'el enlace de eventos lleva parámetros de más');
  assert.equal(
    url.searchParams.get('text'),
    `Hola, quiero consultar por un evento en ${negocioLeido.nombre}.`,
    'el mensaje de eventos no es el texto exacto de la regla',
  );
  assert.notEqual(
    url.searchParams.get('text'),
    negocioLeido.whatsapp.mensaje,
    'el mensaje de eventos es el de reservas: la persona cae en el trámite equivocado',
  );
  assert.notEqual(whatsapp[0].texto, '', 'el CTA de eventos no tiene nombre accesible');

  const telefonos = anclas(html).filter((ancla) => ancla.href === `tel:${negocioLeido.telefono}`);
  assert.equal(telefonos.length >= 1, true, 'la página no publica el teléfono del restaurante');

  // Sin formulario: el evento se cierra conversando (E3).
  assert.doesNotMatch(html, /<form\b/i, 'la página monta un formulario');
  assert.doesNotMatch(html, /<(?:input|textarea|select)\b/i, 'la página publica campos de formulario');
  assert.doesNotMatch(html, /\saction=|\smethod="(?:post|get)"/i, 'el build declara un destino de envío');
  assert.doesNotMatch(whatsapp[0].atributos, /\son[a-z]+=/i, 'el CTA depende de un manejador inline');
});

test('E3 · el nombre del negocio y el mensaje salen de los datos, no del código', () => {
  const negocioLeido = negocio();
  const fuente = leer('src/pages/eventos.astro')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

  assert.equal(
    fuente.includes(negocioLeido.nombre),
    false,
    'la página escribe el nombre del negocio en el código en vez de leerlo de restaurante.json',
  );
  assert.equal(
    fuente.includes(MENSAJE_EVENTO),
    false,
    'la página escribe el mensaje de eventos entero; tiene que armarlo con el nombre canónico',
  );
  assert.match(fuente, /\$\{restaurante\.nombre\}/, 'el mensaje de eventos no se arma con el nombre canónico');
});

test('E4 · el JSON-LD es un WebPage con el Restaurant enlazado, sin Event ni capacidad', () => {
  const negocioLeido = negocio();
  const html = pagina();
  const bloques = jsonLd(html);
  assert.equal(bloques.length, 1, `la página publica ${bloques.length} bloques JSON-LD, se espera uno`);

  const [datos] = bloques;
  assert.equal(datos['@context'], 'https://schema.org');
  assert.equal(datos['@type'], 'WebPage');
  assert.equal(datos.inLanguage, 'es');
  assert.ok(datos.url.startsWith('https://branguscampestre.test/eventos'), `el WebPage no declara su URL: ${datos.url}`);

  assert.equal(datos.about?.['@type'], 'Restaurant', 'el WebPage no enlaza el Restaurant');
  assert.equal(datos.about.name, negocioLeido.nombre, 'el Restaurant enlazado no es el del sitio');

  const serializado = JSON.stringify(datos);
  for (const prohibido of ['capacity', 'offers', 'priceRange', 'additionalType']) {
    assert.equal(serializado.includes(prohibido), false, `el JSON-LD publica «${prohibido}», que no tiene fuente`);
  }
  // Ningún `@type` puede declarar un evento: no hay dato que lo respalde.
  assert.doesNotMatch(serializado, /"@type"\s*:\s*"(?:[A-Za-z]*Event[A-Za-z]*)"/, 'el JSON-LD declara un tipo de evento');
});
