/**
 * Protocolo de medición móvil — T9/B6 · tres corridas frías por ruta.
 *
 * B6 pide **una sola medición por rubro por iteración**. Cuando el rubro es
 * LCP/CLS y lo mide Lighthouse, «una sola corrida» deja el número atado al
 * ruido: la corrida anterior de `/reservas` informó CLS 0,1435 y no se pudo
 * reproducir en cuatro corridas independientes (0,0, sin un solo
 * `layout-shift`). Este script reemplaza la corrida suelta por un protocolo
 * repetible y barato:
 *
 * - **3 corridas frías por ruta** (`CORRIDAS`), en procesos separados de
 *   Lighthouse, cada uno con su propio perfil de Chrome: sin caché compartida
 *   entre corridas y sin estado de una en la siguiente.
 * - **La primera se descarta**: es el calentamiento del arranque del servidor y
 *   del sistema de archivos, el momento en que más pesa el ruido de proceso.
 * - Se informa **la mediana y el peor** de las dos restantes, para LCP y para
 *   CLS. Con dos valores la mediana es el promedio de ambos; el peor es el
 *   máximo, porque en las dos métricas más alto es peor.
 * - **Las tres muestras se conservan**, incluida la descartada, en el `resumen.json`
 *   y en el reporte legible: el protocolo no esconde lo que midió.
 *
 * El script no agrega dependencias al repo: sirve `dist/` con el servidor HTTP
 * de Node y llama al CLI de Lighthouse que se le indica por ruta, que vive
 * fuera del repo (temporal del sistema). Los reportes JSON y el resumen se
 * escriben en un directorio temporal del sistema, nunca dentro del repo.
 *
 * Uso:
 *   npm run build
 *   node scripts/medir-rendimiento.mjs --lighthouse=<ruta-al-cli>/index.js
 *   node scripts/medir-rendimiento.mjs --ayuda
 *
 * Opciones (todas con `=`):
 *   --lighthouse=<archivo>  CLI de Lighthouse (`.../lighthouse/cli/index.js`). Obligatorio.
 *   --chrome=<archivo>      Chrome a usar. Por defecto el que Lighthouse encuentre.
 *   --puerto=<número>       Puerto del servidor propio en 127.0.0.1 (por defecto 4322).
 *   --salida=<carpeta>      Dónde dejar reportes y resumen (por defecto, temporal nuevo).
 *
 * Sale con código 1 si una corrida falla o si el protocolo no se completó.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PAGINAS } from '../src/lib/rutas.ts';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Corridas frías por ruta. La primera se descarta; las demás entran al informe. */
export const CORRIDAS = 3;

/** Los `id` de auditoría de Lighthouse de las dos métricas que informa el protocolo. */
export const AUDITORIAS = {
  lcpMs: 'largest-contentful-paint',
  cls: 'cumulative-layout-shift',
};

/** Las seis rutas del sitio, en el orden de N1 (una sola lista: `src/lib/rutas.ts`). */
export function rutasPorDefecto() {
  return PAGINAS.map((pagina) => pagina.ruta);
}

/** Mediana clásica: con una cantidad par de valores, el promedio de los dos del medio. */
export function mediana(valores) {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 0
    ? (ordenados[medio - 1] + ordenados[medio]) / 2
    : ordenados[medio];
}

/** Peor caso de una métrica: el máximo, porque en LCP y CLS más alto es peor. */
export function peor(valores) {
  return valores.length === 0 ? null : Math.max(...valores);
}

/**
 * Convierte un reporte JSON de Lighthouse en una muestra. Falla si el reporte no
 * declara móvil o si le falta la métrica numérica: una mediana calculada con un
 * valor ausente sería un número inventado, no una medición. El elemento LCP no
 * entra a la muestra: T9 informa LCP y CLS, y el elemento se lee del reporte
 * retenido cuando hace falta.
 */
