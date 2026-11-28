/**
 * Auditoría del build local — T7/N2 · S22, S19 y S21 por página.
 *
 * Mide el build que ya está en `dist/`, sin comprimir y sin red: los bytes son
 * los del archivo en disco, así que el número no depende de un servidor ni de
 * una corrida de Lighthouse. Recorre **cada ruta generada** y suma sólo los
 * archivos que esa página referencia —sus hojas, las fuentes que esas hojas
 * declaran, su JavaScript y sus imágenes—. No mide el directorio `dist/`
 * entero: un archivo emitido que ninguna ruta enlaza no entra en ningún rubro,
 * y un archivo compartido se cuenta una sola vez por ruta (B6, N2).
 *
 * El HTML incluye su `<style>` y su `<script>` inline. El rubro de CSS suma
 * únicamente hojas enlazadas, porque sumar el `<style>` otra vez contaría dos
 * veces el mismo byte; el rubro de JavaScript sí cuenta el inline, porque S22
 * lo acota explícitamente. Lo que necesita navegador —LCP, CLS, el `currentSrc`
 * real y las peticiones de carga— se mide aparte y queda anotado en
 * `docs/verificacion-home.md`.
 *
 * El rubro de imágenes de S22 **no se certifica con el proxy estático** (T10):
 * sin evidencia de navegador no se sabe qué imagen cae dentro del primer
 * viewport ni cuál es el archivo elegido, así que cada ruta lo declara `fuera
 * de cobertura`. El inventario de candidatos se conserva aparte, como defensa
 * de S24: dice qué emitió cada imagen y cuáles están diferidas, pero nunca
 * produce un veredicto de 0 B, ni un pase por `loading="lazy"`, ni un techo
 * estático presentado como medición. Los otros dos rubros de S22 se miden igual
 * que antes.
 *
 * Uso: `npm run build && node scripts/auditar-home.mjs`
 * Sale con 0 sólo si todos los rubros están medidos y dentro de presupuesto;
 * con 1 si un rubro medido se pasa o si S19/S21 encuentra algo; con 2 si la
 * corrida es parcial porque el rubro de imágenes quedó fuera de cobertura y no
 * hubo fallas. Una falla que no es de imágenes siempre sale con 1.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PAGINAS, RUTAS_EXCLUIDAS, rutaNormalizada } from '../src/lib/rutas.ts';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Límites de S22 (y el de fuentes de S11), en bytes sin comprimir. */
export const LIMITES = {
  htmlCssFuentes: 200 * 1024,
  jsPropio: 3 * 1024,
  imagenesPrimerPantallazo: 150 * 1024,
  fuentes: 110 * 1024,
};

/**
 * Rutas que ningún enlace interno puede tocar (N3). La definición vive en
 * `src/lib/rutas.ts` —la única lista— y se reexporta acá para que los
 * consumidores del auditor sigan importándola del mismo lugar.
 */
export { RUTAS_EXCLUIDAS };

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

/**
 * Archivos del build que una ruta referencia, deducidos por URL y medidos en
 * disco. `desde` es el directorio de la página o de la hoja que contiene la
 * referencia, relativo a `dist/`; una URL root-relative (`/...`) no lo usa.
 *
 * Se deduplica por ruta normalizada y sólo entran archivos que existen: una
 * hoja enlazada dos veces, una fuente declarada en dos `@font-face` o el mismo
 * candidato repetido en un `srcset` cuentan una vez, no dos.
 */
