import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  CORRIDAS,
  lineasDeReporte,
  mediana,
  muestraDeReporte,
  peor,
  resumir,
  resumirRuta,
  rutasPorDefecto,
} from '../scripts/medir-rendimiento.mjs';

/**
 * Protocolo de medición de rendimiento (T9/B6) — agregación sintética.
 *
 * La regla que se prueba es la del protocolo, no la de Lighthouse: por ruta se
 * corren `CORRIDAS` corridas frías, la primera se descarta y se informa la
 * mediana y el peor de las restantes, para LCP y para CLS. Ningún test de este
 * archivo abre un navegador: la agregación entra como datos sintéticos, así que
 * el resultado es determinista y se puede comprobar con igualdad exacta.
 *
 * También se prueba lo que el protocolo no puede dejar pasar en silencio: un
 * reporte que no declara móvil, uno sin la métrica numérica y una ruta con un
 * número de corridas distinto de `CORRIDAS`. En los tres casos el error nombra
 * la ruta y el motivo, en vez de reportar una mediana calculada con lo que
 * hubiera.
 */

const reporte = ({ lcp, cls, movil = true }) => ({
  configSettings: { formFactor: movil ? 'mobile' : 'desktop' },
  audits: {
    'largest-contentful-paint': { numericValue: lcp },
    'cumulative-layout-shift': { numericValue: cls },
  },
});

/** Tres corridas frías con valores distintos: la primera se reconoce por número. */
const muestrasDe = (ruta, [primera, segunda, tercera]) => [primera, segunda, tercera].map(
  ([lcp, cls], indice) => muestraDeReporte(reporte({ lcp, cls }), {
    ruta,
    corrida: indice + 1,
    archivo: `lh-${ruta}-${indice + 1}.json`,
  }),
);

test('mediana y peor: con las dos corridas retenidas la mediana es el promedio', () => {
  assert.equal(mediana([1_400, 1_600]), 1_500);
  assert.equal(mediana([1_600, 1_400]), 1_500);
  assert.equal(mediana([5]), 5);
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
  assert.equal(mediana([]), null);
  assert.equal(peor([1_400, 1_600]), 1_600);
  assert.equal(peor([]), null);
});

test('el protocolo son tres corridas por ruta y la primera se descarta', () => {
  assert.equal(CORRIDAS, 3);

  const resumen = resumirRuta(muestrasDe('/reservas', [
    [900, 0.1435],
    [1_400, 0.02],
    [1_600, 0.03],
  ]));

  assert.equal(resumen.ruta, '/reservas');
  assert.equal(resumen.corridas, 3);
  assert.deepEqual(resumen.muestras.map((muestra) => muestra.descartada), [true, false, false]);

  // La corrida 1 no entra en el cálculo pero se conserva tal cual se observó.
  assert.equal(resumen.descartada.corrida, 1);
  assert.equal(resumen.descartada.lcpMs, 900);
  assert.equal(resumen.descartada.cls, 0.1435);
  assert.deepEqual(resumen.lcp, { mediana: 1_500, peor: 1_600 });
  assert.deepEqual(resumen.cls, { mediana: 0.025, peor: 0.03 });
});

test('la mediana y el peor se informan para LCP y para CLS', () => {
  const resumen = resumirRuta(muestrasDe('/eventos', [
    [3_000, 0.5],
    [2_000, 0.2],
    [2_500, 0.1],
  ]));

  assert.deepEqual(resumen.lcp, { mediana: 2_250, peor: 2_500 });
  assert.deepEqual(resumen.cls, { mediana: 0.15000000000000002, peor: 0.2 });
});

test('las dos métricas salen del reporte de Lighthouse', () => {
  assert.deepEqual(
    muestraDeReporte(reporte({ lcp: 1_806.42, cls: 0.0119 }), {
      ruta: '/',
      corrida: 2,
      archivo: 'lh-home-2.json',
    }),
    {
      ruta: '/',
      corrida: 2,
      archivo: 'lh-home-2.json',
      lcpMs: 1_806.42,
      cls: 0.0119,
    },
  );

  // CLS 0 es una medición válida: no se confunde con «falta la métrica».
  assert.equal(
    muestraDeReporte(reporte({ lcp: 755, cls: 0 }), { ruta: '/reservas', corrida: 3 }).cls,
    0,
  );
});

