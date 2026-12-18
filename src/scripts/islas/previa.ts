/**
 * Carta: al pasar el cursor por un plato con foto autorizada, la foto flota
 * junto al cursor. Sólo con puntero fino; en táctil no hace nada.
 */
export default function previa(carta: HTMLElement): void {
  if (!matchMedia('(pointer: fine)').matches) return;
  const img = document.createElement('img');
  img.className = 'sb-previa';
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  document.body.append(img);
  let x = 0, y = 0, tx = 0, ty = 0, pedido = 0;
  const mover = () => {
    x += (tx - x) * 0.18;
    y += (ty - y) * 0.18;
    img.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${(tx - x) * 0.05}deg)`;
    pedido = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(mover) : 0;
  };
  carta.addEventListener('pointermove', (e) => {
    // A la derecha del cursor; si no cabe, a la izquierda. Nunca fuera de la pantalla.
    const ancho = img.offsetWidth || 224;
    const alto = img.offsetHeight || 280;
    const cabe = e.clientX + 24 + ancho <= innerWidth - 12;
    tx = cabe ? e.clientX + 24 : e.clientX - 24 - ancho;
    ty = Math.max(76, Math.min(e.clientY - alto / 2, innerHeight - alto - 12));
    pedido ||= requestAnimationFrame(mover);
  });
  for (const item of carta.querySelectorAll<HTMLElement>('[data-foto]')) {
    item.addEventListener('pointerenter', () => {
      img.src = item.dataset.foto!;
      img.dataset.visible = '';
    });
    item.addEventListener('pointerleave', () => img.removeAttribute('data-visible'));
  }
}
