/**
 * Composición del mensaje de reserva (R1, R2).
 *
 * El mensaje es lo único que sale de `/reservas` y sale por un enlace de
 * WhatsApp que abre la persona: acá no hay envío, ni almacenamiento, ni red.
 * Este módulo es puro a propósito —recibe los valores escritos y devuelve
 * texto— para poder probar el texto exacto con Node, sin navegador y sin
 * build.
 *
 * `CAMPOS_RESERVA` es la única lista de los cinco campos: el orden de R2, la
 * etiqueta que se publica en la pantalla y la etiqueta que viaja en el mensaje
 * salen de acá, así que no pueden separarse.
 *
 * El saludo y el número no se escriben en este archivo: llegan desde
 * `restaurante.json` (B2) porque son datos de negocio. Cambiar el saludo es un
 * cambio de una línea en el archivo de datos.
 */
import type { Whatsapp } from './esquema.ts';
import { enlaceWhatsapp } from './whatsapp.ts';

/** Los cinco campos de R2, en ese orden. */
export type CampoId = 'nombre' | 'telefono' | 'fecha' | 'hora' | 'personas' | 'ocasion';

export interface CampoReserva {
  /** Identificador estable: nombre del control y clave del valor. */
  id: CampoId;
  /** Etiqueta exacta de R2, la misma en pantalla y en el mensaje. */
  etiqueta: string;
}

export const CAMPOS_RESERVA: readonly CampoReserva[] = [
  { id: 'nombre', etiqueta: 'Nombre' },
  { id: 'telefono', etiqueta: 'Teléfono' },
  { id: 'fecha', etiqueta: 'Fecha' },
  { id: 'hora', etiqueta: 'Hora' },
  { id: 'personas', etiqueta: 'Personas' },
  // Opcional: cumpleaños, aniversario… Lo pidieron las pruebas con clientes.
  { id: 'ocasion', etiqueta: 'Ocasión' },
];

/** Lo que la persona escribió en cada campo. Un campo sin escribir llega vacío. */
export type ValoresReserva = Record<CampoId, string>;

/**
 * Mensaje con el saludo autorizado y una línea por campo escrito: «Nombre:
 * Ana». Un campo vacío se omite entero, sin texto sustituto (R2). Los valores
 * se copian tal como se escribieron: los espacios sólo deciden si el campo
 * está vacío, no se recortan del valor que viaja (R2).
 */
export function componerMensaje(valores: Partial<ValoresReserva>, saludo: string): string {
  const lineas = CAMPOS_RESERVA.flatMap(({ id, etiqueta }) => {
    const valor = valores[id] ?? '';
    return valor.trim() === '' ? [] : [`${etiqueta}: ${valor}`];
  });
  const saludoLimpio = saludo.trim();
  return lineas.length === 0 ? saludoLimpio : [saludoLimpio, '', ...lineas].join('\n');
}

/**
 * `https://wa.me/<número>?text=<mensaje compuesto>`. Reusa el helper de S4, así
 * la codificación del mensaje —acentos, comas y saltos de línea— es la misma
 * que la del resto del sitio y el número sigue saliendo de `restaurante.json`.
 */
export function enlaceReserva(whatsapp: Whatsapp, valores: Partial<ValoresReserva> = {}): string {
  return enlaceWhatsapp({
    numero: whatsapp.numero,
    mensaje: componerMensaje(valores, whatsapp.mensaje),
  });
}