test('un reporte que no declara móvil no se agrega', () => {
  assert.throws(
    () => muestraDeReporte(reporte({ lcp: 900, cls: 0, movil: false }), {
      ruta: '/carta',
      corrida: 1,
      archivo: 'lh-carta-1.json',
    }),
    /reporte no es móvil: lh-carta-1\.json declara formFactor "desktop"/,
  );
});

test('un reporte sin métrica numérica no se agrega', () => {
  const truncado = reporte({ lcp: 900, cls: 0 });
  delete truncado.audits['cumulative-layout-shift'];

  assert.throws(
    () => muestraDeReporte(truncado, { ruta: '/contacto', corrida: 2, archivo: 'lh-contacto-2.json' }),
    /reporte sin métrica numérica: cumulative-layout-shift \(lh-contacto-2\.json, corrida 2\)/,
  );
});

test('una ruta con corridas de más o de menos es un protocolo inválido', () => {
  const dos = muestrasDe('/preguntas-frecuentes', [[700, 0], [700, 0], [700, 0]]).slice(0, 2);
  assert.throws(
    () => resumirRuta(dos),
    /protocolo inválido: \/preguntas-frecuentes tiene 2 corridas y el protocolo pide 3/,
  );

  const cuatro = muestrasDe('/carta', [[900, 0], [900, 0], [900, 0]]).concat(
    muestraDeReporte(reporte({ lcp: 900, cls: 0 }), { ruta: '/carta', corrida: 4, archivo: 'lh-carta-4.json' }),
  );
  assert.throws(
    () => resumirRuta(cuatro),
    /protocolo inválido: \/carta tiene 4 corridas y el protocolo pide 3/,
  );

  assert.throws(() => resumirRuta([]), /protocolo inválido: sin corridas/);
});

test('el resumen conserva las tres muestras de cada ruta y las ordena por corrida', () => {
  const desordenadas = [
    ...muestrasDe('/reservas', [[900, 0.1435], [1_400, 0.02], [1_600, 0.03]]),
  ].reverse();

  const resumen = resumir([
    desordenadas,
    muestrasDe('/eventos', [[1, 0], [2, 0], [3, 0]]),
  ]);

  assert.equal(resumen.length, 2);
  assert.deepEqual(resumen[0].muestras.map((muestra) => muestra.corrida), [1, 2, 3]);
  assert.equal(resumen[0].muestras.length, 3);
  assert.deepEqual(resumen[0].lcp, { mediana: 1_500, peor: 1_600 });
});

test('el reporte legible marca la corrida descartada y no la esconde', () => {
  const resumen = resumirRuta(muestrasDe('/reservas', [
    [900, 0.1435],
    [1_400, 0.02],
    [1_600, 0.03],
  ]));

  const texto = lineasDeReporte([resumen]).join('\n');

  assert.match(texto, /Corridas: 3 frías por ruta · la primera se descarta/);
  assert.match(texto, /LCP mediana/);
  assert.match(texto, /LCP peor/);
  assert.match(texto, /CLS mediana/);
  assert.match(texto, /CLS peor/);
  assert.match(texto, /\/reservas\s+1\.500 ms\s+1\.600 ms\s+0,0250\s+0,0300/);
  assert.match(texto, /corrida 1 \(descartada\): LCP 900 ms · CLS 0,1435/);
  assert.match(texto, /corrida 2: LCP 1\.400 ms · CLS 0,0200/);
  assert.match(texto, /corrida 3: LCP 1\.600 ms · CLS 0,0300/);
});

test('las rutas medidas por defecto son las seis del sitio, en orden', () => {
  assert.deepEqual(rutasPorDefecto(), [
    '/',
    '/carta',
    '/reservas',
    '/eventos',
    '/contacto',
    '/preguntas-frecuentes',
  ]);
});
