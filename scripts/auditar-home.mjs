/**
 * Auditoría del build local del home — T10 · S22 y S19.
 *
 * Mide el build que ya está en `dist/`, sin comprimir, y sin red: los bytes son
 * los del archivo en disco, así que el número no depende de un servidor ni de
 * una corrida de Lighthouse. Lo que necesita navegador —LCP, peticiones reales,
 * cookies en tiempo de ejecución— se mide aparte y queda anotado en
 * `docs/verificacion-home.md`.
 *
 * Uso: `npm run build && node scripts/auditar-home.mjs`
 * Sale con código 1 si un rubro de S22 se pasa o si S19/S21 encuentra algo.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Límites de S22 (y el de fuentes de S11), en bytes sin comprimir. */
export const LIMITES = {
  htmlCssFuentes: 200 * 1024,
  jsPropio: 3 * 1024,
  imagenesPrimerPantallazo: 150 * 1024,
  fuentes: 110 * 1024,
};

/** Rutas que S21 deja fuera de I1: no pueden existir como enlace interno. */
export const RUTAS_EXCLUIDAS = [
  '/carta',
  '/reservas',
  '/eventos',
  '/el-lugar',
  '/contacto',
  '/preguntas-frecuentes',
];

/** Texto de relleno que delataría un contenido sin dato real (S20). */
const MARCADORES_DE_RELLENO = /\b(?:lorem|ipsum|TODO|TBD|XXX|placeholder|pendiente|sin confirmar|por definir)\b/i;

/** Servicios que S19 prohíbe: analítica, píxeles, mapas incrustados por defecto. */
const TERCEROS_CONOCIDOS = [
  'googletagmanager.com',
  'google-analytics.com',
  'connect.facebook.net',
  'doubleclick.net',
  'hotjar',
  'clarity.ms',
  'plausible.io',
  'matomo',
  'mixpanel',
  'segment.com',
  'umami',
  'gtag(',
  'dataLayer',
  'fbq(',
  '_paq',
];

/** S19 y S10: el JavaScript propio no guarda ni manda datos del visitante. */
const DATOS_DEL_CLIENTE = [
  'document.cookie',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'sendBeacon',
  'XMLHttpRequest',
  'fetch(',
];

/**
 * Archivos de una carpeta del repo, recursivo y relativos a la raíz.
 * Devuelve [] si la carpeta no existe: así un build ausente se reporta como
 * rubro vacío en vez de romper la lectura.
 */
export function archivos(rel, raiz = RAIZ) {
  const carpeta = path.join(raiz, rel);
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta, { recursive: true })
    .map((entrada) => path.posix.join(rel, String(entrada).split(path.sep).join('/')))
    .filter((archivo) => statSync(path.join(raiz, archivo)).isFile());
}

const bytesDe = (rel, raiz = RAIZ) => statSync(path.join(raiz, rel)).size;

/** Texto del HTML sin `<script>` ni `<style>`: el contenido publicado (S7). */
function sinScripts(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
}

/** Texto visible: sin etiquetas y con las entidades más comunes resueltas. */
export function textoVisible(html) {
  return sinScripts(html)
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

/** Atributos de las etiquetas de un nombre dado, en orden de aparición. */
function etiquetas(html, nombre) {
  return [...html.matchAll(new RegExp(`<${nombre}\\b([^>]*)>`, 'gi'))].map(([, atributos]) => atributos);
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1];
}

/** Primer bloque del home (S5), marcado con `data-bloque-primario`. */
export function bloquePrimario(html) {
  const encontrado = /<section\b[^>]*\sdata-bloque-primario(?=[\s>=])[^>]*>[\s\S]*?<\/section>/i.exec(html);
  if (encontrado === null) {
    throw new Error('el build no marca el primer bloque con data-bloque-primario: revisá el HTML de dist/');
  }
  return encontrado[0];
}

/** Archivos candidatos de un `srcset` o de un `src`, relativos a `dist/`. */
function candidatos(atributos, raiz) {
  const srcset = atributo(atributos, 'srcset') ?? '';
  const src = atributo(atributos, 'src');
  const rutas = new Set(
    [...srcset.matchAll(/\/_astro\/[^\s,]+/g)].map(([ruta]) => ruta),
  );
  if (src !== null && src.startsWith('/')) rutas.add(src);
  return [...rutas]
    .filter((ruta) => existsSync(path.join(raiz, 'dist', ruta)))
    .map((ruta) => ({ ruta, bytes: bytesDe(path.join('dist', ruta.slice(1)), raiz) }));
}

/**
 * Clasifica las imágenes del build por rubro de S22:
 * primer pantallazo (dentro del bloque primario), ansiosas fuera del pliegue
 * (sin `loading="lazy"` y fuera del primer bloque) y diferidas.
 */
