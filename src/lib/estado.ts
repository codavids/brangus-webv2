/**
 * Estado del servicio como función pura (S6).
 *
 * `estadoDeApertura(fecha, horarios)` evalúa el instante en America/Bogota y
 * devuelve el estado y el texto que el badge publica. No lee el reloj del
 * sistema: el instante entra como argumento, así que la tabla de casos UTC se
 * puede probar sin DOM.
 *
 * Los textos usan los mismos ayudantes puros del esquema de horarios
 * (`formatearHora12`, `horarioDelDia`), sin arrastrar la validación al
 * navegador: el script del badge sólo importa lo que usa.
 *
 * Sin dato no hay estado: si el día de hoy no tiene horario configurado, o si
 * falta el horario de la próxima apertura, devuelve `desconocido` con
 * `texto: null` y el componente no muestra nada. Nunca «Cerrado» por falta de
 * dato (S6, S20).
 */
import { formatearHora12, horarioDelDia } from './esquema.ts';
import type { BloqueHorario } from './esquema.ts';

export type EstadoServicio = 'abierto' | 'cerrado' | 'desconocido';

export interface EstadoDeApertura {
  estado: EstadoServicio;
  texto: string | null;
}

/** Reloj de pared de Bogotá: sin DST, pero el cambio de día lo resuelve ICU. */
const RELOJ_BOGOTA = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Bogota',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const SIN_DATO: EstadoDeApertura = { estado: 'desconocido', texto: null };

/** Día ISO (1 = lunes … 7 = domingo) y minuto del día en hora de Bogotá. */
function relojEnBogota(instante: Date): { dia: number; minuto: number } {
  const partes = RELOJ_BOGOTA.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes): number =>
    Number(partes.find((parte) => parte.type === tipo)?.value);
  const anio = valor('year');
  const mes = valor('month');
  const diaDelMes = valor('day');
  const hora = valor('hour');
  const minuto = valor('minute');
  // `getUTCDay` sobre la fecha de pared evita que la zona del runtime opaque
  // el día que ya calculó ICU en Bogotá.
  const diaSemana = new Date(Date.UTC(anio, mes - 1, diaDelMes)).getUTCDay();
  return {
    dia: diaSemana === 0 ? 7 : diaSemana,
    minuto: hora * 60 + minuto,
  };
}

function minutosDeHora(hhmm: string): number {
  const [horas, minutos] = hhmm.split(':').map(Number);
  return horas * 60 + minutos;
}

/** Día ISO siguiente, con el domingo cerrando la semana. */
function diaSiguiente(dia: number): number {
  return dia === 7 ? 1 : dia + 1;
}

/**
 * Estado del servicio en un instante dado.
 *
 * - Apertura inclusiva, cierre exclusivo: a las 22:00 exactas ya está cerrado.
 * - Antes de abrir hoy: «abre hoy».
 * - Después de cerrar: «abre mañana» si mañana tiene horario; si no, sin texto.
 * - `desconocido` cuando falta el dato que sostiene la frase.
 */
export function estadoDeApertura(
  fecha: Date | string | number,
  horarios: readonly BloqueHorario[],
): EstadoDeApertura {
  const instante = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(instante.getTime())) {
    throw new RangeError('estadoDeApertura: el instante recibido no es una fecha válida');
  }

  const { dia, minuto } = relojEnBogota(instante);
  const hoy = horarioDelDia(horarios, dia);
  if (hoy === null || !hoy.apertura || !hoy.cierre) return { ...SIN_DATO };

  const apertura = minutosDeHora(hoy.apertura);
  const cierre = minutosDeHora(hoy.cierre);

  if (minuto >= apertura && minuto < cierre) {
    return { estado: 'abierto', texto: `Abierto ahora · cierra a las ${formatearHora12(hoy.cierre)}` };
  }
  if (minuto < apertura) {
    return { estado: 'cerrado', texto: `Cerrado · abre hoy a las ${formatearHora12(hoy.apertura)}` };
  }

  // Después del cierre: S6 sólo define la frase para «mañana», así que no se
  // inventa un texto para huecos más largos ni se publica un «Cerrado» mudo.
  const manana = horarioDelDia(horarios, diaSiguiente(dia));
  if (manana === null || !manana.apertura) return { ...SIN_DATO };

  return { estado: 'cerrado', texto: `Cerrado · abre mañana a las ${formatearHora12(manana.apertura)}` };
}