function archivosReferenciados(referencias, raiz = RAIZ) {
  const vistos = new Set();
  const lista = [];
  for (const { url, desde = '' } of referencias) {
    const limpia = url.split(/[?#]/)[0];
    if (!limpia) continue;
    const rel = limpia.startsWith('/')
      ? limpia.replace(/^\/+/, '')
      : path.posix.normalize(path.posix.join(desde, limpia));
    if (rel === '.' || vistos.has(rel)) continue;
    const absoluto = path.join(raiz, 'dist', rel);
    if (!existsSync(absoluto) || !statSync(absoluto).isFile()) continue;
    vistos.add(rel);
    lista.push({ archivo: rel, bytes: statSync(absoluto).size });
  }
  return lista;
}

/** URLs de fuentes `.woff2` declaradas dentro de un texto CSS (enlace o inline). */
function urlsDeFuentes(css) {
  return [...css.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)/gi)]
    .map(([, doble, simple, suelto]) => doble ?? simple ?? suelto)
    .filter((url) => /\.woff2(?:[?#]|$)/i.test(url));
}

/** Hojas y scripts que el HTML de una ruta referencia por URL. */
function referenciasDeHtml(html) {
  const hojas = [];
  const scripts = [];
  for (const atributos of etiquetas(html, 'link')) {
    if (!/\brel="stylesheet"/i.test(atributos)) continue;
    const href = atributo(atributos, 'href');
    if (href !== null) hojas.push(href);
  }
  for (const [, atributos] of html.matchAll(/<script\b([^>]*)>/gi)) {
    const src = atributo(atributos, 'src');
    if (src !== null) scripts.push(src);
  }
  return { hojas, scripts };
}

/** `/carta` → `carta`; `/` → ``. Base de las URLs relativas del documento. */
const directorioDeRuta = (ruta) => (ruta === '/' ? '' : ruta.replace(/^\/+/, ''));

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

/**
 * Archivos candidatos de los `srcset`/`src` dados, relativos a `dist/`. Acepta
 * los atributos del `<img>` y los de sus `<source>`: en un `<picture>` los
 * candidatos emitidos son los del conjunto, no sólo los del respaldo.
 */
function candidatos(raiz, ...atributos) {
  const rutas = new Set();
  for (const conjunto of atributos) {
    for (const [ruta] of (atributo(conjunto, 'srcset') ?? '').matchAll(/\/_astro\/[^\s,]+/g)) rutas.add(ruta);
    const src = atributo(conjunto, 'src');
    if (src !== null && src.startsWith('/')) rutas.add(src);
  }
  return [...rutas]
    .filter((ruta) => existsSync(path.join(raiz, 'dist', ruta)))
    .map((ruta) => ({ ruta, bytes: bytesDe(path.join('dist', ruta.slice(1)), raiz) }));
}

/**
 * Imágenes de un fragmento de HTML como grupos: cada `<picture>` con sus
 * `<source>` y su `<img>`, y cada `<img>` suelto. Devuelve los atributos, no el
 * marcado: lo que se mide son los atributos de la etiqueta.
 */
function gruposDeImagen(html) {
  const grupos = [];
  const patron = /<picture\b[^>]*>([\s\S]*?)<\/picture>|<img\b([^>]*)>/gi;
  for (const encontrado of html.matchAll(patron)) {
    const interior = encontrado[1];
    if (interior === undefined) {
      grupos.push({ img: encontrado[2], fuentes: [] });
      continue;
    }
    const img = /<img\b([^>]*)>/i.exec(interior);
    if (img !== null) grupos.push({ img: img[1], fuentes: etiquetas(interior, 'source') });
  }
  return grupos;
}

/**
 * Clasifica las imágenes del build para el inventario de S24: primer pantallazo
 * (dentro del bloque primario), ansiosas fuera del pliegue (sin
 * `loading="lazy"` y fuera del primer bloque) y diferidas.
 *
 * Este inventario **no es el veredicto del rubro de S22** (T10): sin navegador
 * no se sabe qué imagen cae dentro del primer viewport. Cuando la ruta marca
 * `data-bloque-primario` el inventario usa ese bloque; cuando no lo marca usa
 * las imágenes sin `loading="lazy"` como proxy. El CLI declara el rubro fuera
 * de cobertura en ambos casos y conserva estos datos sólo como defensa de S24 y
 * como referencia para una medición con navegador.
 */
export function medirImagenes(html, raiz = RAIZ) {
  const bloque = /<section\b[^>]*\sdata-bloque-primario(?=[\s>=])[^>]*>[\s\S]*?<\/section>/i.exec(html);
  const metodo = bloque === null ? 'ansiosas' : 'bloque-primario';

  const clasificar = ({ img, fuentes }, enPrimerBloque) => {
    const lista = candidatos(raiz, img, ...fuentes);
    const diferida = atributo(img, 'loading') === 'lazy';
    return {
      alt: atributo(img, 'alt') ?? '',
      diferida,
      archivos: lista,
      // `bytes` es la suma de los archivos emitidos: sirve para saber cuántos
      // candidatos hay, nunca para el veredicto de S22.
      bytes: lista.reduce((total, { bytes }) => total + bytes, 0),
      // El byte a byte que cuenta S22 es el del archivo que el navegador pide:
      // con `srcset` se informa el rango de candidatos, no una suma.
      rango: lista.length === 0 ? [0, 0] : [
        Math.min(...lista.map(({ bytes }) => bytes)),
        Math.max(...lista.map(({ bytes }) => bytes)),
      ],
      // Techo estático conservador: el mayor archivo emitido para esta imagen.
      // El navegador pide uno solo, y nunca mayor que éste.
      mayor: lista.length === 0
        ? { ruta: null, bytes: 0 }
        : lista.reduce((maximo, candidato) => (candidato.bytes > maximo.bytes ? candidato : maximo)),
      enPrimerBloque,
    };
  };

  let enPrimerBloque;
  let fueraDelBloque;
  if (bloque !== null) {
    const resto = html.replace(bloque[0], ' ');
    enPrimerBloque = gruposDeImagen(bloque[0]).map((grupo) => clasificar(grupo, true));
    fueraDelBloque = gruposDeImagen(resto).map((grupo) => clasificar(grupo, false));
  } else {
    const todos = gruposDeImagen(html).map((grupo) => clasificar(grupo, false));
    enPrimerBloque = todos
      .filter((imagen) => !imagen.diferida)
      .map((imagen) => ({ ...imagen, enPrimerBloque: true }));
    fueraDelBloque = todos.filter((imagen) => imagen.diferida);
  }

  const mayor = enPrimerBloque.reduce(
    (maximo, imagen) => (imagen.mayor.bytes > maximo.bytes ? imagen.mayor : maximo),
    { ruta: null, bytes: 0 },
  );

  return {
    primerPantallazo: {
      metodo,
      // `true` cuando no hay bloque marcado y el rubro usa el proxy de ansiosas.
      proxy: metodo !== 'bloque-primario',
      cantidad: enPrimerBloque.length,
      bytes: enPrimerBloque.reduce((total, imagen) => total + imagen.bytes, 0),
      // S22 se cumple o se rompe con el mayor candidato emitido, no con la suma.
      mayor,
      // Techo estático que informa el CLI; el archivo elegido depende del viewport.
      techoCandidato: mayor.bytes,
      candidatos: enPrimerBloque.reduce((total, imagen) => total + imagen.archivos.length, 0),
      imagenes: enPrimerBloque,
    },
    ansiosasFueraDelPliegue: fueraDelBloque.filter((imagen) => !imagen.diferida),
    diferidas: fueraDelBloque.filter((imagen) => imagen.diferida),
  };
}

/**
 * Rutas generadas por el build, en el orden de la navegación (N1) y luego las
 * que no están en la lista central. Se descubren leyendo `dist/`, así que una
 * página nueva entra sola y una que no se generó no existe para el auditor.
 */
export function rutasDelBuild(raiz = RAIZ) {
  const carpeta = path.join(raiz, 'dist');
  if (!existsSync(carpeta)) return [];

  const orden = new Map(PAGINAS.map((pagina, posicion) => [pagina.ruta, posicion]));
  const porRuta = new Map();
  for (const entrada of readdirSync(carpeta, { recursive: true })) {
    const rel = String(entrada).split(path.sep).join('/');
    if (!rel.endsWith('.html') || /(?:^|\/)(?:404|500)\.html$/.test(rel)) continue;
    const ruta = rel === 'index.html' ? '/' : rutaNormalizada(`/${rel.replace(/index\.html$/, '')}`);
    if (!porRuta.has(ruta)) porRuta.set(ruta, { ruta, archivo: `dist/${rel}` });
  }

  return [...porRuta.values()].sort((a, b) => {
    const posicionA = orden.get(a.ruta) ?? Number.MAX_SAFE_INTEGER;
    const posicionB = orden.get(b.ruta) ?? Number.MAX_SAFE_INTEGER;
    return posicionA - posicionB || a.ruta.localeCompare(b.ruta, 'es');
  });
}

/**
 * Lee una ruta y sus referencias reales: hojas enlazadas, fuentes que esas
 * hojas (o el `<style>` inline) declaran, scripts externos, scripts inline e
 * imágenes. Nada de `dist/` entra si la ruta no lo referencia.
 */
function leerRuta(ruta, archivo, raiz = RAIZ) {
  const html = readFileSync(path.join(raiz, archivo), 'utf8');
  const desde = directorioDeRuta(ruta);
  const { hojas, scripts } = referenciasDeHtml(html);

  const css = archivosReferenciados(hojas.map((url) => ({ url, desde })), raiz);
  const textosCss = css.map(({ archivo: hoja }) => readFileSync(path.join(raiz, 'dist', hoja), 'utf8'));
  const estilosInline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(([, cuerpo]) => cuerpo);

  const fuentesReferenciadas = textosCss.flatMap((texto, posicion) =>
    urlsDeFuentes(texto).map((url) => ({ url, desde: path.posix.dirname(css[posicion].archivo) })));
  for (const texto of estilosInline) {
    for (const url of urlsDeFuentes(texto)) fuentesReferenciadas.push({ url, desde });
  }

  const scriptsInline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, atributos]) => !/application\/ld\+json/i.test(atributos))
    .map(([, , cuerpo], posicion) => ({
      posicion,
      bytes: Buffer.byteLength(cuerpo, 'utf8'),
      codigo: cuerpo,
    }));

  return {
    ruta,
    archivo,
    raiz,
    html,
    htmlBytes: Buffer.byteLength(html, 'utf8'),
    css,
    fuentes: archivosReferenciados(fuentesReferenciadas, raiz),
    scriptsExternos: archivosReferenciados(scripts.map((url) => ({ url, desde })), raiz),
    scriptsInline,
    imagenes: medirImagenes(html, raiz),
  };
}

