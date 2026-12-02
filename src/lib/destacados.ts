/**
 * Datos y reglas de los platos destacados del home (S9, S20).
 *
 * `destacados.json` sólo guarda nombre y precio, tomados de
 * `docs/carta-brangus.md`. La elección de cuáles cuatro platos destacan es una
 * decisión del restaurante que todavía no está confirmada: el archivo la marca
 * como `preview-local` y la página no la presenta como publicada.
 *
 * `validarDestacados` corre en el build: si un plato no trae un precio
 * numérico mayor que cero, el build falla en vez de publicar un precio ausente
 * o inventado.
 */

export interface PlatoDestacado {
  nombre: string;
  precio: number;
}

export interface Destacados {
  /** Mes y año de la carta que fijó los precios, tal como lo confirmó el cliente. */
  cartaRecibida: string;
  /** `preview-local` hasta que el restaurante confirme la selección de destacados. */
  publicacion: string;
  platos: PlatoDestacado[];
}

const CAMPOS_RAIZ = ['cartaRecibida', 'publicacion', 'platos'] as const;
const CAMPOS_PLATO = ['nombre', 'precio'] as const;

function falla(motivo: string): never {
  throw new Error(`destacados.json: ${motivo}`);
}

function texto(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    falla(`«${campo}» debe ser texto no vacío`);
  }
  return valor.trim();
}

/** Objeto con lista blanca de campos: lo no autorizado se rechaza, no se ignora. */
function objeto(
  valor: unknown,
  campo: string,
  permitidos: readonly string[],
): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    falla(`«${campo}» debe ser un objeto`);
  }
  const registro = valor as Record<string, unknown>;
  for (const clave of Object.keys(registro)) {
    if (!permitidos.includes(clave)) falla(`campo no permitido «${campo}.${clave}»`);
  }
  return registro;
}

function raiz(valor: unknown): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    falla('la raíz debe ser un objeto');
  }
  const registro = valor as Record<string, unknown>;
  for (const clave of Object.keys(registro)) {
    if (!(CAMPOS_RAIZ as readonly string[]).includes(clave)) falla(`campo no permitido «${clave}»`);
  }
  for (const campo of CAMPOS_RAIZ) {
    if (!(campo in registro)) falla(`falta el campo «${campo}»`);
  }
  return registro;
}

/** Pesos sin centavos: el formato de miles de S9 no admite decimales sin perder dato. */
function precio(valor: unknown, campo: string): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor <= 0) {
    falla(`«${campo}» debe ser un número entero mayor que cero`);
  }
  return valor;
}

function plato(valor: unknown, indice: number): PlatoDestacado {
  const campo = `platos[${indice}]`;
  const crudo = objeto(valor, campo, CAMPOS_PLATO);
  return {
    nombre: texto(crudo.nombre, `${campo}.nombre`),
    precio: precio(crudo.precio, `${campo}.precio`),
  };
}

function platos(valor: unknown): PlatoDestacado[] {
  if (!Array.isArray(valor) || valor.length === 0) {
    falla('se espera al menos un plato destacado');
  }
  const lista = valor.map((entrada, indice) => plato(entrada, indice));
  const vistos = new Set<string>();
  for (const { nombre } of lista) {
    if (vistos.has(nombre)) falla(`el plato «${nombre}» aparece más de una vez`);
    vistos.add(nombre);
  }
  return lista;
}

/**
 * Valida en el build el contenido de `destacados.json` y devuelve los mismos
 * datos ya normalizados. Falla con un mensaje que nombra el plato exacto.
 */
export function validarDestacados(valor: unknown): Destacados {
  const datos = raiz(valor);
  return {
    cartaRecibida: texto(datos.cartaRecibida, 'cartaRecibida'),
    publicacion: texto(datos.publicacion, 'publicacion'),
    platos: platos(datos.platos),
  };
}

/** `155000` → `«$155.000»`: el formato de miles colombiano que exige S9. */
export function formatearPrecio(precioEnPesos: number): string {
  if (!Number.isInteger(precioEnPesos) || precioEnPesos <= 0) {
    throw new RangeError(
      `destacados.json: el precio debe ser un número entero mayor que cero: ${precioEnPesos}`,
    );
  }
  return `$${String(precioEnPesos).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** La línea de vigencia que se lee junto a los precios en el home. */
export function textoDeVigencia(destacados: Destacados): string {
  return `Precios de la carta recibida en ${destacados.cartaRecibida}.`;
}
