/**
 * Horas de reserva derivadas del horario real (R4).
 *
 * Todo se calcula desde dos fuentes que ya existen: el día de hoy en
 * `America/Bogota` y los bloques de `restaurante.json`, que llegan validados
 * por `validarRestaurante` (B2). Acá no hay una tabla de horas escrita a mano
 * ni un día de cierre inventado: si el día elegido no tiene bloque, no hay
 * horas.
 *
 * El paso de la rejilla es técnico —media hora— y está en `PASO_MINUTOS` para
 * que corregirlo sea un cambio de una línea. La apertura entra y el cierre no:
 * a las 23:00 de un viernes el restaurante ya cerró, así que 22:30 es la
 * última hora ofrecida.
 *
 * El módulo es puro: recibe la fecha y el instante como argumentos y no lee el
 * reloj ni la zona horaria del proceso, así que la tabla UTC se prueba sin
 * navegador. No promete disponibilidad ni cupo: sólo dice qué horas están
 * dentro del horario publicado.
 */
import type { BloqueHorario } from './esquema.ts';

/** Paso técnico de la rejilla de horas, en minutos. */
export const PASO_MINUTOS = 30;

const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Reloj de pared de Bogotá: sin DST, pero el cambio de día lo resuelve ICU. */
const RELOJ_BOGOTA = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Fecha de pared de Bogotá en `AAAA-MM-DD`, la del piso de R4. */
export function fechaEnBogota(instante: Date): string {
  const partes = RELOJ_BOGOTA.formatToParts(instante);
  const valor = (tipo: 'year' | 'month' | 'day'): string =>
    partes.find((parte) => parte.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

/**
 * Día ISO (1 = lunes … 7 = domingo) de una fecha `AAAA-MM-DD` real; `null` si
 * el formato no es estricto o el calendario no tiene ese día (2026-02-30).
 */
function diaIso(fecha: string): number | null {
  const partes = FECHA_ISO.exec(fecha);
  if (partes === null) return null;
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fechaUtc.getUTCFullYear() !== anio ||
    fechaUtc.getUTCMonth() !== mes - 1 ||
    fechaUtc.getUTCDate() !== dia
  ) {
    return null;
  }
  const semana = fechaUtc.getUTCDay();
  return semana === 0 ? 7 : semana;
}

/** Minutos desde la medianoche de una hora `HH:MM`; `null` si no es una hora. */
function minutosDeHora(hora: string): number | null {
  const partes = HORA.exec(hora);
  return partes === null ? null : Number(partes[1]) * 60 + Number(partes[2]);
}

/**
 * Horas de servicio de una fecha, en orden: desde la apertura hasta antes del
 * cierre, cada `PASO_MINUTOS`. Lista vacía si la fecha es forjada, el día no
 * tiene bloque o el bloque no se puede leer.
 */
export function horasDelDia(bloques: readonly BloqueHorario[], fecha: string): string[] {
  const dia = diaIso(fecha);
  if (dia === null) return [];
  const bloque = bloques.find((candidato) => candidato.dias.includes(dia));
  if (bloque === undefined) return [];

  const apertura = minutosDeHora(bloque.apertura);
  const cierre = minutosDeHora(bloque.cierre);
  if (apertura === null || cierre === null || cierre <= apertura) return [];

  const horas: string[] = [];
  for (let minuto = apertura; minuto < cierre; minuto += PASO_MINUTOS) {
    const hh = String(Math.floor(minuto / 60)).padStart(2, '0');
    const mm = String(minuto % 60).padStart(2, '0');
    horas.push(`${hh}:${mm}`);
  }
  return horas;
}

/** Si la fecha es de hoy en adelante en Bogotá y ese día tiene servicio. */
export function esFechaDeServicio(
  bloques: readonly BloqueHorario[],
  fecha: string,
  hoy: string,
): boolean {
  return fecha >= hoy && horasDelDia(bloques, fecha).length > 0;
}

/** Si la hora está en la rejilla de servicio de esa fecha. */
export function esHoraDeServicio(
  bloques: readonly BloqueHorario[],
  fecha: string,
  hora: string,
): boolean {
  return horasDelDia(bloques, fecha).includes(hora);
}

/**
 * La fecha y la hora que pueden viajar en el mensaje: cada mitad queda vacía
 * si no es un valor de servicio. Así una fecha forjada o una hora fuera del
 * horario se descarta antes de abrir WhatsApp, en vez de publicarse como si
 * estuviera confirmada.
 */
export function servicioElegido(
  bloques: readonly BloqueHorario[],
  fecha: string,
  hora: string,
  hoy: string,
): { fecha: string; hora: string } {
  const fechaValida = esFechaDeServicio(bloques, fecha, hoy);
  return {
    fecha: fechaValida ? fecha : '',
    hora: fechaValida && esHoraDeServicio(bloques, fecha, hora) ? hora : '',
  };
}
