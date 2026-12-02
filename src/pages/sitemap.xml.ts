/**
 * `/sitemap.xml` generado en el build (S17).
 *
 * Primera parte (no `@astrojs/sitemap`): la integración oficial no está
 * instalada y no se puede fijar ni auditar una versión compatible con Astro
 * 7.4.13 sin tocar dependencias fuera de esta tarea; además emite
 * `sitemap-index.xml` + `sitemap-0.xml` por defecto y S17 pide exactamente
 * `/sitemap.xml`. Este endpoint de primera parte no agrega dependencias, emite
 * ese path exacto en `dist/sitemap.xml` y deja una sola fuente de rutas: los
 * archivos de `src/pages/`.
 *
 * El origen sale de `site` en `astro.config.mjs`. Las rutas se derivan de
 * `src/pages/` en el build, así que agregar o borrar una página mueve el
 * sitemap solo; los segmentos dinámicos (`[slug]`) y las páginas de error
 * quedan afuera hasta que exista una ruta pública que los resuelva.
 */
import type { APIRoute } from 'astro';

/** Rutas estáticas declaradas en `src/pages/`, resueltas en el build. */
const PAGINAS = import.meta.glob('/src/pages/**/*.{astro,md,mdx}');

/** Páginas de error y rutas dinámicas: no son destinos públicos. */
const NO_PUBLICAS = [/[^/]\[[^\]]+\]/, /\/(?:404|500)\.(?:astro|md|mdx)$/];

function rutasPublicas(): string[] {
  const rutas = new Set<string>();
  for (const archivo of Object.keys(PAGINAS)) {
    if (NO_PUBLICAS.some((patron) => patron.test(archivo))) continue;
    const relativa = archivo.replace(/^\/src\/pages/, '').replace(/\.(?:astro|md|mdx)$/, '');
    // `index` es la carpeta: `/` o `/seccion/`, la forma que emite el build.
    rutas.add(relativa.endsWith('/index') ? relativa.slice(0, -'index'.length) : `${relativa}/`);
  }
  return [...rutas].sort((a, b) => a.localeCompare(b, 'es'));
}

function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = ({ site }) => {
  if (site === undefined) {
    throw new Error('astro.config.mjs: falta «site», el origen que usa el sitemap (S17)');
  }
  const origen = site.href.replace(/\/$/, '');
  const entradas = rutasPublicas()
    .map((ruta) => `  <url>\n    <loc>${escapar(`${origen}${ruta}`)}</loc>\n  </url>`)
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entradas}\n</urlset>\n`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
