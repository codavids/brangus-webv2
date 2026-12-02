import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  formatearDireccion,
  formatearHora12,
  formatearRangoHorario,
  validarRestaurante,
} from '../src/lib/esquema.ts';
import { CAMPOS_RESERVA } from '../src/lib/reserva.ts';

/**
 * Preguntas frecuentes (F1–F4).
 *
 * Lo que se prueba es clase «caro» (B7): una respuesta que inventa horarios,
 * precios o capacidad es la frase que un asistente cita como si el restaurante
 * la hubiera confirmado; un FAQPage que no coincide con el HTML deja dos
 * versiones públicas de la misma respuesta; una acción que no lleva a la carta,
 * a reservas o al contacto pierde a la persona que ya decidió. El copy y la
 * composición no se testean: se miran.
 *
 * F1 nombra seis temas, pero la fuente sólo sostiene cinco. `restaurante.json`
 * y `carta.json` no traen parqueadero: se publica como dato no confirmado,
 * fuera del FAQPage, en vez de afirmar sí, no o un «consultar» de relleno (B5).
 * El test de F1 fija esa decisión para que el hueco no se tape con una
 * respuesta inventada.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const PAGINA = 'dist/preguntas-frecuentes/index.html';
const FUENTE = 'src/pages/preguntas-frecuentes.astro';

const restaurante = validarRestaurante(JSON.parse(leer('src/data/restaurante.json')));
const carta = JSON.parse(leer('src/data/carta.json'));
const infantil = carta.categorias.find((categoria) => categoria.id === 'menu-infantil');

/** Las cinco preguntas que la fuente sostiene, por identificador estable. */
const PREGUNTAS = ['horario', 'reservas', 'llegar', 'menu-infantil', 'grupos'];

/** F4: la acción que corresponde a cada respuesta. */
const ACCION_DE = {
  horario: '/contacto',
  reservas: '/reservas',
  llegar: '/contacto',
  'menu-infantil': '/carta',
  grupos: '/contacto',
};

/** F4: las únicas acciones permitidas, todas rutas del build. */
const ACCIONES = new Set(['/carta', '/reservas', '/contacto']);

function pagina() {
  assert.ok(existsSync(ruta(PAGINA)), `falta ${PAGINA}: corré \`npm run build\``);
  return leer(PAGINA);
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
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

/** Anclas del documento con su `href` y su texto visible. */
function anclas(fragmento) {
  return [...fragmento.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    atributos,
    href: atributo(atributos, 'href'),
    texto: textoVisible(interior),
  }));
}

/**
 * Los bloques de pregunta del HTML: encabezado, respuesta completa, la primera
 * frase marcada como respuesta directa y sus enlaces. El HTML y el FAQPage se
 * comparan sobre estas mismas piezas.
 */
function preguntasDelHtml(html) {
  return [...html.matchAll(/<article\b[^>]*\bdata-pregunta="([^"]+)"[^>]*>([\s\S]*?)<\/article>/gi)].map(
    ([, id, bloque]) => {
      const encabezado = /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(bloque);
      assert.ok(encabezado, `la pregunta «${id}» no es un encabezado`);
      const respuesta = /<p\b[^>]*class="pregunta__respuesta"[^>]*>([\s\S]*?)<\/p>/i.exec(bloque);
      assert.ok(respuesta, `la pregunta «${id}» no publica su respuesta`);
      const directa = /<span\b[^>]*data-respuesta-directa[^>]*>([\s\S]*?)<\/span>/i.exec(bloque);
      assert.ok(directa, `la pregunta «${id}» no marca su respuesta directa`);
      return {
        id,
        pregunta: textoVisible(encabezado[1]),
        respuesta: textoVisible(respuesta[1]),
        directa: textoVisible(directa[1]),
        anclas: anclas(respuesta[1]),
      };
    },
  );
}

/** Bloques JSON-LD del documento, ya parseados. */
function jsonLd(html) {
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(
    ([, contenido]) => JSON.parse(contenido),
  );
}

/** El único bloque del documento: B4 pide `FAQPage` para esta página. */
function faqPage(html) {
  const bloques = jsonLd(html);
  assert.equal(bloques.length, 1, `la página publica ${bloques.length} bloques JSON-LD, se espera uno`);
  const [datos] = bloques;
  assert.equal(datos['@context'], 'https://schema.org');
  assert.equal(datos['@type'], 'FAQPage', 'la página no publica un FAQPage');
  assert.ok(Array.isArray(datos.mainEntity), 'el FAQPage no declara preguntas');
  return datos;
}

test('F1 · el FAQ responde sólo las preguntas que la fuente sostiene', () => {
  const html = pagina();
  const articulos = preguntasDelHtml(html);

  assert.deepEqual(
    articulos.map((articulo) => articulo.id).sort(),
    [...PREGUNTAS].sort(),
    'la página responde un conjunto de preguntas distinto del que la fuente sostiene',
  );
  for (const articulo of articulos) {
    assert.match(articulo.pregunta, /^¿.+\?$/, `«${articulo.id}» no se publica como pregunta`);
    assert.notEqual(articulo.respuesta, '', `«${articulo.id}» no publica respuesta`);
    assert.ok(articulo.directa.length > 0, `«${articulo.id}» no publica respuesta directa`);
  }

  const faq = faqPage(html);
  assert.equal(faq.mainEntity.length, PREGUNTAS.length, 'el FAQPage declara un número distinto de preguntas');
});

