/**
 * Carta por pestañas: muestra un grupo a la vez con entrada escalonada.
 * Sin JS la carta se ve completa. «Toda la carta» vuelve a la vista completa.
 * Un enlace con ancla (#menu-infantil) abre el grupo que la contiene.
 */
export default function pestanas(nav: HTMLElement): void {
  const carta = document.querySelector<HTMLElement>('.sb-carta');
  if (!carta) return;
  const enlaces = [...nav.querySelectorAll<HTMLAnchorElement>('a')];
  const grupos = [...carta.querySelectorAll<HTMLElement>('.sb-grupo')];

  /** Deja el inicio de la carta justo debajo de la cabecera y del índice pegados. */
  const alInicio = () => {
    const cabecera = document.querySelector<HTMLElement>('.sb-cab')?.offsetHeight ?? 0;
    const destino = carta.getBoundingClientRect().top + scrollY - cabecera - nav.offsetHeight;
    const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollTo({ top: destino, behavior: suave ? 'smooth' : 'auto' });
  };

  const activar = (id: string, mover: boolean) => {
    const todo = id === 'todo';
    carta.classList.toggle('sb-carta--pestanas', !todo);
    for (const g of grupos) {
      const activo = todo || g.id === id;
      g.toggleAttribute('data-activo', activo && !todo);
      g.hidden = !activo;
    }
    for (const a of enlaces) {
      const activo = a.hash === `#${id}`;
      a.toggleAttribute('data-activo', activo);
      if (activo) {
        a.setAttribute('aria-current', 'true');
        // En celular el índice es una sola fila que se desliza: la pestaña elegida queda a la vista.
        nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
      } else a.removeAttribute('aria-current');
    }
    if (mover) {
      history.replaceState(history.state, '', todo ? location.pathname : `#${id}`);
      alInicio();
    }
  };

  for (const a of enlaces) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      activar(a.hash.slice(1), true);
    });
    // Se comportan como pestañas: también responden a la barra espaciadora.
    a.addEventListener('keydown', (e) => {
      if (e.key !== ' ') return;
      e.preventDefault();
      activar(a.hash.slice(1), true);
    });
  }

  // «Ver la carta completa» (cabecera de la página) abre la vista completa.
  for (const a of document.querySelectorAll<HTMLAnchorElement>(`a[href="#${nav.id}"]`)) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      activar('todo', true);
    });
  }

  const ancla = location.hash.slice(1);
  const destino = ancla && document.getElementById(ancla);
  const grupo = destino && (destino.closest('.sb-grupo') as HTMLElement | null);
  activar(grupo ? grupo.id : grupos[0].id, false);
  if (grupo && destino !== grupo) destino.scrollIntoView();
}
