/**
 * Cargador de islas (variante sin brief).
 *
 * Patrón de isla sin framework: cada sección marca `data-isla="<nombre>"` y su
 * código se descarga recién cuando la sección se acerca al viewport (import
 * dinámico → Vite lo separa en su propio chunk). Las islas de movimiento
 * (`data-movimiento="si"`) no se cargan con `prefers-reduced-motion: reduce`.
 */
type Isla = (el: HTMLElement) => void;

const islas: Record<string, () => Promise<{ default: Isla }>> = {
  vitrina: () => import('./vitrina.ts'),
  parallax: () => import('./parallax.ts'),
  magnetico: () => import('./magnetico.ts'),
  hoy: () => import('./hoy.ts'),
  indice: () => import('./indice.ts'),
  previa: () => import('./previa.ts'),
  mensaje: () => import('./mensaje.ts'),
  video: () => import('./video.ts'),
  pestanas: () => import('./pestanas.ts'),
};

const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

const observador = new IntersectionObserver(
  (entradas) => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      observador.unobserve(entrada.target);
      const el = entrada.target as HTMLElement;
      islas[el.dataset.isla ?? '']?.().then((m) => m.default(el));
    }
  },
  { rootMargin: '400px 0px' },
);

for (const el of document.querySelectorAll<HTMLElement>('[data-isla]')) {
  if (reducido && el.dataset.movimiento === 'si') continue;
  observador.observe(el);
}