test('F1 · el parqueadero se ve como dato no confirmado y no entra al FAQPage', () => {
  const html = pagina();
  const nota = /<aside\b[^>]*\bdata-sin-dato="parqueadero"[^>]*>([\s\S]*?)<\/aside>/i.exec(html);
  assert.ok(nota, 'la página no declara el parqueadero como dato no confirmado');

  const texto = textoVisible(nota[1]);
  assert.match(texto, /no está confirmado/i, 'la nota no dice que el dato no está confirmado');
  // B5: el hueco se ve como hueco, no se tapa con relleno.
  for (const relleno of [/\bconsultar\b/i, /\bpendiente\b/i, /\bsin confirmar\b/i, /\bpor definir\b/i, /\bpróximamente\b/i]) {
    assert.doesNotMatch(texto, relleno, `la nota usa relleno: «${relleno.exec(texto)?.[0]}»`);
  }

  // Sin fuente no hay respuesta válida: el FAQPage no puede declarar la pregunta.
  const faq = faqPage(html);
  assert.equal(
    JSON.stringify(faq).toLowerCase().includes('parqueadero'),
    false,
    'el FAQPage declara el parqueadero, que no tiene una respuesta confirmada',
  );
  assert.equal(
    preguntasDelHtml(html).some((articulo) => /parqueadero/i.test(articulo.pregunta)),
    false,
    'la página publica el parqueadero como pregunta del FAQ',
  );
});

test('F2 · cada pregunta es un encabezado y su respuesta empieza con la respuesta directa', () => {
  const articulos = preguntasDelHtml(pagina());
  const porId = Object.fromEntries(articulos.map((articulo) => [articulo.id, articulo]));

  for (const articulo of articulos) {
    assert.ok(
      articulo.respuesta.startsWith(articulo.directa),
      `«${articulo.id}» no empieza por su respuesta directa`,
    );
    assert.match(articulo.directa, /[.!?]$/, `«${articulo.id}» no cierra su primera frase`);
  }

  // Horario: los tres rangos salen de restaurante.json, no del texto de la página.
  for (const bloque of restaurante.horarios) {
    assert.ok(
      porId.horario.directa.includes(formatearRangoHorario(bloque)),
      `el horario no publica el rango de «${bloque.etiqueta}»`,
    );
  }

  // Cómo llegar: la dirección completa y la referencia salen de la ficha.
  assert.ok(
    porId.llegar.directa.includes(formatearDireccion(restaurante)),
    'la respuesta de llegada no publica la dirección de restaurante.json',
  );
  assert.ok(
    porId.llegar.respuesta.includes(`Referencia: ${restaurante.referencia}.`),
    'la respuesta de llegada no publica la referencia de restaurante.json',
  );

  // Menú infantil: los platos salen de la categoría de la carta.
  assert.ok(infantil, 'carta.json no tiene la categoría «menu-infantil»');
  for (const plato of infantil.items) {
    assert.ok(
      porId['menu-infantil'].directa.includes(plato.nombre),
      `el menú infantil no publica «${plato.nombre}»`,
    );
  }

  // Reservas: el canal y los cinco campos de R2, con sus etiquetas exactas.
  assert.match(porId.reservas.directa, /WhatsApp/i, 'la reserva no dice por qué canal se pide');
  for (const campo of CAMPOS_RESERVA) {
    assert.ok(
      porId.reservas.directa.includes(campo.etiqueta),
      `la reserva no publica el campo «${campo.etiqueta}»`,
    );
  }

  // Grupos: sólo el canal y la conversación, sin capacidad ni cifras de personas.
  assert.match(porId.grupos.directa, /WhatsApp/i, 'los grupos no dicen por qué canal se coordinan');
  for (const invento of [/\d+\s*(?:personas|pax|invitados|comensales)/i, /\b(?:capacidad|aforo)\b/i]) {
    assert.doesNotMatch(porId.grupos.respuesta, invento, 'la respuesta de grupos afirma un dato sin fuente');
  }
});

test('F2 · las respuestas no citan horarios ni precios fuera de la fuente', () => {
  const respuestas = preguntasDelHtml(pagina()).map((articulo) => articulo.respuesta).join(' ');

  const horasPermitidas = new Set(
    restaurante.horarios.flatMap((bloque) => [
      formatearHora12(bloque.apertura),
      formatearHora12(bloque.cierre),
    ]),
  );
  for (const hora of respuestas.match(/\d{1,2}:\d{2}\s*[ap]\.\s?m\./g) ?? []) {
    assert.ok(horasPermitidas.has(hora), `la página cita la hora ${hora}, que no está en restaurante.json`);
  }

  const formato = new Intl.NumberFormat('es-CO');
  const preciosPermitidos = new Set(
    carta.categorias
      .flatMap((categoria) => categoria.items)
      .filter((item) => item.precio !== undefined)
      .map((item) => `$${formato.format(item.precio)}`),
  );
  for (const precio of respuestas.match(/\$[\d.]+/g) ?? []) {
    assert.ok(preciosPermitidos.has(precio), `la página cita el precio ${precio}, que no está en carta.json`);
  }
});