export function muestraDeReporte(reporte, { ruta, corrida, archivo = '' }) {
  const origen = archivo || ruta;
  const forma = reporte?.configSettings?.formFactor;
  if (forma !== 'mobile') {
    throw new Error(`reporte no es móvil: ${origen} declara formFactor ${JSON.stringify(forma ?? null)}`);
  }

  const numero = (auditoria) => {
    const valor = reporte?.audits?.[auditoria]?.numericValue;
    if (typeof valor !== 'number' || !Number.isFinite(valor)) {
      throw new Error(`reporte sin métrica numérica: ${auditoria} (${origen}, corrida ${corrida})`);
    }
    return valor;
  };

  return {
    ruta,
    corrida,
    archivo,
    lcpMs: numero(AUDITORIAS.lcpMs),
    cls: numero(AUDITORIAS.cls),
  };
}

/**
 * Agrega las corridas de **una** ruta: ordena por número de corrida, descarta la
 * primera y resume las demás. Exige exactamente `CORRIDAS` muestras: si una
 * corrida se perdió, el protocolo no se completó y no se informa una mediana.
 */
export function resumirRuta(muestras) {
  if (muestras.length === 0) {
    throw new Error('protocolo inválido: sin corridas');
  }
  const ruta = muestras[0].ruta;
  if (muestras.length !== CORRIDAS) {
    throw new Error(`protocolo inválido: ${ruta} tiene ${muestras.length} corridas y el protocolo pide ${CORRIDAS}`);
  }

  const ordenadas = [...muestras].sort((a, b) => a.corrida - b.corrida);
  const corridas = ordenadas.map((muestra, indice) => ({ ...muestra, descartada: indice === 0 }));
  const retenidas = corridas.slice(1);
  const valores = (clave) => retenidas.map((muestra) => muestra[clave]);

  return {
    ruta,
    corridas: corridas.length,
    muestras: corridas,
    descartada: corridas[0],
    lcp: { mediana: mediana(valores('lcpMs')), peor: peor(valores('lcpMs')) },
    cls: { mediana: mediana(valores('cls')), peor: peor(valores('cls')) },
  };
}

/** Agrega todas las rutas, en el orden en que se midieron. */
export function resumir(muestrasPorRuta) {
  return muestrasPorRuta.map((muestras) => resumirRuta(muestras));
}

const milisegundos = (valor) => `${Math.round(valor).toLocaleString('es-CO')} ms`;
const centesimas = (valor) => valor.toFixed(4).replace('.', ',');

/** Reporte legible: una fila por ruta y, debajo, cada corrida con la descartada marcada. */
export function lineasDeReporte(resumen) {
  const lineas = [
    'Protocolo de rendimiento móvil — T9/B6',
    `Corridas: ${CORRIDAS} frías por ruta · la primera se descarta · mediana y peor de las ${CORRIDAS - 1} restantes`,
    '',
    'Ruta                            LCP mediana    LCP peor   CLS mediana   CLS peor',
  ];

  for (const ruta of resumen) {
    lineas.push(
      `${ruta.ruta.padEnd(30)} ${milisegundos(ruta.lcp.mediana).padStart(11)} ${milisegundos(ruta.lcp.peor).padStart(10)}`
        + ` ${centesimas(ruta.cls.mediana).padStart(13)} ${centesimas(ruta.cls.peor).padStart(10)}`,
    );
    for (const muestra of ruta.muestras) {
      lineas.push(
        `  corrida ${muestra.corrida}${muestra.descartada ? ' (descartada)' : ''}:`
          + ` LCP ${milisegundos(muestra.lcpMs)} · CLS ${centesimas(muestra.cls)}`,
      );
    }
  }

  return lineas;
}

/** Tipos de archivo que entrega el servidor propio; el build los usa todos. */
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

