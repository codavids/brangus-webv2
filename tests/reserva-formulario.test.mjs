import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { CAMPOS_RESERVA, componerMensaje, enlaceReserva } from '../src/lib/reserva.ts';

/**
 * Reservas: R1 (no envía ni guarda nada) y R2 (el mensaje lleva los cinco
 * campos con los valores escritos).
 *
 * El mensaje es lo único que sale de la página y sale por un enlace de
 * WhatsApp que inicia la persona: acá se comprueba el texto exacto para un
 * juego de valores dado, que el campo vacío se omita en vez de rellenarse, y
 * que el build de `/reservas` no tenga forma de mandar ni guardar nada —sin
 * `<form>`, sin `fetch`, sin `XMLHttpRequest` y sin almacenamiento del
 * navegador—. Lo que necesita navegador para probarse (abrir WhatsApp de
 * verdad) no se mide acá.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

/** Saludo autorizado de S4, transcrito de `restaurante.json`. */
const SALUDO = 'Hola, quiero reservar una mesa en Brangus Campestre.';
const NUMERO = '573114951089';

const negocio = () => JSON.parse(leer('src/data/restaurante.json'));

/** Un juego de valores como los escribiría una persona. */
const VALORES = {
  nombre: 'Ana María Rojas',
  telefono: '300 123 4567',
  fecha: '2026-03-14',
  hora: '19:30',
  personas: '4',
};

/** R2: el texto exacto que se espera para `VALORES`, saludo autorizado incluido. */
const TEXTO = [
  SALUDO,
  '',
  'Nombre: Ana María Rojas',
  'Teléfono: 300 123 4567',
  'Fecha: 2026-03-14',
  'Hora: 19:30',
  'Personas: 4',
].join('\n');