test('F3 · el FAQPage tiene exactamente las preguntas y respuestas del HTML', () => {
  const html = pagina();
  const articulos = preguntasDelHtml(html);
  const faq = faqPage(html);

  assert.equal(faq.mainEntity.length, articulos.length, 'el FAQPage no declara las mismas preguntas que el HTML');
  for (const pregunta of faq.mainEntity) {
    assert.equal(pregunta['@type'], 'Question', 'el FAQPage no declara preguntas');
    assert.equal(pregunta.acceptedAnswer?.['@type'], 'Answer', `«${pregunta.name}» no declara respuesta`);
  }

  assert.deepEqual(
    faq.mainEntity.map((pregunta) => ({
      pregunta: pregunta.name,
      respuesta: pregunta.acceptedAnswer.text,
    })),
    articulos.map((articulo) => ({
      pregunta: articulo.pregunta,
      respuesta: articulo.respuesta,
    })),
    'el FAQPage y el HTML publican preguntas o respuestas distintas',
  );
});

test('F4 · cada respuesta termina en una sola acción permitida y la etiqueta coincide con el FAQPage', () => {
  const html = pagina();
  const articulos = preguntasDelHtml(html);
  const faq = faqPage(html);
  const respuestaEnFaq = new Map(
    faq.mainEntity.map((pregunta) => [pregunta.name, pregunta.acceptedAnswer.text]),
  );
  const etiquetaPorDestino = new Map();

  for (const articulo of articulos) {
    assert.equal(
      articulo.anclas.length,
      1,
      `«${articulo.id}» publica ${articulo.anclas.length} acciones; se espera exactamente una`,
    );
    const [accion] = articulo.anclas;

    assert.ok(ACCIONES.has(accion.href), `«${articulo.id}» lleva a ${accion.href}, que no es una acción permitida`);
    assert.equal(accion.href, ACCION_DE[articulo.id], `«${articulo.id}» no termina en la acción que le corresponde`);
    assert.ok(
      existsSync(ruta(`dist${accion.href}/index.html`)),
      `«${articulo.id}» enlaza ${accion.href}, que el build no generó`,
    );

    // La respuesta termina en la acción: después del enlace sólo queda el punto.
    assert.ok(
      articulo.respuesta.endsWith(`${accion.texto}.`),
      `«${articulo.id}» no termina en la acción «${accion.texto}»`,
    );

    // El texto del enlace es el mismo en el HTML y en el FAQPage.
    const enFaq = respuestaEnFaq.get(articulo.pregunta);
    assert.ok(enFaq, `«${articulo.pregunta}» no está en el FAQPage`);
    assert.ok(
      enFaq.endsWith(`${accion.texto}.`),
      `el FAQPage no cierra «${articulo.id}» con la acción «${accion.texto}»`,
    );

    // Dos acciones al mismo destino se nombran igual en toda la página.
    const anterior = etiquetaPorDestino.get(accion.href);
    if (anterior !== undefined) {
      assert.equal(accion.texto, anterior, `la acción ${accion.href} cambia de nombre entre respuestas`);
    }
    etiquetaPorDestino.set(accion.href, accion.texto);
  }
});

test('B3 · la página usa el shell compartido y se entrega como HTML estático', () => {
  const fuente = leer(FUENTE);
  assert.match(fuente, /<Base\b/, 'la página no monta el layout compartido');
  assert.match(fuente, /<Cabecera\b/, 'la página no monta la cabecera compartida');
  assert.match(fuente, /<Pie\b/, 'la página no monta el pie compartido');
  assert.doesNotMatch(fuente, /<header class="cabecera"/, 'la página rearma la cabecera');
  assert.doesNotMatch(fuente, /<footer class="pie"/, 'la página rearma el pie');
  assert.doesNotMatch(fuente, /client:/, 'la página se hidrata y deja de ser HTML estático');

  const html = pagina();
  assert.equal((html.match(/<main\b[^>]*\bid="contenido"/gi) ?? []).length, 1, 'la página no publica un solo main');
  assert.equal((html.match(/<h1\b/gi) ?? []).length, 1, 'la página no publica un solo h1');
  assert.doesNotMatch(html, /<(?:form|input|textarea|select)\b/i, 'la página pide datos con un formulario');

  for (const [, atributos] of html.matchAll(/<script\b([^>]*)>/gi)) {
    assert.match(
      atributos,
      /type="application\/ld\+json"/i,
      `la página entrega un script que no es JSON-LD: ${atributos}`,
    );
  }
});
