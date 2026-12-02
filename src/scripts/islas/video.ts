/** Carga y reproduce un video de fondo cuando su panel llega al viewport. */
export default function video(figura: HTMLElement): void {
  const v = figura.querySelector<HTMLVideoElement>('video[data-src]');
  if (!v) return;
  // WebM (VP9) primero: pesa menos y lo reproducen Chrome, Firefox y Edge; MP4 para Safari.
  const base = v.dataset.src!.replace(/\.mp4$/, '');
  v.src = v.canPlayType('video/webm; codecs="vp9"') ? `${base}.webm` : `${base}.mp4`;
  v.play().catch(() => {});
  // Pausa fuera de pantalla: no gasta batería ni CPU en algo que no se ve.
  new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause())).observe(figura);
}
