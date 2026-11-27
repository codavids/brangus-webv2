/**
 * Esquema del único origen de datos de negocio (S3) y lectores compartidos.
 *
 * `restaurante.json` es la única fuente de nombre, dirección, teléfono,
 * WhatsApp, Instagram, coordenadas, ciudad y horarios. Nada de eso se escribe
 * en plantillas ni en componentes.
 *
 * `validarRestaurante` corre en el build: si el archivo no cumple el esquema,
 * el build falla en vez de completar el dato que falta (S20).
 */

export interface Ciudad {
  nombre: string;
  departamento: string;
  pais: string;
}

export interface Direccion {
  calle: string;
}

export interface Whatsapp {
  numero: string;
  mensaje: string;
}

export interface Coordenadas {
  latitud: number;
  longitud: number;
}

export interface Mapa {
  url: string;
}

export interface BloqueHorario {
  id: string;
  etiqueta: string;
  /** Días ISO 8601: 1 = lunes … 7 = domingo. */
  dias: number[];
  /** Hora local de Bogotá en formato HH:MM de 24 horas. */
  apertura: string;
  /** Hora local de Bogotá en formato HH:MM de 24 horas. */
  cierre: string;
}

export interface Restaurante {
  nombre: string;
  ciudad: Ciudad;
  direccion: Direccion;
  referencia: string;
  telefono: string;
  whatsapp: Whatsapp;
  instagram: string;
  coordenadas: Coordenadas;
  mapa: Mapa;
  horarios: BloqueHorario[];
}

const CAMPOS_RAIZ = [
  'nombre',
  'ciudad',
  'direccion',
  'referencia',
  'telefono',
  'whatsapp',
  'instagram',
  'coordenadas',
  'mapa',
  'horarios',
] as const;

const FORMATO_E164 = /^\+[1-9]\d{7,14}$/;
const FORMATO_WHATSAPP = /^[1-9]\d{7,14}$/;
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function falla(motivo: string): never {
  throw new Error(`restaurante.json: ${motivo}`);
}

function texto(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    falla(`«${campo}» debe ser texto no vacío`);
  }
  return valor.trim();
}

function numeroEntre(valor: unknown, campo: string, minimo: number, maximo: number): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < minimo || valor > maximo) {
    falla(`«${campo}» debe ser un número entre ${minimo} y ${maximo}`);
  }
  return valor;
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

function urlHttps(valor: unknown, campo: string): string {
  const enlace = texto(valor, campo);
  let url: URL | null = null;
  try {
    url = new URL(enlace);
  } catch {
    url = null;
  }
  if (url === null || url.protocol !== 'https:') {
    falla(`«${campo}» debe ser una URL https absoluta`);
  }
  return enlace;
}

function hora(valor: unknown, campo: string): string {
  const horario = texto(valor, campo);
  if (!FORMATO_HORA.test(horario)) falla(`«${campo}» debe tener formato HH:MM de 24 horas`);
  return horario;
}

function minutosDeHora(horario: string): number {
  const [horas, minutos] = horario.split(':').map(Number);
  return horas * 60 + minutos;
}

function dias(valor: unknown, campo: string): number[] {
  if (!Array.isArray(valor) || valor.length === 0) {
    falla(`«${campo}» debe ser una lista de días ISO 1–7 sin repetir`);
  }
  const lista: number[] = valor;
  const validos = lista.every((dia) => Number.isInteger(dia) && dia >= 1 && dia <= 7);
  if (!validos || new Set(lista).size !== lista.length) {
    falla(`«${campo}» debe ser una lista de días ISO 1–7 sin repetir`);
  }
  return [...lista];
}

function bloqueHorario(valor: unknown, indice: number): BloqueHorario {
  const campo = `horarios[${indice}]`;
  const bloque = objeto(valor, campo, ['id', 'etiqueta', 'dias', 'apertura', 'cierre']);
  const apertura = hora(bloque.apertura, `${campo}.apertura`);
  const cierre = hora(bloque.cierre, `${campo}.cierre`);
  if (minutosDeHora(cierre) <= minutosDeHora(apertura)) {
    falla(`«${campo}.cierre» debe ser posterior a la apertura`);
  }
  return {
    id: texto(bloque.id, `${campo}.id`),
    etiqueta: texto(bloque.etiqueta, `${campo}.etiqueta`),
    dias: dias(bloque.dias, `${campo}.dias`),
    apertura,
    cierre,
  };
}

function horarios(valor: unknown): BloqueHorario[] {
  if (!Array.isArray(valor) || valor.length !== 3) {
    falla('se esperan exactamente tres bloques de horario');
  }
  const bloques = valor.map((bloque, indice) => bloqueHorario(bloque, indice));
  const vistos = new Map<number, string>();
  for (const bloque of bloques) {
    for (const dia of bloque.dias) {
      if (vistos.has(dia)) falla(`el día ${dia} aparece en más de un bloque de horario`);
      vistos.set(dia, bloque.id);
    }
  }
  return bloques;
}

