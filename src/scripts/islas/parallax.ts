/** Capas que se mueven a distinta velocidad mientras la sección está a la vista. */
export default function parallax(seccion: HTMLElement): void {
  const capas = [...seccion.querySelectorAll<HTMLElement>('[data-velocidad]')];
  let visible = false;
  let pedido = 0;

  const pintar = () => {
    pedido = 0;
    const r = seccion.getBoundingClientRect();
    const centro = r.top + r.height / 2 - innerHeight / 2;
    for (const capa of capas) {
      const v = Number(capa.dataset.velocidad);
      capa.style.transform = `translate3d(0, ${(-centro * v).toFixed(1)}px, 0)`;
    }
  };

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) pintar(); }).observe(seccion);
  addEventListener('scroll', () => { if (visible) pedido ||= requestAnimationFrame(pintar); }, { passive: true });
}
