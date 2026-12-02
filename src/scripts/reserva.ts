/**
 * JavaScript propio de `/reservas` (R1–R4).
 *
 * Mantiene al día el `href` del enlace de WhatsApp con el mensaje compuesto por
 * `src/lib/reserva.ts`, y nada más: no hay `fetch`, ni `XMLHttpRequest`, ni
 * `localStorage`, ni cookies, ni un `<form>` que envíe los datos al mismo
 * origen, ni parámetros en la URL de la página. La página no tiene red propia;
 * si este archivo no corre, los campos siguen ocultos y el enlace que entregó
 * el build abre WhatsApp con el saludo autorizado.
 *
 * Antes de revelar el formulario —sólo cuando este script puede operar— llena
 * el piso de fecha con hoy en America/Bogota y la hora con las del bloque del
 * día elegido. Una fecha forjada, pasada o sin servicio y una hora fuera del
 * bloque quedan fuera del mensaje (`servicioElegido`), no se corrigen ni se
 * redondean.
 *
 * El número, el saludo y los bloques de horario no se escriben acá: la página
 * los publica en atributos `data-` desde `restaurante.json` (B2).
 */
import { CAMPOS_RESERVA, enlaceReserva, type CampoId, type ValoresReserva } from '../lib/reserva.ts';
import { fechaEnBogota, horasDelDia, servicioElegido } from '../lib/horarios.ts';
import type { BloqueHorario } from '../lib/esquema.ts';

const grupo = document.querySelector('[data-reserva-campos]');
// Todos los enlaces de reserva de la página (el botón del formulario y el de la
// barra fija del celular) llevan el mismo mensaje: ninguno sale sin los datos.
const enlaces = [...document.querySelectorAll<HTMLAnchorElement>('a[data-reserva-enlace]')];

/** «2026-12-05» → «sábado 5 de diciembre». */
const fechaLegible = (iso: string): string =>
  iso === ''
    ? ''
    : new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
        .format(new Date(`${iso}T12:00:00Z`))
        .replace(',', '');

/** «19:30» → «7:30 p. m.», como se escribe en el resto del sitio. */
const horaLegible = (hhmm: string): string => {
  if (hhmm === '') return '';
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};

/** Desde cuántas personas conviene cotizar con el equipo de eventos (los atajos de /eventos empiezan en 10). */
const GRUPO_GRANDE = 10;

