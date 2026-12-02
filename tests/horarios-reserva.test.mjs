import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

import {
  fechaEnBogota,
  horasDelDia,
  esFechaDeServicio,
  esHoraDeServicio,
  servicioElegido,
} from '../src/lib/horarios.ts';

/**
 * Reservas: R3 (sin JavaScript sigue sirviendo) y R4 (fechas y horas
 * coherentes con el horario real).
 *
 * Las funciones puras de `src/lib/horarios.ts` se prueban con instantes UTC
 * fijos: el piso de fecha es el día de hoy en America/Bogota —no el de UTC ni
 * el del proceso— y las horas salen de los bloques validados de
 * `restaurante.json`, con la apertura incluida y el cierre excluido. El build
 * se mira para lo que no se ve en una función: el enlace directo, el teléfono,
 * el `<noscript>`, los campos ocultos hasta que el script corre y el peso del
 * JavaScript.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

const negocio = () => JSON.parse(leer('src/data/restaurante.json'));

/** Los bloques validados del origen central, no una copia escrita en el test. */
const bloques = () => negocio().horarios;

function pagina() {
  const archivo = 'dist/reservas/index.html';
  assert.ok(existsSync(ruta(archivo)), `falta ${archivo}: corré \`npm run build\``);
  return leer(archivo);
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null
    ? null
    : encontrado[1]
        .replace(/&quot;|&#34;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
}

function anclas(html) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    atributos,
    href: atributo(atributos, 'href'),
    texto: visible(interior),
  }));
}

