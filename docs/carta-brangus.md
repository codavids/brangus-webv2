# Carta de Brangus Campestre — fuente del cliente

Transcripción de **`Carta Brangus Campestre  3.pdf`**, la carta vigente que el cliente
entregó el 1 de diciembre de 2026. Reemplaza por completo la versión anterior:
se retiraron platos y se agregaron secciones.

Total: **66 ítems** en 15 categorías.

**Esto es la fuente de verdad de nombres y precios.** Ningún precio se escribe en el
código: `src/data/carta.json` se genera desde acá.

## Cambios respecto de la carta anterior

- **Nuevo:** Ensaladas (Ensalada César), Pastas (boloñesa y tres quesos), Sancocho como
  categoría propia, y Cerdo y Pescados separados.
- **Retirado:** bandeja paisa 3 pisos, ajiaco santafereño, mondongo, mojarra frita,
  crema de espinaca, medio pollo a la parrilla, limonada de coco, limonada de cereza,
  piña hierbabuena, Mr Tea, fríjol y arepa con queso entre las adiciones.
- **Precio cambiado:** crema de pollo pasó de $20.000 a $23.000.
- **Renombrado:** «Alitas a la BBQ» es ahora «Alitas BBQ».
- **Restricción de día:** el sancocho se ofrece «sábado, domingos y lunes festivos».
  Antes la carta decía viernes; ahora empieza el sábado.

## Supuestos y dudas

- `[verificar]` **Precios de las adiciones.** En el PDF las columnas de nombre y precio
  quedan desalineadas al extraer el texto. Los montos publicados (yuca $4.000, papa
  $4.000) son los de la versión anterior; conviene que el cliente los confirme.
- `[confirmado]` Los acompañamientos por tipo de corte: los cortes especiales llevan
  papa sour cream, plátano tentación y ensalada; los cortes Brangus, papa sour cream,
  maduro y ensalada.

## Entradas

| Plato | Precio |
| --- | --- |
| Chicharrones | $28.000 |
| Rellena | $20.000 |
| Casaguas | $26.000 |
| Chorizo | $23.000 |
| Crema de pollo | $23.000 |

## Ensaladas

| Plato | Precio |
| --- | --- |
| Ensalada César | $38.000 |

## Picadas de mamona o mixta

| Plato | Precio |
| --- | --- |
| Picada de cerdo | $38.000 |
| Picada personal | $38.000 |
| Picada para 2 | $76.000 |
| Picada para 4 | $152.000 |

## Sancocho

| Plato | Precio |
| --- | --- |
| Sancocho de res | $38.000 |

## Aves

| Plato | Precio |
| --- | --- |
| Suprema a la parrilla | $38.000 |
| Suprema napolitana | $38.000 |
| Alitas BBQ | $30.000 |

## Cortes especiales

| Plato | Precio |
| --- | --- |
| Filet mignon | $72.000 |
| Lomito mozzarella | $69.000 |
| Steak tres pimientas | $72.000 |
| Lomito Brangus | $69.000 |
| Bluecheese steak | $72.000 |

## Cortes Brangus

| Plato | Precio |
| --- | --- |
| New York | $75.000 |
| Rib eye | $76.000 |
| Punta de anca | $78.000 |
| Churrasco | $57.000 |
| Baby beef | $60.000 |
| Tomahawk | $155.000 |
| Porter house | $95.000 |

## Cerdo

| Plato | Precio |
| --- | --- |
| Costillas BBQ | $53.000 |

## Pescados

| Plato | Precio |
| --- | --- |
| Salmón a la parrilla | $64.000 |
| Salmón pasión | $67.000 |
| Trucha al ajillo | $48.000 |

## Pastas

| Plato | Precio |
| --- | --- |
| Pasta boloñesa | $39.500 |
| Pasta tres quesos | $42.000 |

## Hamburguesas

| Plato | Precio |
| --- | --- |
| Brangus | $38.000 |
| Latina | $26.000 |
| Tradicional | $23.000 |
| Flor del Llano | $26.000 |

## Menú infantil

| Plato | Precio |
| --- | --- |
| Baby junior | $43.000 |
| Nuggets de pollo | $28.000 |
| Mini burger | $29.000 |

## Adiciones

| Producto | Precio |
| --- | --- |
| Yuca | $4.000 |
| Papa | $4.000 |
| Aguacate | $6.000 |
| Guacamole | $7.000 |
| 3 patacones | $6.500 |
| Queso | $2.500 |
| Papa francesa | $8.000 |
| Arroz | $4.000 |

## Bebidas

| Producto | Precio |
| --- | --- |
| Cítrica | $10.000 |
| Maracupanela, jarra pequeña | $13.000 |
| Maracupanela, jarra grande | $20.000 |
| Limonada, vaso | $8.500 |
| Productos Postobón | $6.000 |
| Té Hatsu —blanco, rosado o negro— | $10.000 |
| Agua Hatsu con gas | $8.000 |
| Agua Hatsu sin gas | $8.000 |
| Soda Bretaña | $6.000 |
| Agua Brisa con gas | $6.000 |
| Agua Brisa sin gas | $5.000 |

## Licores

| Producto | Precio |
| --- | --- |
| Coronita | $7.000 |
| Club Colombia dorada | $7.000 |
| Corona | $10.000 |
| Cola y Pola | $5.000 |
| Costeñita | $5.000 |
| Águila | $5.000 |
| Vinos | Sin precio |
| Tragos | Sin precio |

## Reglas de nombres para la web

- El nombre del plato se publica tal cual figura acá. «Rib eye» va con espacio; la
  hamburguesa se llama «Brangus», no «Hamburguesa Brangus».
- Vinos y tragos no traen precio: se publican sin precio y sin texto de reemplazo.