if (grupo instanceof HTMLFieldSetElement && enlaces.length > 0) {
  const whatsapp = {
    numero: grupo.dataset.reservaNumero ?? '',
    mensaje: grupo.dataset.reservaSaludo ?? '',
  };
  const bloques = JSON.parse(grupo.dataset.reservaHorarios ?? '[]') as BloqueHorario[];

  const controles = new Map<CampoId, HTMLInputElement | HTMLSelectElement>();
  for (const { id } of CAMPOS_RESERVA) {
    const control = grupo.querySelector(`[data-campo="${id}"]`);
    if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement) {
      controles.set(id, control);
    }
  }
  const fecha = controles.get('fecha');
  const hora = controles.get('hora');
  const error = grupo.querySelector('[data-reserva-error]');
  const avisoGrupo = grupo.querySelector('[data-reserva-grupo]');
  const telefono = controles.get('telefono');
  const personas = controles.get('personas');

  const leer = (): Partial<ValoresReserva> => {
    const valores: Partial<ValoresReserva> = {};
    for (const [id, control] of controles) valores[id] = control.value;
    return valores;
  };

  let fechaPoblada = '';

  /** Sólo las horas del bloque del día: una hora fuera de servicio no existe como opción. */
  const poblar = (elegida: string): void => {
    if (!(hora instanceof HTMLSelectElement)) return;
    // Hoy sólo se ofrecen las horas que todavía no pasaron (hora de Bogotá).
    const ahora = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit' }).format(new Date());
    const horas = horasDelDia(bloques, elegida).filter((valor) => elegida !== fechaEnBogota(new Date()) || valor > ahora);
    const vacia = new Option(
      elegida === '' ? 'Elige la fecha' : horas.length === 0 ? 'Sin horario ese día' : 'Elige la hora',
      '',
    );
    hora.replaceChildren(vacia, ...horas.map((valor) => new Option(horaLegible(valor), valor)));
    hora.disabled = horas.length === 0;
  };

  const actualizar = (): void => {
    const hoy = fechaEnBogota(new Date());
    if (fecha instanceof HTMLInputElement) fecha.min = hoy;

    const valores = leer();
    const elegido = servicioElegido(bloques, valores.fecha ?? '', valores.hora ?? '', hoy);

    // Teléfono: sólo dígitos, espacios, +, - y paréntesis, con al menos 7 dígitos.
    // Personas: un número entero desde 1. Lo que no cumple no viaja en el mensaje.
    const tel = (valores.telefono ?? '').trim();
    const telefonoInvalido = tel !== '' && (!/^[\d\s+()-]+$/.test(tel) || tel.replace(/\D/g, '').length < 7);
    const cuantos = (valores.personas ?? '').trim();
    const personasInvalido = cuantos !== '' && !/^[1-9]\d{0,2}$/.test(cuantos);

    const href = enlaceReserva(whatsapp, {
      ...valores,
      telefono: telefonoInvalido ? '' : valores.telefono,
      personas: personasInvalido ? '' : valores.personas,
      fecha: fechaLegible(elegido.fecha),
      hora: horaLegible(elegido.hora),
    });
    for (const enlace of enlaces) enlace.href = href;

    // `aria-describedby` se enlaza sólo mientras el aviso está visible: el texto
    // de un error oculto también se anuncia si queda referenciado en el marcado.
    const marcar = (control: HTMLElement | undefined, invalido: boolean): void => {
      if (control === undefined) return;
      control.setAttribute('aria-invalid', invalido ? 'true' : 'false');
      if (invalido) control.setAttribute('aria-describedby', 'reserva-error');
      else control.removeAttribute('aria-describedby');
    };
    const fechaInvalida = (valores.fecha ?? '') !== '' && elegido.fecha === '';
    const horaInvalida = (valores.hora ?? '') !== '' && elegido.hora === '';
    marcar(fecha, fechaInvalida);
    marcar(hora, horaInvalida);
    marcar(telefono, telefonoInvalido);
    marcar(personas, personasInvalido);

    // El aviso vive en una región `aria-live`: cambia de texto al aparecer, en
    // vez de mostrarse u ocultarse, que es lo que un lector de pantalla anuncia.
    if (error instanceof HTMLElement) {
      error.textContent = [
        fechaInvalida || horaInvalida ? 'Elige una fecha de hoy en adelante y una hora de servicio.' : '',
        telefonoInvalido ? 'Revisa el teléfono: sólo números, mínimo 7 dígitos.' : '',
        personasInvalido ? 'Escribe cuántas personas vienen, en números (1 o más).' : '',
      ]
        .filter(Boolean)
        .join(' ');
    }

    // Grupos grandes: se sugiere el equipo de eventos, sin bloquear la reserva.
    if (avisoGrupo instanceof HTMLElement) avisoGrupo.hidden = personasInvalido || Number(cuantos) < GRUPO_GRANDE;
  };

  // `input` cubre teclado, autocompletar y el selector: el enlace nunca queda
  // con un mensaje viejo. Las opciones de hora sólo se rearman cuando cambia la
  // fecha, para que elegir la hora no borre lo elegido.
  grupo.addEventListener('input', () => {
    if (fecha instanceof HTMLInputElement && fecha.value !== fechaPoblada) {
      fechaPoblada = fecha.value;
      poblar(fechaPoblada);
    }
    actualizar();
  });

  // Al volver con «atrás» el navegador repone lo escrito sin avisar: se vuelve a
  // leer todo para que el mensaje y la lista de horas coincidan con los campos.
  const sincronizar = (): void => {
    fechaPoblada = fecha instanceof HTMLInputElement ? fecha.value : '';
    poblar(fechaPoblada);
    // La lista de horas se arma acá, así que el navegador no puede reponer la
    // elegida: se guarda en el historial de esta pestaña (no sale del navegador).
    const guardada = (history.state as { hora?: string } | null)?.hora ?? '';
    if (hora instanceof HTMLSelectElement && [...hora.options].some((o) => o.value === guardada)) hora.value = guardada;
    actualizar();
  };
  addEventListener('pageshow', sincronizar);
  hora?.addEventListener('change', () => history.replaceState({ ...history.state, hora: hora.value }, ''));

  grupo.hidden = false;
  sincronizar();
}