/** Texto visible: sin etiquetas, sin <script> y sin <style>. */
function visible(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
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

test('R4 · el piso de fecha es hoy en America/Bogota, no en UTC ni en el proceso', () => {
  assert.equal(fechaEnBogota(new Date('2026-03-15T04:59:59.999Z')), '2026-03-14');
  assert.equal(fechaEnBogota(new Date('2026-03-15T05:00:00.000Z')), '2026-03-15');
  assert.equal(fechaEnBogota(new Date('2027-01-01T04:30:00.000Z')), '2026-12-31');
});

test('R4 · las horas de un día fijo salen del bloque validado, con apertura y sin cierre', () => {
  const sabado = horasDelDia(bloques(), '2026-03-14');
  assert.equal(sabado[0], '11:30', 'la apertura es seleccionable');
  assert.equal(sabado.at(-1), '22:30');
  assert.equal(sabado.length, 23);
  assert.ok(sabado.includes('19:30'), 'la hora fija pedida no se ofrece');
  assert.equal(sabado.includes('23:00'), false, 'el cierre no es una hora de servicio');
  assert.equal(sabado.includes('11:00'), false, 'antes de la apertura no hay servicio');
  for (const hora of sabado) assert.match(hora, /^\d{2}:(?:00|30)$/, `hora fuera de la rejilla: ${hora}`);

  const domingo = horasDelDia(bloques(), '2026-03-15');
  assert.equal(domingo.length, 17);
  assert.equal(domingo.at(-1), '19:30');
  assert.equal(domingo.includes('20:00'), false);

  const lunes = horasDelDia(bloques(), '2026-03-16');
  assert.equal(lunes.length, 21);
  assert.equal(lunes.at(-1), '21:30');
  assert.equal(lunes.includes('22:00'), false);
});

test('R4 · un día sin bloque no ofrece ninguna hora', () => {
  const sinDomingo = bloques().filter((bloque) => bloque.id !== 'domingo');
  assert.deepEqual(horasDelDia(sinDomingo, '2026-03-15'), []);
  assert.equal(esFechaDeServicio(sinDomingo, '2026-03-15', '2026-03-01'), false);
  assert.equal(esFechaDeServicio(sinDomingo, '2026-03-16', '2026-03-01'), true);
});

test('R4 · una fecha forjada, pasada o inexistente no es fecha de servicio', () => {
  const hoy = '2026-03-14';
  assert.equal(esFechaDeServicio(bloques(), '2026-03-14', hoy), true, 'hoy es el piso, incluido');
  assert.equal(esFechaDeServicio(bloques(), '2026-03-13', hoy), false, 'ayer no se ofrece');
  for (const forjada of ['2026-02-30', '2026-02-29', '2026-3-14', ' 2026-03-14', '2026-03-14 ', '2026-03-14T00:00', '', 'hoy']) {
    assert.equal(esFechaDeServicio(bloques(), forjada, hoy), false, `«${forjada}» pasó como fecha de servicio`);
    assert.deepEqual(horasDelDia(bloques(), forjada), [], `«${forjada}» produjo horas`);
  }
});

test('R4 · una hora fuera del bloque o fuera de la rejilla no es seleccionable', () => {
  assert.equal(esHoraDeServicio(bloques(), '2026-03-14', '11:30'), true, 'la apertura entra');
  assert.equal(esHoraDeServicio(bloques(), '2026-03-14', '22:30'), true);
  assert.equal(esHoraDeServicio(bloques(), '2026-03-14', '23:00'), false, 'el cierre queda fuera');
  assert.equal(esHoraDeServicio(bloques(), '2026-03-14', '19:45'), false, 'la rejilla es de media hora');
  assert.equal(esHoraDeServicio(bloques(), '2026-03-14', '10:30'), false);
  assert.equal(esHoraDeServicio(bloques(), '2026-03-14', '7:30 p. m.'), false);
  assert.equal(esHoraDeServicio(bloques(), '2026-03-15', '19:30'), true);
  assert.equal(esHoraDeServicio(bloques(), '2026-03-15', '20:00'), false);
});

test('R4 · el mensaje sólo lleva una fecha y una hora de servicio', () => {
  const hoy = '2026-03-14';
  assert.deepEqual(servicioElegido(bloques(), '2026-03-14', '19:30', hoy), {
    fecha: '2026-03-14',
    hora: '19:30',
  });
  assert.deepEqual(servicioElegido(bloques(), '2026-03-13', '19:30', hoy), { fecha: '', hora: '' });
  assert.deepEqual(servicioElegido(bloques(), '2026-03-14', '23:00', hoy), {
    fecha: '2026-03-14',
    hora: '',
  });
  assert.deepEqual(servicioElegido(bloques(), '', '19:30', hoy), { fecha: '', hora: '' });
});

test('R4 · el cálculo no depende de la zona horaria del proceso', () => {
  const modulo = pathToFileURL(ruta('src/lib/horarios.ts')).href;
  const codigo = [
    `import { fechaEnBogota, horasDelDia } from ${JSON.stringify(modulo)};`,
    `const sabado = horasDelDia(${JSON.stringify(bloques())}, '2026-03-14');`,
    "console.log(JSON.stringify([fechaEnBogota(new Date('2026-03-15T04:59:59.999Z')), sabado.length, sabado.at(-1)]));",
  ].join('\n');
  const salida = execFileSync(process.execPath, ['--input-type=module', '--eval', codigo], {
    encoding: 'utf8',
    env: { ...process.env, TZ: 'Pacific/Kiritimati' },
  }).trim();
  assert.equal(salida, JSON.stringify(['2026-03-14', 23, '22:30']));
});

test('R3 · sin JavaScript el HTML ya trae el enlace de WhatsApp y el teléfono', () => {
  const html = pagina();
  const datos = negocio();
  const enlaces = anclas(html);

  const whatsapp = enlaces.find((ancla) => ancla.href !== null && ancla.href.startsWith('https://wa.me/'));
  assert.ok(whatsapp, 'el HTML entregado no trae un enlace directo de WhatsApp');
  const url = new URL(whatsapp.href);
  assert.equal(url.pathname, `/${datos.whatsapp.numero}`);
  assert.equal(url.searchParams.get('text'), datos.whatsapp.mensaje);
  assert.doesNotMatch(whatsapp.atributos, /\son[a-z]+=/i, 'el enlace directo depende de JavaScript');

  const telefono = enlaces.find((ancla) => ancla.href === `tel:${datos.telefono}`);
  assert.ok(telefono, `el HTML no publica el teléfono ${datos.telefono} como enlace`);
  assert.doesNotMatch(telefono.atributos, /\son[a-z]+=/i, 'el teléfono depende de JavaScript');
});

test('R3 · los campos llegan ocultos y un <noscript> explica cómo reservar sin JavaScript', () => {
  const html = pagina();
  const grupo = /<fieldset\b[^>]*data-reserva-campos[^>]*>/i.exec(html);
  assert.ok(grupo, 'el build no publica el grupo de campos');
  assert.match(grupo[0], /\shidden(?=[\s>=])/, 'el grupo de campos no llega oculto: sin JavaScript no debe mostrarse');

  const noscript = /<noscript\b[^>]*>([\s\S]*?)<\/noscript>/i.exec(html);
  assert.ok(noscript, 'el build no publica <noscript>');
  const nota = visible(noscript[1]);
  assert.match(nota, /WhatsApp/i, 'el <noscript> no dice que se puede reservar por WhatsApp');
  assert.match(nota, /reserv/i);
  assert.match(nota, /tel[eé]fono|llama/i, 'el <noscript> no ofrece el teléfono');

  // `hidden` vale sólo si la hoja no lo pisa con su `display`.
  const css = leer('src/styles/reservas.css');
  assert.match(css, /\.reserva__campos\[hidden\]\s*\{[^}]*display:\s*none/, 'el CSS muestra los campos ocultos');
  assert.match(leer('src/scripts/reserva.ts'), /\.hidden\s*=\s*false/, 'el script no revela los campos cuando puede operar');
});

test('R4 · el campo de fecha publica el piso de hoy en Bogotá y los bloques validados', () => {
  const html = pagina();
  const campo = /<input\b[^>]*id="reserva-fecha"[^>]*>/i.exec(html);
  assert.ok(campo, 'el build no publica el campo de fecha');
  const min = atributo(campo[0], 'min');
  const antes = fechaEnBogota(new Date(Date.now() - 60_000));
  const despues = fechaEnBogota(new Date(Date.now() + 60_000));
  assert.ok([antes, despues].includes(min), `el piso de fecha es «${min}», se esperaba hoy en Bogotá (${antes})`);

  const grupo = /<fieldset\b[^>]*data-reserva-campos[^>]*>/i.exec(html);
  const horarios = atributo(grupo[0], 'data-reserva-horarios');
  assert.ok(horarios !== null, 'el script no recibe los bloques de horario');
  assert.deepEqual(JSON.parse(horarios), negocio().horarios, 'los bloques del script no son los validados de restaurante.json');
});

test('R4 · la página no promete disponibilidad ni cupo', () => {
  const texto = visible(pagina());
  assert.doesNotMatch(texto, /disponib|cupo|mesa libre|reserva confirmada/i);
});

test('R4 · el JavaScript de la página no pasa de 3 KB y no consulta ni guarda', () => {
  const html = pagina();
  let total = 0;
  let piezas = 0;
  for (const [, atributos, cuerpo] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/application\/ld\+json/i.test(atributos)) continue;
    const src = atributo(atributos, 'src');
    if (src === null) {
      total += Buffer.byteLength(cuerpo);
      piezas += 1;
      continue;
    }
    if (!src.startsWith('/')) continue;
    const archivo = ruta(path.join('dist', src.replace(/^\//, '')));
    assert.ok(existsSync(archivo), `el build referencia ${src}, que no existe`);
    total += readFileSync(archivo).length;
    piezas += 1;
  }
  assert.ok(piezas > 0, 'la página no entrega JavaScript');
  assert.ok(total <= 3 * 1024, `el JavaScript de /reservas pesa ${total} bytes; el límite es 3072`);
});