/** Todas las rutas del build, cada una con sus propias referencias. */
export function leerRutas(raiz = RAIZ) {
  return rutasDelBuild(raiz).map(({ ruta, archivo }) => leerRuta(ruta, archivo, raiz));
}

/**
 * Consumidor por defecto histórico del auditor: el home. Sigue devolviendo el
 * mismo objeto que antes, ahora con `ruta` y con las referencias de la ruta en
 * vez del agregado de `dist/` (hoy son las mismas piezas, pero la medición ya no
 * depende de que `dist/` no tenga archivos sueltos).
 */
export function leerBuild(raiz = RAIZ) {
  const home = leerRutas(raiz).find((build) => build.ruta === '/');
  if (home === undefined) {
    throw new Error('falta dist/index.html: corré `npm run build` antes de auditar');
  }
  return home;
}

const sumar = (piezas) => piezas.reduce((total, { bytes }) => total + bytes, 0);

/** Rubros de S22 con lo medido, el límite y el desglose. */
export function medirPresupuesto(build) {
  const htmlCssFuentes = build.htmlBytes + sumar(build.css) + sumar(build.fuentes);
  const jsPropio = build.scriptsInline.reduce((total, script) => total + script.bytes, 0)
    + sumar(build.scriptsExternos);

  return {
    ruta: build.ruta ?? '/',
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
        // T10: sin navegador no se sabe qué imagen cae dentro del primer
        // viewport ni cuál baja el navegador. El proxy estático no alcanza, así
        // que el rubro se declara fuera de cobertura y no publica bytes.
        cobertura: 'fuera-de-cobertura',
        bytes: null,
        limite: LIMITES.imagenesPrimerPantallazo,
        motivo: 'sin evidencia de navegador: el proxy estático no distingue lo que cae dentro del primer viewport',
        desglose: {
          imagenes: build.imagenes.primerPantallazo.cantidad,
          metodo: build.imagenes.primerPantallazo.metodo,
          proxy: build.imagenes.primerPantallazo.proxy,
          techoCandidato: build.imagenes.primerPantallazo.techoCandidato,
          candidatos: build.imagenes.primerPantallazo.candidatos,
          mayorCandidato: build.imagenes.primerPantallazo.mayor.ruta,
          archivosEmitidos: build.imagenes.primerPantallazo.bytes,
          diferidasFueraDelPliegue: build.imagenes.diferidas.length,
          ansiosasFueraDelPliegue: build.imagenes.ansiosasFueraDelPliegue.length,
        },
      },
    ],
  };
}

