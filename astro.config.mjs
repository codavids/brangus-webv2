// @ts-check
import { defineConfig } from 'astro/config';

/**
 * Origen de las URLs absolutas (S17) y salida estática (S1).
 *
 * El origen es explícitamente de prueba hasta que exista dominio: lo usan el
 * `sitemap.xml` y el `Sitemap:` de `robots.txt`, y la validación con origen
 * público queda bloqueada y anotada. Cambiar este valor es el único cambio
 * necesario el día que el dominio exista.
 */
export default defineConfig({
  site: 'https://brangus-webv2.vercel.app',
  output: 'static',
  // CSS dentro del HTML: son ~12 kB comprimidos y evita dos peticiones que frenan el primer pintado.
  build: { inlineStylesheets: 'always' },
});
