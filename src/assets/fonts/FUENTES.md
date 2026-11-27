# Fuentes autoalojadas (S11)

Las dos familias son OFL 1.1 y se sirven desde este directorio: el sitio no pide
fuentes a Google Fonts ni a ningún CDN en runtime.

| Archivo | Familia | Origen | Subset | Bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `fraunces-latin-var.woff2` | Fraunces (variable, `wght`) | Google Fonts v38, `fonts.gstatic.com/s/fraunces/v38/…14c7qv8.woff2` | `latin` | 36 620 | `7f9d191d…a80f9` |
| `inter-latin-var.woff2` | Inter (variable, `wght`) | Google Fonts v20, `fonts.gstatic.com/s/inter/v20/…1ZL7.woff2` | `latin` | 48 256 | `3100e775…d4c62` |

- El subset `latin` de Google Fonts cubre U+0000–00FF, así que incluye
  `á é í ó ú ü ñ Á É Í Ó Ú Ü Ñ ¿ ¡`. Se verificó con `fontTools` leyendo el
  `cmap` de cada archivo: 222 y 230 glifos, sin faltantes para el español.
- `OFL-Fraunces.txt` y `OFL-Inter.txt` son las licencias del proyecto
  tipográfico, copiadas de `github.com/google/fonts/ofl/{fraunces,inter}/OFL.txt`.
- Total de la primera carga: **84 876 B (82,9 KiB)**, dentro del límite de
  110 KB de S11. Los `.woff2` se sirven con `font-display: swap` desde
  `src/styles/base.css`.
