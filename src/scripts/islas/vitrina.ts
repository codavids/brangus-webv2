/** Fila horizontal fijada: el scroll vertical la desplaza. */
export default function vitrina(seccion: HTMLElement): void {
  const pista = seccion.querySelector<HTMLElement>('.sb-vitrina__pista');
  if (!pista) return;
  const ancho = matchMedia('(min-width: 60rem)');
  let recorrido = 0;
  let pedido = 0;

  const medir = () => {
    if (!ancho.matches) {
      seccion.classList.remove('sb-vitrina--fijada');
      seccion.style.removeProperty('block-size');
      pista.style.transform = '';
      return;
    }
    seccion.classList.add('sb-vitrina--fijada');
    recorrido = Math.max(0, pista.scrollWidth - pista.clientWidth);
    seccion.style.blockSize = `${recorrido * 0.6 + innerHeight}px`;
    pintar();
  };

  const pintar = () => {
    pedido = 0;
    if (!seccion.classList.contains('sb-vitrina--fijada')) return;
    const { top } = seccion.getBoundingClientRect();
    const avance = Math.min(1, Math.max(0, -top / Math.max(1, recorrido * 0.6)));
    pista.style.transform = `translate3d(${-avance * recorrido}px, 0, 0)`;
    seccion.style.setProperty('--avance', avance.toFixed(3));
  };

  addEventListener('scroll', () => { pedido ||= requestAnimationFrame(pintar); }, { passive: true });
  addEventListener('resize', medir);
  ancho.addEventListener('change', medir);
  medir();
}
