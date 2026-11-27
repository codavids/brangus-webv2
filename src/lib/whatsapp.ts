/**
 * Enlaces de WhatsApp (S4).
 *
 * Todo enlace de reserva sale de `restaurante.json`: el número y el mensaje
 * prellenado viven ahí y acá sólo se arma la URL. El helper no escribe ningún
 * dato de negocio, así que corregir el número o el saludo es un cambio de una
 * línea en el archivo de datos.
 *
 * Devuelve un `href` normal de `https://wa.me/…`: funciona sin JavaScript, no
 * abre formularios y no manda datos a ningún servidor propio. El mensaje se
 * codifica completo, incluidas las comas y los acentos.
 */
import type { Whatsapp } from './esquema.ts';

const BASE = 'https://wa.me/';

/** `https://wa.me/<número>?text=<mensaje codificado>` a partir de los datos. */
export function enlaceWhatsapp({ numero, mensaje }: Whatsapp): string {
  return `${BASE}${numero}?text=${encodeURIComponent(mensaje)}`;
}
