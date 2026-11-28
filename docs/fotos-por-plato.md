# Fotos de plato — emparejamiento verificado

El restaurante renombró diez archivos con el nombre del plato. Los diez coinciden
**byte por byte** (sha256) con el inventario original de `src/imagenes.json`: son
renombres, no versiones nuevas. Por eso el emparejamiento es verificable y no una
interpretación.

Con esto queda levantado, para estas diez, el bloqueo de «foto ↔ plato»: el cliente
firmó la correspondencia al nombrar el archivo.

## Platos con foto

| Archivo | Plato en la carta | Precio |
| --- | --- | --- |
| `Tomahawk.jpeg` | Tomahawk | $155.000 |
| `Punta_de_anca.jpeg` | Punta de anca | $78.000 |
| `Filet_mignon.jpeg` | Filet mignon | $72.000 |
| `Bluecheese.jpeg` | Bluecheese steak | $72.000 |
| `Salmon_pasion.jpeg` | Salmón pasión | $67.000 |
| `Hamburguesa_brangus.jpeg` | Brangus | $38.000 |
| `Hamburgesa_latina.jpeg` | Latina | $26.000 |
| `Hamburguesa_tradicional.jpeg` | Tradicional | $23.000 |
| `Casaguas.jpeg` | Casaguas | $26.000 |
| `Plato_navideño.jpeg` | **no está en la carta** | — |

Los nombres de la columna central son los de `src/data/carta.json` y no se
reescriben: la carta es la fuente. El nombre del archivo no es el nombre publicado.

## Tres reglas

1. **Sólo estas diez se pueden presentar como un plato.** El resto de las imágenes
   —ambiente, y las que conservan nombre descriptivo— sigue siendo material de
   relleno: se usan como textura o atmósfera, nunca como «esto es lo que te sirven».
2. **`Plato_navideño.jpeg` no entra al menú.** No figura en la carta: es estacional.
   Sirve como imagen de ambiente o de una sección temporal, nunca asociada a un
   plato con precio.
3. **Ninguna foto nueva se atribuye sin nombre.** Si mañana aparece otra imagen de
   comida sin nombre de plato, vuelve a ser relleno hasta que el restaurante la
   nombre.

## Un hallazgo que afecta la portada

La foto que hoy usa el hero del home —`src/assets/fotos/hero-carne.jpeg`— es un
recorte de `Punta_de_anca.jpeg`. O sea: **la portada del sitio está mostrando una
Punta de anca**, y ahora puede decirse. Es una decisión de diseño, no un dato: o se
mantiene genérica («corte a la parrilla») o se nombra el plato y se le pone el
precio al lado.

## Qué falta para usarlas en el sitio

Nada de datos: falta el paso técnico de copiarlas a `src/assets/fotos/` con su
entrada en el inventario (`categoria: plato`, con el plato asociado) y ajustar la
regla que hoy prohíbe nombrar un plato en el `alt`. Eso se hace cuando el modelo de
UI pida una foto concreta, no antes.
