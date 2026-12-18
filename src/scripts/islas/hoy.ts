/** Marca la fila del horario que corresponde al día de hoy en Bogotá. */
export default function hoy(seccion: HTMLElement): void {
  const corto = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', weekday: 'short' }).format(new Date());
  const dia = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(corto) + 1;
  for (const fila of seccion.querySelectorAll<HTMLElement>('[data-dias]')) {
    if (fila.dataset.dias!.split(',').map(Number).includes(dia)) {
      fila.dataset.hoy = '';
      fila.querySelector('dt')?.insertAdjacentHTML('beforeend', ' <span class="sb-horario__hoy">Hoy</span>');
    }
  }
}
