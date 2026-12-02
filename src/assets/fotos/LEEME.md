# Fotos de ambiente

Las tres fotos de esta carpeta son copias sin recompresión de archivos que envió
el cliente (el origen de cada una está en `inventario.json`, con su sha256 y sus
medidas reales). Se eligieron sólo las categorías `interior` y `exterior` del
inventario `src/imagenes.json`.

Quedaron fuera, a propósito:

- Las fotos de la categoría `platos` y las de `src/imagenes-del-menu/`: la
  correspondencia plato-foto no está confirmada (S15), así que publicarlas
  permitiría leer una foto como si fuera un plato concreto de la carta.
- Las piezas promocionales con texto superpuesto (`pieza_promocional`): el texto
  informativo no va dentro de una imagen (S14).
- `salon-mesa-decorada-y-cava.jpeg` y `fachada-iluminada-atardecer.jpeg`: llevan
  el logo o el letrero del local con la leyenda «Since 2000», un dato de negocio
  que no está en `restaurante.json` y que S20 prohíbe publicar.

Ninguna foto se recorta ni se le agrega texto. El `alt` de cada una describe la
escena y vive en `src/components/ElLugar.astro`.
