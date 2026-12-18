/** Índice de la carta: marca la categoría que se está leyendo y la centra en la barra. */
export default function indice(nav: HTMLElement): void {
  const enlaces = new Map<string, HTMLAnchorElement>();
  for (const a of nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) enlaces.set(a.hash.slice(1), a);
  const obs = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        for (const a of enlaces.values()) a.removeAttribute('data-activo');
        const a = enlaces.get(e.target.id);
        if (!a) continue;
        a.setAttribute('data-activo', '');
        nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
      }
    },
    { rootMargin: '-35% 0px -60% 0px' },
  );
  for (const id of enlaces.keys()) {
    const s = document.getElementById(id);
    if (s) obs.observe(s);
  }
}