/**
 * Rubros que el CLI no puede certificar sin evidencia de navegador (T10). Se
 * reconoce por `id` aunque el objeto no declare la cobertura, para que ningún
 * consumidor pueda convertir el proxy estático en un pase. Una medición real
 * con navegador debe declarar `cobertura: 'medida'` junto con sus bytes.
 */
const SIN_EVIDENCIA_ESTATICA = new Set(['imagenes-primer-pantallazo']);

/** Estado de cada rubro en el veredicto. */
export const ESTADO_RUBRO = {
  dentro: 'dentro',
  excedido: 'excedido',
  fueraDeCobertura: 'fuera-de-cobertura',
};

/**
 * Veredicto por rubro. Un rubro medido queda `ok` sólo si no supera su límite.
 * Un rubro fuera de cobertura no tiene veredicto: `ok` es `null`, nunca `true`.
 */
export function evaluarPresupuesto(medido) {
  return medido.rubros.map((rubro) => {
    const fuera = rubro.cobertura === ESTADO_RUBRO.fueraDeCobertura
      || (rubro.cobertura === undefined && SIN_EVIDENCIA_ESTATICA.has(rubro.id));
    if (fuera) {
      return { ...rubro, cobertura: ESTADO_RUBRO.fueraDeCobertura, estado: ESTADO_RUBRO.fueraDeCobertura, ok: null };
    }
    const ok = rubro.bytes <= rubro.limite;
    return {
      ...rubro,
      cobertura: 'medida',
      estado: ok ? ESTADO_RUBRO.dentro : ESTADO_RUBRO.excedido,
      ok,
    };
  });
}