export function medirImagenes(html, raiz = RAIZ) {
  const primero = bloquePrimario(html);
  const fuera = html.replace(primero, ' ');

  const clasificar = (atributos, enPrimerBloque) => {
    const lista = candidatos(atributos, raiz);
    const diferida = atributo(atributos, 'loading') === 'lazy';
    return {
      alt: atributo(atributos, 'alt') ?? '',
      diferida,
      archivos: lista,
      bytes: lista.reduce((total, { bytes }) => total + bytes, 0),
      // El byte a byte que cuenta S22 es el del archivo que el navegador pide:
      // con `srcset` se informa el rango de candidatos, no una suma.
      rango: lista.length === 0 ? [0, 0] : [
        Math.min(...lista.map(({ bytes }) => bytes)),
        Math.max(...lista.map(({ bytes }) => bytes)),
      ],
      enPrimerBloque,
    };
  };

  const enPrimerBloque = etiquetas(primero, 'img').map((atributos) => clasificar(atributos, true));
  const fueraDelBloque = etiquetas(fuera, 'img').map((atributos) => clasificar(atributos, false));

  return {
    primerPantallazo: {
      cantidad: enPrimerBloque.length,
      bytes: enPrimerBloque.reduce((total, imagen) => total + imagen.bytes, 0),
      imagenes: enPrimerBloque,
    },
    ansiosasFueraDelPliegue: fueraDelBloque.filter((imagen) => !imagen.diferida),
    diferidas: fueraDelBloque.filter((imagen) => imagen.diferida),
  };
}

/** Lee el build y devuelve las piezas que miden S22 y S19. */
export function leerBuild(raiz = RAIZ) {
  const indice = path.join('dist', 'index.html');
  if (!existsSync(path.join(raiz, indice))) {
    throw new Error('falta dist/index.html: corré `npm run build` antes de auditar');
  }
  const html = readFileSync(path.join(raiz, indice), 'utf8');
  const emitidos = archivos('dist', raiz);

  const medir = (filtro) => emitidos
    .filter(filtro)
    .map((archivo) => ({ archivo, bytes: bytesDe(archivo, raiz) }));

  const scriptsInline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, atributos]) => !/application\/ld\+json/i.test(atributos))
    .map(([, , cuerpo], posicion) => ({
      posicion,
      bytes: Buffer.byteLength(cuerpo, 'utf8'),
      codigo: cuerpo,
    }));

  return {
    raiz,
    html,
    htmlBytes: Buffer.byteLength(html, 'utf8'),
    css: medir((archivo) => archivo.endsWith('.css')),
    fuentes: medir((archivo) => archivo.endsWith('.woff2')),
    scriptsExternos: medir((archivo) => archivo.endsWith('.js')),
    scriptsInline,
    imagenes: medirImagenes(html, raiz),
  };
}

const sumar = (piezas) => piezas.reduce((total, { bytes }) => total + bytes, 0);

/** Rubros de S22 con lo medido, el límite y el desglose. */
export function medirPresupuesto(build) {
  const htmlCssFuentes = build.htmlBytes + sumar(build.css) + sumar(build.fuentes);
  const jsPropio = build.scriptsInline.reduce((total, script) => total + script.bytes, 0)
    + sumar(build.scriptsExternos);

  return {
    rubros: [
      {
        id: 'html-css-fuentes',
        etiqueta: 'HTML + CSS + fuentes',
        bytes: htmlCssFuentes,
        limite: LIMITES.htmlCssFuentes,
        desglose: {
          html: build.htmlBytes,
          css: sumar(build.css),
          fuentes: sumar(build.fuentes),
        },
      },
      {
        id: 'js-propio',
        etiqueta: 'JavaScript propio (inline incluido)',
        bytes: jsPropio,
        limite: LIMITES.jsPropio,
        desglose: {
          inline: build.scriptsInline.reduce((total, script) => total + script.bytes, 0),
          externo: sumar(build.scriptsExternos),
        },
      },
      {
        id: 'imagenes-primer-pantallazo',
        etiqueta: 'Imágenes del primer pantallazo',
        bytes: build.imagenes.primerPantallazo.bytes,
        limite: LIMITES.imagenesPrimerPantallazo,
        desglose: {
          imagenes: build.imagenes.primerPantallazo.cantidad,
          diferidasFueraDelPliegue: build.imagenes.diferidas.length,
          ansiosasFueraDelPliegue: build.imagenes.ansiosasFueraDelPliegue.length,
        },
      },
    ],
  };
}

/** Veredicto por rubro: `ok` sólo si no supera su límite. */
export function evaluarPresupuesto(medido) {
  return medido.rubros.map((rubro) => ({ ...rubro, ok: rubro.bytes <= rubro.limite }));
}

const ajenas = (valores) => valores.filter((valor) => !valor.startsWith('/'));

/**
 * Hallazgos de S19 (terceros, iframes, datos del visitante), S21 (rutas fuera
 * de I1) y S20 (texto de relleno) sobre el build y su JavaScript propio.
 */