/**
 * Servidor estático mínimo sobre `127.0.0.1`, sin compresión: entrega los
 * archivos de `dist/` tal como están en disco, igual que la corrida anterior con
 * `http-server`, pero sin agregar un paquete al repo.
 */
function servidorEstatico({ raiz, puerto }) {
  const servidor = createServer((pedido, respuesta) => {
    const ruta = decodeURIComponent((pedido.url ?? '/').split(/[?#]/)[0]);
    const relativa = path.posix.normalize(ruta).replace(/^(\.\.\/?)+/, '').replace(/^\/+/, '');
    let archivo = path.join(raiz, relativa);
    if (!archivo.startsWith(raiz)) archivo = path.join(raiz, 'index.html');
    if (existsSync(archivo) && statSync(archivo).isDirectory()) archivo = path.join(archivo, 'index.html');

    if (!existsSync(archivo) || !statSync(archivo).isFile()) {
      respuesta.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      respuesta.end('no encontrado');
      return;
    }

    respuesta.writeHead(200, {
      'content-type': TIPOS[path.extname(archivo).toLowerCase()] ?? 'application/octet-stream',
      'content-length': statSync(archivo).size,
      'cache-control': 'no-store',
    });
    createReadStream(archivo).pipe(respuesta);
  });

  return new Promise((resolver, rechazar) => {
    servidor.once('error', (error) => {
      rechazar(new Error(
        `no se pudo escuchar en 127.0.0.1:${puerto}: ${error.code ?? error.message}`
          + ' (cerrá el proceso que lo ocupa o elegí otro --puerto=)',
      ));
    });
    servidor.listen(puerto, '127.0.0.1', () => resolver(servidor));
  });
}

/** URL de una ruta del sitio en el servidor propio. */
function urlDe(puerto, ruta) {
  return `http://127.0.0.1:${puerto}${ruta === '/' ? '' : ruta}/`;
}

/** Nombre de archivo estable por ruta, para los reportes del temporal. */
function nombreDe(ruta) {
  return ruta === '/' ? 'home' : ruta.replace(/^\/+/, '').replace(/\//g, '-');
}

/**
 * Una corrida fría: un proceso nuevo de Lighthouse, con su propio perfil de
 * Chrome (cada invocación del CLI usa uno temporal) y sin `--save-assets`.
 */
function correrLighthouse({ url, archivo, lighthouse, chrome }) {
  const argumentos = [
    lighthouse,
    url,
    '--form-factor=mobile',
    '--only-categories=performance',
    '--chrome-flags=--headless=new --no-first-run --no-default-browser-check',
    '--output=json',
    `--output-path=${archivo}`,
    '--quiet',
  ];
  if (chrome) argumentos.push(`--chrome-path=${chrome}`);

  return new Promise((resolver, rechazar) => {
    const proceso = spawn(process.execPath, argumentos, { stdio: ['ignore', 'pipe', 'pipe'] });
    let errorEstandar = '';
    proceso.stdout.resume();
    proceso.stderr.on('data', (trozo) => { errorEstandar += trozo.toString(); });
    proceso.once('error', rechazar);
    proceso.once('close', (codigo) => {
      if (codigo === 0) {
        resolver();
        return;
      }
      rechazar(new Error(`Lighthouse salió con código ${codigo} en ${url}\n${errorEstandar.trim().split('\n').slice(-8).join('\n')}`));
    });
  });
}

function leerOpciones(argumentos) {
  const opciones = {};
  for (const argumento of argumentos) {
    if (argumento === '--ayuda') {
      opciones.ayuda = true;
      continue;
    }
    const coincidencia = argumento.match(/^--([a-z-]+)=(.*)$/);
    if (coincidencia) {
      opciones[coincidencia[1]] = coincidencia[2];
      continue;
    }
    throw new Error(`argumento no reconocido: ${argumento} (usá --clave=valor; ver el encabezado del script)`);
  }
  return opciones;
}

async function principal() {
  const opciones = leerOpciones(process.argv.slice(2));
  if (opciones.ayuda === true) {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
    return;
  }

  const lighthouse = opciones.lighthouse
    ?? path.join(tmpdir(), 'node_modules', 'lighthouse', 'cli', 'index.js');
  if (!existsSync(lighthouse)) {
    throw new Error(
      `no encontré el CLI de Lighthouse en ${lighthouse}.`
        + ' Instalalo fuera del repo (por ejemplo `npm install --prefix <temporal> lighthouse@13.6.0`)'
        + ' y pasá la ruta con --lighthouse=<archivo>.',
    );
  }

  const puerto = Number(opciones.puerto ?? 4322);
  if (!Number.isInteger(puerto) || puerto <= 0 || puerto > 65535) {
    throw new Error(`--puerto= no es un puerto válido: ${opciones.puerto}`);
  }

  const indice = path.join(RAIZ, 'dist', 'index.html');
  if (!existsSync(indice)) {
    throw new Error('falta dist/index.html: corré `npm run build` antes de medir');
  }

  const salida = opciones.salida ?? mkdtempSync(path.join(tmpdir(), 'rendimiento-'));
  mkdirSync(salida, { recursive: true });

  const rutas = rutasPorDefecto();
  const servidor = await servidorEstatico({ raiz: path.join(RAIZ, 'dist'), puerto });
  const base = `http://127.0.0.1:${puerto}`;

  try {
    const entregado = await fetch(`${base}/`).then(async (respuesta) => ({
      estado: respuesta.status,
      bytes: (await respuesta.arrayBuffer()).byteLength,
    }));
    const esperado = statSync(indice).size;
    if (entregado.estado !== 200 || entregado.bytes !== esperado) {
      throw new Error(`el servidor no entrega el build actual: GET / dio ${entregado.estado} y ${entregado.bytes} B, se esperaba 200 y ${esperado} B`);
    }

    console.log('Medición de rendimiento — protocolo T9/B6');
    console.log(`Servidor: ${base} · raíz dist/ · ${entregado.bytes.toLocaleString('es-CO')} B en / (build actual)`);
    console.log(`Rutas: ${rutas.join(' · ')}`);
    console.log(`Corridas: ${CORRIDAS} por ruta, en procesos separados · la primera se descarta`);
    console.log(`Salida: ${salida}`);
    console.log('');

    const porRuta = [];
    for (const ruta of rutas) {
      const muestras = [];
      for (let corrida = 1; corrida <= CORRIDAS; corrida += 1) {
        const archivo = path.join(salida, `lh-${nombreDe(ruta)}-${corrida}.json`);
        console.log(`· ${ruta} · corrida ${corrida}/${CORRIDAS}${corrida === 1 ? ' (descartada)' : ''} …`);
        await correrLighthouse({ url: urlDe(puerto, ruta), archivo, lighthouse, chrome: opciones.chrome });
        muestras.push(muestraDeReporte(JSON.parse(readFileSync(archivo, 'utf8')), {
          ruta,
          corrida,
          archivo: path.basename(archivo),
        }));
      }
      porRuta.push(muestras);
    }

    const resumen = resumir(porRuta);
    console.log('');
    console.log(lineasDeReporte(resumen).join('\n'));
    console.log('');

    const destino = path.join(salida, 'resumen.json');
    writeFileSync(destino, `${JSON.stringify({
      protocolo: { corridas: CORRIDAS, descartada: 1, metricas: ['lcpMs', 'cls'], resumen: 'mediana y peor' },
      servidor: base,
      fecha: new Date().toISOString(),
      rutas: resumen,
    }, null, 2)}\n`);
    console.log(`Reportes y resumen (con la corrida descartada): ${salida}`);
  } finally {
    await new Promise((resolver) => servidor.close(resolver));
  }
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((error) => {
    console.error(`Medición: ${error.message}`);
    process.exitCode = 1;
  });
}