/**
 * Código de salida del CLI: 0 sólo con todos los rubros medidos y dentro de
 * presupuesto; 2 si la corrida es parcial por un rubro fuera de cobertura y no
 * hay fallas; 1 si hay una falla medida o un hallazgo de S19/S21.
 */
export function codigoDeSalida({ falla, parcial }) {
  if (falla) return 1;
  return parcial ? 2 : 0;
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
  const ruta = build.ruta ?? '/';
  const primer = build.imagenes.primerPantallazo;
  const lineas = [
    `${ruta} · ${build.archivo ?? 'dist/index.html'} · ${numero(build.htmlBytes)}`,
    '',
    'S22 · presupuesto de primera carga (bytes sin comprimir)',
    ...rubros.map((rubro) => {
      const limite = `≤ ${numero(rubro.limite).padStart(12)} (${kilo(rubro.limite).padStart(9)})`;
      if (rubro.estado === ESTADO_RUBRO.fueraDeCobertura) {
        return `  ${rubro.etiqueta.padEnd(34)} ${'sin medir'.padStart(12)} ${limite}  FUERA DE COBERTURA`;
      }
      const estado = rubro.ok ? 'OK' : 'EXCEDIDO';
      return `  ${rubro.etiqueta.padEnd(34)} ${numero(rubro.bytes).padStart(12)} ${limite}  ${estado}`;
    }),
    `  desglose HTML ${numero(build.htmlBytes)} · CSS ${numero(sumar(build.css))} · WOFF2 ${numero(sumar(build.fuentes))}`,
    `  desglose JS inline ${numero(medido.rubros[1].desglose.inline)} · externo ${numero(medido.rubros[1].desglose.externo)}`,
    `  referencias medidas: ${build.css.length} CSS · ${build.fuentes.length} WOFF2 · ${build.scriptsExternos.length} JS externo (sin duplicados)`,
    `  fotos fuera del pliegue: ${build.imagenes.diferidas.length} diferidas · ${build.imagenes.ansiosasFueraDelPliegue.length} ansiosas (inventario, no veredicto)`,
    `  cobertura del rubro de imágenes: FUERA DE COBERTURA en ${ruta} · sin navegador no se sabe qué cae dentro del primer viewport`,
    `  inventario de imágenes (S24, no es veredicto de S22): ${primer.cantidad} sin diferir · techo candidato ${numero(primer.techoCandidato)}`
      + ` (mayor de ${primer.candidatos} candidato(s); la suma ${numero(primer.bytes)} no se reporta como rubro)`,
    `  método del inventario: ${primer.proxy ? 'proxy estático, imágenes sin loading="lazy"' : 'bloque marcado con data-bloque-primario'} · la geometría y el archivo elegido requieren navegador`,
    `  evidencia de navegador: el CLI no abre navegador; las observaciones por ruta están en docs/verificacion-home.md y no convierten el proxy en veredicto`,
    '',
    'S19 · terceros, iframes y datos del visitante',
    `  iframes ${auditado.iframes} · recursos de terceros ${auditado.terceros.length} · datos del cliente en JS ${auditado.datosDelCliente.length}`,
    '',
    'S21/N3 · rutas excluidas y S20 · relleno',
    `  rutas excluidas ${auditado.rutasExcluidas.length} · marcadores de relleno ${auditado.marcadoresDeRelleno.length}`,
    '',
  ];

  if (auditado.terceros.length > 0) lineas.push(`  terceros: ${auditado.terceros.join(', ')}`);
  if (auditado.datosDelCliente.length > 0) lineas.push(`  datos del cliente: ${auditado.datosDelCliente.join(', ')}`);
  if (auditado.rutasExcluidas.length > 0) lineas.push(`  rutas: ${auditado.rutasExcluidas.join(', ')}`);
  if (auditado.marcadoresDeRelleno.length > 0) lineas.push(`  relleno: ${auditado.marcadoresDeRelleno.join(', ')}`);

  const falla = rubros.some((rubro) => rubro.estado === ESTADO_RUBRO.excedido)
    || auditado.iframes > 0
    || auditado.terceros.length > 0
    || auditado.datosDelCliente.length > 0
    || auditado.rutasExcluidas.length > 0
    || auditado.marcadoresDeRelleno.length > 0;
  const parcial = rubros.some((rubro) => rubro.estado === ESTADO_RUBRO.fueraDeCobertura);

  return { lineas, falla, parcial, rubros };
}

