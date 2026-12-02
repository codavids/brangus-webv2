/** Botón que se inclina hacia el cursor, sólo con puntero fino. */
export default function magnetico(seccion: HTMLElement): void {
  if (!matchMedia('(pointer: fine)').matches) return;
  const boton = seccion.querySelector<HTMLElement>('[data-magnetico]');
  if (!boton) return;
  seccion.addEventListener('pointermove', (e) => {
    const r = boton.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    const f = d < 320 ? 0.12 : 0;
    boton.style.transform = `translate3d(${dx * f}px, ${dy * f}px, 0)`;
  });
  seccion.addEventListener('pointerleave', () => { boton.style.transform = ''; });
}