function pagina() {
  const archivo = 'dist/reservas/index.html';
  assert.ok(existsSync(ruta(archivo)), `falta ${archivo}: corré \`npm run build\``);
  return leer(archivo);
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

/** Anclas de un fragmento con sus atributos crudos y su texto visible. */
function anclas(fragmento) {
  return [...fragmento.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    atributos,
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

/** Texto de una etiqueta del documento, sin etiquetas y sin entidades. */
function textoDeEtiqueta(html, nombre) {
  const encontrado = new RegExp(`<${nombre}\\b[^>]*>([\\s\\S]*?)<\\/${nombre}>`, 'i').exec(html);
  assert.ok(encontrado, `el documento no publica <${nombre}>`);
  return encontrado[1]
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * JavaScript que la página entrega: los `<script>` inline propios (sin el
 * JSON-LD, que es un literal de datos) y los archivos propios que enlaza.
 * Un recurso externo no entra: R1 habla de lo que la página hace.
 */
function scriptsDeLaPagina(html) {
  const piezas = [];
  for (const [, atributos, cuerpo] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/application\/ld\+json/i.test(atributos)) continue;
    const src = atributo(atributos, 'src');
    if (src === null) {
      piezas.push({ origen: 'inline', codigo: cuerpo });
      continue;
    }
    if (!src.startsWith('/')) continue;
    const archivo = path.join('dist', src.replace(/^\//, ''));
    assert.ok(existsSync(ruta(archivo)), `el build referencia ${src}, que no existe en dist/`);
    piezas.push({ origen: src, codigo: leer(archivo) });
  }
  return piezas;
}

test('R2 · los cinco campos se publican en el orden de la regla con sus etiquetas exactas', () => {
  assert.deepEqual(
    CAMPOS_RESERVA.map((campo) => campo.etiqueta),
    ['Nombre', 'Teléfono', 'Fecha', 'Hora', 'Personas'],
  );
  assert.deepEqual(
    CAMPOS_RESERVA.map((campo) => campo.id),
    ['nombre', 'telefono', 'fecha', 'hora', 'personas'],
  );
});

test('R2 · el mensaje para un juego de valores dado es el texto exacto', () => {
  assert.equal(componerMensaje(VALORES, SALUDO), TEXTO);
});

test('R2 · sin valores el mensaje es el saludo autorizado, sin campos inventados', () => {
  assert.equal(componerMensaje({}, SALUDO), SALUDO);
  assert.equal(
    componerMensaje({ nombre: '   ', telefono: '', fecha: '', hora: '', personas: '' }, SALUDO),
    SALUDO,
    'un campo con espacios no es un valor: se omite igual que el vacío',
  );
});

test('R2 · el campo vacío se omite del mensaje y no se rellena con texto sustituto', () => {
  const texto = componerMensaje({ nombre: 'Ana María Rojas', personas: '4' }, SALUDO);
  assert.equal(texto, [SALUDO, '', 'Nombre: Ana María Rojas', 'Personas: 4'].join('\n'));
  for (const etiqueta of ['Teléfono', 'Fecha', 'Hora']) {
    assert.equal(texto.includes(etiqueta), false, `el mensaje rellenó «${etiqueta}», que no se escribió`);
  }
});

test('R2 · los valores se copian tal como se escribieron, sin reformatear', () => {
  const texto = componerMensaje(
    {
      nombre: '  Ana  ',
      telefono: '3 0 0 - 123',
      fecha: 'sábado 14 de marzo',
      hora: '7:30 p. m.',
      personas: 'cuatro',
    },
    SALUDO,
  );
  assert.equal(
    texto,
    [
      SALUDO,
      '',
      'Nombre:   Ana  ',
      'Teléfono: 3 0 0 - 123',
      'Fecha: sábado 14 de marzo',
      'Hora: 7:30 p. m.',
      'Personas: cuatro',
    ].join('\n'),
    'los espacios sólo sirven para distinguir el campo vacío: el valor escrito viaja tal cual, sin convertir ni recortar',
  );
});

test('R1 · el enlace de reserva es wa.me con el mensaje y sólo el parámetro text', () => {
  const href = enlaceReserva(negocio().whatsapp, VALORES);
  const url = new URL(href);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.host, 'wa.me');
  assert.equal(url.pathname, `/${NUMERO}`, 'el número va en la ruta, no en un parámetro');
  assert.deepEqual([...url.searchParams.keys()], ['text'], 'el enlace no puede llevar los campos por separado');
  assert.equal(url.searchParams.get('text'), TEXTO);
  assert.equal(url.origin, 'https://wa.me', 'el mensaje no pasa por ningún origen propio');
});

test('R1 · el mensaje y el número se leen de restaurante.json, no se escriben en el código', () => {
  const negocioLeido = negocio();
  assert.equal(componerMensaje({}, negocioLeido.whatsapp.mensaje), negocioLeido.whatsapp.mensaje);
  for (const archivo of ['src/lib/reserva.ts', 'src/scripts/reserva.ts']) {
    // Sin comentarios: el archivo puede explicar por qué no usa una API, y eso
    // es justamente lo que R1 quiere leer.
    const fuente = leer(archivo)
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
    assert.doesNotMatch(fuente, new RegExp(NUMERO), `${archivo} escribe el número literal`);
    assert.doesNotMatch(fuente, /quiero reservar una mesa/, `${archivo} escribe el saludo literal`);
    assert.doesNotMatch(fuente, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|document\.cookie/, `${archivo} manda o guarda datos`);
  }
});

test('R1 · el build de /reservas no tiene forma de enviar ni guardar datos', () => {
  const html = pagina();

  // Ni `<form>` ni `action=`: un formulario sin destino se envía igual, por GET,
  // al mismo origen, y ahí los datos personales quedan en la URL y en el log.
  assert.doesNotMatch(html, /<form\b/i, 'la página monta un <form>, que se envía al mismo origen por GET');
  assert.doesNotMatch(html, /\saction=/i, 'el build declara un destino de envío');
  assert.doesNotMatch(html, /\smethod="(?:post|get)"/i, 'el build declara un método de envío');

  const piezas = scriptsDeLaPagina(html);
  assert.ok(piezas.length > 0, 'la página no entrega el JavaScript que compone el mensaje');
  for (const pieza of piezas) {
    for (const prohibido of ['fetch(', 'XMLHttpRequest', 'localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'sendBeacon']) {
      assert.equal(
        pieza.codigo.includes(prohibido),
        false,
        `${pieza.origen} usa «${prohibido}»: R1 no envía ni guarda los datos de la reserva`,
      );
    }
  }
});

test('B4 · /reservas publica un WebPage enlazado al sitio y ningún campo sin fuente', () => {
  const html = pagina();
  const bloques = jsonLd(html);
  assert.equal(bloques.length, 1, `la página publica ${bloques.length} bloques JSON-LD, se espera uno`);

  const [datos] = bloques;
  const url = new URL(datos.url);
  assert.equal(datos['@context'], 'https://schema.org');
  assert.equal(datos['@type'], 'WebPage', 'B4 pide `WebPage` para la página de reservas');
  assert.equal(datos.inLanguage, 'es');

  // La URL declarada es esta ruta, y el sitio enlazado es el mismo origen.
  assert.equal(url.pathname.replace(/\/$/, '') || '/', '/reservas', `el WebPage declara la URL ${datos.url}`);
  assert.ok(existsSync(ruta('dist/reservas/index.html')), 'la ruta declarada no es la que emitió el build');
  assert.equal(datos.isPartOf?.['@type'], 'WebSite', 'el WebPage no enlaza el sitio');
  assert.equal(datos.isPartOf.url, `${url.origin}/`, 'el sitio enlazado no es el origen de la página');
  assert.equal(datos.isPartOf.name, negocio().nombre, 'el sitio enlazado no lleva el nombre de la fuente');

  // Nombre y descripción son los mismos que el documento publica para un asistente.
  assert.equal(datos.name, textoDeEtiqueta(html, 'title'), 'el nombre del WebPage no es el título del documento');
  const descripcion = /<meta\b[^>]*name="description"[^>]*content="([^"]*)"/i.exec(html);
  assert.ok(descripcion, 'el documento no publica su descripción');
  assert.equal(
    datos.description,
    descripcion[1]
      .replace(/&quot;|&#34;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&'),
    'la descripción del WebPage no es la del documento',
  );

  // B4/B5: el tipo de página es WebPage; sin Restaurant, evento, menú, oferta,
  // disponibilidad ni precio, que no tienen fuente para una reserva.
  const serializado = JSON.stringify(datos);
  for (const prohibido of ['Restaurant', 'offers', 'availability', 'priceRange', 'hasMenu', 'aggregateRating']) {
    assert.equal(serializado.includes(prohibido), false, `el JSON-LD publica «${prohibido}», que no tiene fuente`);
  }
  assert.doesNotMatch(serializado, /"@type"\s*:\s*"(?:[A-Za-z]*Event[A-Za-z]*)"/, 'el JSON-LD declara un tipo de evento');
});

test('R2 · el build publica las cinco etiquetas en orden y un enlace de WhatsApp sin datos', () => {
  const html = pagina();
  const posiciones = CAMPOS_RESERVA.map((campo) => {
    const etiqueta = new RegExp(`<label\\b[^>]*for="reserva-${campo.id}"[^>]*>\\s*${campo.etiqueta}`, 'i').exec(html);
    assert.ok(etiqueta, `el build no publica el campo «${campo.etiqueta}» con su etiqueta asociada`);
    assert.match(html, new RegExp(`\\bid="reserva-${campo.id}"`), `el campo «${campo.etiqueta}» no tiene id`);
    return etiqueta.index;
  });
  assert.deepEqual([...posiciones].sort((a, b) => a - b), posiciones, 'los campos no están en el orden Nombre · Teléfono · Fecha · Hora · Personas');

  const reserva = anclas(html).find((ancla) => /\sdata-reserva-enlace(?=[\s>=])/.test(ancla.atributos));
  assert.ok(reserva, 'el build no publica el enlace de reserva que el JavaScript actualiza');
  assert.notEqual(reserva.texto, '', 'el enlace de reserva no tiene nombre accesible');
  assert.doesNotMatch(reserva.atributos, /\son[a-z]+=/i, 'el enlace de reserva depende de un manejador inline');

  const url = new URL(reserva.href);
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, `/${NUMERO}`);
  assert.deepEqual([...url.searchParams.keys()], ['text']);
  assert.equal(
    url.searchParams.get('text'),
    SALUDO,
    'el HTML entregado no puede llevar datos personales: sin escribir nada, el enlace es el saludo autorizado',
  );
});
