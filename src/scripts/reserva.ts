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
const enlace = document.querySelector('[data-reserva-enlace]');

if (grupo instanceof HTMLFieldSetElement && enlace instanceof HTMLAnchorElement) {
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

  const leer = (): Partial<ValoresReserva> => {
    const valores: Partial<ValoresReserva> = {};
    for (const [id, control] of controles) valores[id] = control.value;
    return valores;
  };

  let fechaPoblada = '';

  /** Sólo las horas del bloque del día: una hora fuera de servicio no existe como opción. */
  const poblar = (elegida: string): void => {
    if (!(hora instanceof HTMLSelectElement)) return;
    const horas = horasDelDia(bloques, elegida);
    const vacia = new Option(
      elegida === '' ? 'Elige la fecha' : horas.length === 0 ? 'Sin horario ese día' : 'Elige la hora',
      '',
    );
    hora.replaceChildren(vacia, ...horas.map((valor) => new Option(valor, valor)));
    hora.disabled = horas.length === 0;
  };

  const actualizar = (): void => {
    const hoy = fechaEnBogota(new Date());
    if (fecha instanceof HTMLInputElement) fecha.min = hoy;

    const valores = leer();
    const elegido = servicioElegido(bloques, valores.fecha ?? '', valores.hora ?? '', hoy);
    enlace.href = enlaceReserva(whatsapp, { ...valores, ...elegido });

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

    // El aviso vive en una región `aria-live`: cambia de texto al aparecer, en
    // vez de mostrarse u ocultarse, que es lo que un lector de pantalla anuncia.
    if (error instanceof HTMLElement) {
      error.textContent =
        fechaInvalida || horaInvalida
          ? 'Elige una fecha de hoy en adelante y una hora de servicio.'
          : '';
    }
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

  // Hasta acá los campos estaban ocultos: recién ahora el script puede operar.
  grupo.hidden = false;
  poblar('');
  actualizar();
}
