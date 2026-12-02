/**
 * Rutas del sitio (N1, N3) — una sola lista ordenada y una sola lista de excluidas.
 *
 * `PAGINAS` es el orden en que la navegación primaria publica las seis rutas
 * del sitio. La cabecera no escribe enlaces: recibe los archivos de
 * `src/pages/` que Astro resuelve en el build y esta lista decide cuáles se
 * enlazan. Así una página que todavía no existe no se ofrece (B1) y una que se
 * agrega aparece sola, en su lugar (T2–T6).
 *
 * `RUTAS_EXCLUIDAS` guarda sólo las rutas que nunca se entregan: `/el-lugar`
 * quedó reemplazada por `/eventos`. No es la lista de «todavía no existe»: una
 * ruta pendiente se detecta contra el build, no se declara acá, y por eso la
 * lista no puede quedar desactualizada el día que la página se publica.
 *
 * Es el único lugar donde vive cada lista (N3): el auditor y los tests las
 * importan. El módulo es puro a propósito —sin `import.meta.glob`— para poder
 * probarlo con Node sin pasar por el build; el descubrimiento de archivos
 * ocurre en `Cabecera.astro`, que sí es código de Astro.
 */

export interface Pagina {
  /** Ruta pública tal como se enlaza: `/`, `/carta`, … */
  ruta: string;
  /** Texto visible del enlace en la navegación primaria. */
  etiqueta: string;
}

/** Las seis rutas del sitio, en el orden de N1. */
export const PAGINAS: readonly Pagina[] = [
  { ruta: '/', etiqueta: 'Inicio' },
  { ruta: '/carta', etiqueta: 'Carta' },
  { ruta: '/reservas', etiqueta: 'Reservas' },
  { ruta: '/eventos', etiqueta: 'Eventos' },
  { ruta: '/contacto', etiqueta: 'Contacto' },
  { ruta: '/preguntas-frecuentes', etiqueta: 'Preguntas' },
];

/**
 * Rutas que ningún enlace interno puede usar: no existen ni van a existir en
 * esta entrega. `/el-lugar` fue la página prevista antes de que `/eventos` la
 * reemplazara, y no debe reaparecer como enlace.
 */
export const RUTAS_EXCLUIDAS: readonly string[] = ['/el-lugar'];

/** `/carta/` → `/carta`, `/` → `/`, `/carta?x#y` → `/carta` (N1 compara rutas). */
export function rutaNormalizada(ruta: string): string {
  const sinConsulta = ruta.split(/[?#]/)[0] ?? '';
  return sinConsulta.replace(/\/+$/, '') || '/';
}

/**
 * Ruta pública de un archivo de `src/pages/`: `../pages/index.astro` → `/`,
 * `../pages/carta.astro` → `/carta`. Es el único mapeo archivo → ruta.
 */
export function rutaDeArchivo(archivo: string): string {
  const partes = archivo.split('/');
  const nombre = (partes[partes.length - 1] ?? '').replace(/\.(?:astro|md|mdx)$/, '');
  return nombre === 'index' ? '/' : `/${nombre}`;
}

/**
 * Páginas de la lista central que existen en el build, en el orden de N1. Las
 * rutas no canónicas (un 404) y las que todavía no se generaron quedan afuera.
 */
export function paginasDisponibles(archivos: readonly string[]): Pagina[] {
  const existentes = new Set(archivos.map(rutaDeArchivo));
  return PAGINAS.filter((pagina) => existentes.has(pagina.ruta));
}