/**
 * Valida en el build el contenido de `restaurante.json` y devuelve los mismos
 * datos ya normalizados. Falla con un mensaje que nombra el campo exacto.
 */
export function validarRestaurante(valor: unknown): Restaurante {
  const datos = raiz(valor);

  const ciudadCruda = objeto(datos.ciudad, 'ciudad', ['nombre', 'departamento', 'pais']);
  const direccionCruda = objeto(datos.direccion, 'direccion', ['calle']);
  const whatsappCrudo = objeto(datos.whatsapp, 'whatsapp', ['numero', 'mensaje']);
  const coordenadasCrudas = objeto(datos.coordenadas, 'coordenadas', ['latitud', 'longitud']);
  const mapaCrudo = objeto(datos.mapa, 'mapa', ['url']);

  const nombre = texto(datos.nombre, 'nombre');
  const ciudad: Ciudad = {
    nombre: texto(ciudadCruda.nombre, 'ciudad.nombre'),
    departamento: texto(ciudadCruda.departamento, 'ciudad.departamento'),
    pais: texto(ciudadCruda.pais, 'ciudad.pais'),
  };
  const direccion: Direccion = { calle: texto(direccionCruda.calle, 'direccion.calle') };
  const referencia = texto(datos.referencia, 'referencia');

  for (const [campo, valorCiudad] of [
    ['direccion.calle', direccion.calle],
    ['ciudad.nombre', ciudad.nombre],
    ['ciudad.departamento', ciudad.departamento],
    ['ciudad.pais', ciudad.pais],
  ] as const) {
    if (valorCiudad.toLowerCase().includes(referencia.toLowerCase())) {
      falla(`la referencia no puede entrar en «${campo}»`);
    }
  }

  const telefono = texto(datos.telefono, 'telefono');
  if (!FORMATO_E164.test(telefono)) {
    falla('«telefono» debe estar en formato E.164, por ejemplo «+573114951089»');
  }
  const numeroWhatsapp = texto(whatsappCrudo.numero, 'whatsapp.numero');
  if (!FORMATO_WHATSAPP.test(numeroWhatsapp)) {
    falla('«whatsapp.numero» debe ser el número internacional sin «+»');
  }
  if (telefono !== `+${numeroWhatsapp}`) falla('el WhatsApp debe coincidir con «telefono»');

  return {
    nombre,
    ciudad,
    direccion,
    referencia,
    telefono,
    whatsapp: {
      numero: numeroWhatsapp,
      mensaje: texto(whatsappCrudo.mensaje, 'whatsapp.mensaje'),
    },
    instagram: urlHttps(datos.instagram, 'instagram'),
    coordenadas: {
      latitud: numeroEntre(coordenadasCrudas.latitud, 'coordenadas.latitud', -90, 90),
      longitud: numeroEntre(coordenadasCrudas.longitud, 'coordenadas.longitud', -180, 180),
    },
    mapa: { url: urlHttps(mapaCrudo.url, 'mapa.url') },
    horarios: horarios(datos.horarios),
  };
}

/** «Calle 1, Anillo Vial, Villavicencio, Meta, Colombia»; la referencia no entra. */
export function formatearDireccion(restaurante: Restaurante): string {
  return [
    restaurante.direccion.calle,
    restaurante.ciudad.nombre,
    restaurante.ciudad.departamento,
    restaurante.ciudad.pais,
  ].join(', ');
}

/** Dirección para JSON-LD: sin la referencia de orientación. */
export function direccionEstructurada(restaurante: Restaurante): {
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  addressCountry: string;
} {
  return {
    streetAddress: restaurante.direccion.calle,
    addressLocality: restaurante.ciudad.nombre,
    addressRegion: restaurante.ciudad.departamento,
    addressCountry: restaurante.ciudad.pais,
  };
}

/** «22:00» → «10:00 p. m.»; el texto que publica S8. */
export function formatearHora12(horario: string): string {
  const [horasTexto, minutos] = horario.split(':');
  const horas = Number(horasTexto);
  const sufijo = horas < 12 ? 'a. m.' : 'p. m.';
  const hora12 = horas % 12 === 0 ? 12 : horas % 12;
  return `${hora12}:${minutos} ${sufijo}`;
}

/** «11:30 a. m. – 10:00 p. m.» a partir de un bloque de horario. */
export function formatearRangoHorario(bloque: BloqueHorario): string {
  return `${formatearHora12(bloque.apertura)} – ${formatearHora12(bloque.cierre)}`;
}

/**
 * Bloque que corresponde a un día ISO (1 = lunes … 7 = domingo), o `null` si
 * ese día no tiene horario configurado. S6 no debe inventar estado sin dato.
 */
export function horarioDelDia(
  bloques: readonly BloqueHorario[],
  dia: number,
): BloqueHorario | null {
  if (!Number.isInteger(dia) || dia < 1 || dia > 7) {
    throw new RangeError(`restaurante.json: el día ISO debe ser un entero entre 1 y 7: ${dia}`);
  }
  return bloques.find((bloque) => bloque.dias.includes(dia)) ?? null;
}
