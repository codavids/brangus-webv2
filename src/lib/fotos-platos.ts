/**
 * Fotos de plato autorizadas (docs/fotos-por-plato.md).
 *
 * Sólo las fotos con `categoria: plato` en `inventario.json` pueden mostrarse
 * junto al nombre de un plato. El nombre es el de `carta.json`, nunca el del
 * archivo. Un plato sin foto devuelve `undefined`: el componente decide cómo se
 * ve la falta, no se rellena con otra foto.
 */
import type { ImageMetadata } from 'astro';
import inventario from '../assets/fotos/inventario.json';

const archivos = import.meta.glob<{ default: ImageMetadata }>('../assets/fotos/*.jpeg', {
  eager: true,
});

export interface FotoDePlato {
  src: ImageMetadata;
  alt: string;
}

const porPlato = new Map<string, FotoDePlato>();
for (const foto of inventario.fotos as Array<{
  archivo: string;
  categoria: string;
  descripcion: string;
  plato?: string;
}>) {
  if (foto.categoria !== 'plato' || foto.plato === undefined) continue;
  const modulo = archivos[`../assets/fotos/${foto.archivo}`];
  if (modulo === undefined) throw new Error(`inventario.json: falta ${foto.archivo}`);
  porPlato.set(foto.plato, { src: modulo.default, alt: `${foto.plato}: ${foto.descripcion}` });
}

export function fotoDePlato(nombre: string): FotoDePlato | undefined {
  return porPlato.get(nombre);
}

import carta from '../data/carta.json';

/** Precio de un plato tal como figura en `carta.json`; nunca se inventa. */
export function precioDe(nombre: string): number {
  for (const categoria of carta.categorias) {
    for (const item of categoria.items) {
      if (item.nombre === nombre && typeof item.precio === 'number') return item.precio;
    }
  }
  throw new Error(`carta.json: no hay precio para «${nombre}»`);
}