function principal() {
  const rutas = leerRutas();
  if (rutas.length === 0) {
    throw new Error('falta dist/index.html: corré `npm run build` antes de auditar');
  }

  let falla = false;
  let parcial = false;
  const bloques = [];
  for (const build of rutas) {
    const medido = medirPresupuesto(build);
    const auditado = auditarBuild(build);
    const resultado = reporte(build, medido, auditado);
    falla = falla || resultado.falla;
    parcial = parcial || resultado.parcial;
    bloques.push(resultado.lineas.join('\n'));
  }

  console.log([
    'Auditoría del build local — T7/N2 · S22, S19 y S21 por página',
    'Códigos de salida: 0 = todos los rubros medidos dentro de presupuesto · 1 = rubro excedido o hallazgo S19/S21 · 2 = medición parcial (imágenes del primer pantallazo fuera de cobertura)',
    `Rutas generadas: ${rutas.length} · ${rutas.map((build) => build.ruta).join(' · ')}`,
    '',
    ...bloques,
  ].join('\n'));

  if (falla) {
    console.error('Auditoría: hay rubros excedidos o hallazgos de S19/S21.');
  } else if (parcial) {
    console.log('Auditoría: rubros medidos dentro de presupuesto y sin terceros ni iframes; imágenes del primer pantallazo fuera de cobertura.');
    console.log('Código de salida 2 (medición parcial). 0 sólo cuando todos los rubros están medidos.');
  } else {
    console.log('Auditoría: todas las rutas dentro de presupuesto y sin terceros ni iframes.');
  }
  process.exitCode = codigoDeSalida({ falla, parcial });
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal();
}
