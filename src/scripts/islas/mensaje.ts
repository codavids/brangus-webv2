/**
 * Reservas: muestra en vivo el mensaje de WhatsApp como una burbuja de chat.
 * No compone nada propio: lee el `?text=` del enlace que ya arma reserva.ts,
 * así que la burbuja y el mensaje real nunca difieren.
 */
export default function mensaje(raiz: HTMLElement): void {
  const enlace = document.querySelector<HTMLAnchorElement>('[data-reserva-enlace]');
  const burbuja = raiz.querySelector<HTMLElement>('[data-burbuja]');
  if (!enlace || !burbuja) return;
  const pintar = () => {
    const texto = new URL(enlace.href).searchParams.get('text') ?? '';
    burbuja.textContent = texto;
  };
  new MutationObserver(pintar).observe(enlace, { attributes: true, attributeFilter: ['href'] });
  pintar();
}