export function auditarBuild(build) {
  const codigo = [...build.scriptsInline.map((script) => script.codigo), build.html].join('\n');
  const fuentesHtml = etiquetas(build.html, 'script')
    .map((atributos) => atributo(atributos, 'src'))
    .filter((src) => src !== null);
  const imagenes = etiquetas(build.html, 'img')
    .map((atributos) => atributo(atributos, 'src'))
    .filter((src) => src !== null);
  const hojas = etiquetas(build.html, 'link')
    .filter((atributos) => /rel="stylesheet"/i.test(atributos))
    .map((atributos) => atributo(atributos, 'href'))
    .filter((href) => href !== null);
  const enlaces = etiquetas(build.html, 'a')
    .map((atributos) => atributo(atributos, 'href'))
    .filter((href) => href !== null);

  const terceros = [
    ...ajenas(fuentesHtml),
    ...ajenas(imagenes),
    ...ajenas(hojas),
    ...TERCEROS_CONOCIDOS.filter((patron) => codigo.toLowerCase().includes(patron.toLowerCase())),
  ];

  return {
    iframes: (build.html.match(/<iframe\b/gi) ?? []).length,
    terceros,
    datosDelCliente: DATOS_DEL_CLIENTE.filter((patron) => codigo.includes(patron)),
    rutasExcluidas: enlaces.filter((href) => RUTAS_EXCLUIDAS.some((ruta) => href === ruta || href.startsWith(`${ruta}/`))),
    marcadoresDeRelleno: [...new Set((textoVisible(build.html).match(MARCADORES_DE_RELLENO) ?? []).map((m) => m))],
    enlacesInternos: enlaces.filter((href) => href.startsWith('/')),
  };
}

const kilo = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const numero = (bytes) => `${bytes.toLocaleString('es-CO')} B`;

/** Reporte legible, con el veredicto de cada rubro. */
export function reporte(build, medido, auditado) {
  const rubros = evaluarPresupuesto(medido);
  const lineas = [
    'Auditoría del build local — T10 · S22 y S19',
    `dist/index.html · ${numero(build.htmlBytes)}`,
    '',
    'S22 · presupuesto de primera carga (bytes sin comprimir)',
    ...rubros.map((rubro) => {
      const estado = rubro.ok ? 'OK' : 'EXCEDIDO';
      return `  ${rubro.etiqueta.padEnd(34)} ${numero(rubro.bytes).padStart(12)} ≤ ${numero(rubro.limite).padStart(12)} (${kilo(rubro.limite).padStart(9)})  ${estado}`;
    }),
    `  desglose HTML ${numero(build.htmlBytes)} · CSS ${numero(sumar(build.css))} · WOFF2 ${numero(sumar(build.fuentes))}`,
    `  desglose JS inline ${numero(medido.rubros[1].desglose.inline)} · externo ${numero(medido.rubros[1].desglose.externo)}`,
    `  fotos fuera del pliegue: ${build.imagenes.diferidas.length} diferidas · ${build.imagenes.ansiosasFueraDelPliegue.length} ansiosas`,
    '',
    'S19 · terceros, iframes y datos del visitante',
    `  iframes ${auditado.iframes} · recursos de terceros ${auditado.terceros.length} · datos del cliente en JS ${auditado.datosDelCliente.length}`,
    '',
    'S21 · rutas fuera de I1 y S20 · relleno',
    `  rutas excluidas ${auditado.rutasExcluidas.length} · marcadores de relleno ${auditado.marcadoresDeRelleno.length}`,
    '',
  ];

  if (auditado.terceros.length > 0) lineas.push(`  terceros: ${auditado.terceros.join(', ')}`);
  if (auditado.datosDelCliente.length > 0) lineas.push(`  datos del cliente: ${auditado.datosDelCliente.join(', ')}`);
  if (auditado.rutasExcluidas.length > 0) lineas.push(`  rutas: ${auditado.rutasExcluidas.join(', ')}`);
  if (auditado.marcadoresDeRelleno.length > 0) lineas.push(`  relleno: ${auditado.marcadoresDeRelleno.join(', ')}`);

  const falla = rubros.some((rubro) => !rubro.ok)
    || auditado.iframes > 0
    || auditado.terceros.length > 0
    || auditado.datosDelCliente.length > 0
    || auditado.rutasExcluidas.length > 0
    || auditado.marcadoresDeRelleno.length > 0;

  return { lineas, falla, rubros };
}

function principal() {
  const build = leerBuild();
  const medido = medirPresupuesto(build);
  const auditado = auditarBuild(build);
  const { lineas, falla } = reporte(build, medido, auditado);
  console.log(lineas.join('\n'));
  if (falla) {
    console.error('Auditoría: hay rubros excedidos o hallazgos de S19/S21.');
    process.exitCode = 1;
    return;
  }
  console.log('Auditoría: dentro de presupuesto y sin terceros ni iframes.');
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal();
}
