/**
 * Enlaces de contacto de la variante sin brief, en un solo lugar.
 *
 * Dos números, cada uno para lo que el restaurante lo publica en Instagram:
 * - 311 495 1089 (restaurante.json): reservas de mesa y llamadas.
 * - 313 204 2707 (marca.json): «reserva tu mesa o cotiza tu próximo evento»;
 *   el sitio lo usa para eventos y grupos.
 */
import datos from '../data/restaurante.json';
import marca from '../data/marca.json';
import { enlaceWhatsapp } from './whatsapp.ts';

const NUM_RESERVAS = datos.whatsapp.numero;
const NUM_EVENTOS = marca.telefonoReservas2.replace('+', '');

/** «+573114951089» o «573114951089» → «311 495 1089». */
export function legible(numero: string): string {
  return numero.replace(/^\+?57/, '').replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
}

export const contacto = {
  reservas: {
    numero: legible(NUM_RESERVAS),
    whatsapp: (mensaje: string = datos.whatsapp.mensaje) => enlaceWhatsapp({ numero: NUM_RESERVAS, mensaje }),
    tel: `tel:${datos.telefono}`,
  },
  eventos: {
    numero: legible(NUM_EVENTOS),
    whatsapp: (mensaje = 'Hola, quiero cotizar un evento en Brangus Campestre.') =>
      enlaceWhatsapp({ numero: NUM_EVENTOS, mensaje }),
    tel: `tel:+${NUM_EVENTOS}`,
  },
  mapa: datos.mapa.url,
  instagram: datos.instagram,
  usuarioInstagram: '@' + datos.instagram.replace(/\/$/, '').split('/').pop(),
};
