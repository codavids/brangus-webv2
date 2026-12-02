# Carta de Brangus Campestre — fuente del cliente

Transcripción literal de la carta que envió el restaurante el 27 de noviembre de 2026.
**Este archivo es la fuente de verdad de nombres y precios.** Nadie vuelve a derivar
precios del PDF (`src/src_virgen/Carta Brangus Campestre  2.pdf`): la extracción de
texto de ese PDF está incompleta y desordenada.

Conteo: **42 platos principales**, 10 adiciones, 15 bebidas, 6 licores con precio.
Los vinos y los tragos vienen sin precio indicado.

---

## Entradas

| Plato | Precio |
| --- | --- |
| Chicharrones | $28.000 |
| Rellena | $20.000 |
| Casaguas | $26.000 |
| Chorizo | $23.000 |
| Crema de espinaca | $18.000 |
| Crema de pollo | $20.000 |

## Picadas

| Plato | Precio |
| --- | --- |
| Picada de cerdo | $38.000 |
| Picada personal | $38.000 |
| Picada para 2 | $76.000 |
| Picada para 4 | $152.000 |

## Aves

| Plato | Precio |
| --- | --- |
| Suprema a la parrilla | $38.000 |
| Suprema napolitana | $38.000 |
| Alitas a la BBQ | $30.000 |
| Medio pollo a la parrilla | $40.000 |

## Cortes especiales

| Plato | Precio |
| --- | --- |
| Filet mignon | $72.000 |
| Lomito mozzarella | $69.000 |
| Steak tres pimientas | $72.000 |
| Lomito Brangus | $69.000 |
| Bluecheese steak | $72.000 |

> Estos cortes incluyen **papa sour cream, plátano tentación y ensalada**, según la carta.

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

> Según la carta, vienen acompañados de **papa sour cream, maduro y ensalada**.

## Cerdo y pescados

| Plato | Precio |
| --- | --- |
| Costillas BBQ | $53.000 |
| Salmón a la parrilla | $64.000 |
| Salmón pasión | $67.000 |
| Trucha al ajillo | $48.000 |

## Hamburguesas

| Hamburguesa | Precio |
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

## Platos típicos

| Plato | Precio |
| --- | --- |
| Bandeja paisa 3 pisos | $48.000 |
| Sancocho de res | $38.000 |
| Ajiaco santafereño | $38.000 |
| Mondongo | $38.000 |
| Mojarra frita | $42.000 |

> La carta indica que el sancocho, el mondongo y la mojarra se ofrecen **viernes,
> sábados, domingos y lunes festivos**.

## Adiciones

| Producto | Precio |
| --- | --- |
| Yuca | $4.000 |
| Papa | $4.000 |
| Aguacate | $6.000 |
| Guacamole | $7.000 |
| Frijol | $10.000 |
| 3 patacones | $6.500 |
| Queso | $2.500 |
| Papa francesa | $8.000 |
| Arroz | $4.000 |
| Arepa con queso | $7.000 |

## Bebidas

| Bebida | Precio |
| --- | --- |
| Cítrica | $10.000 |
| Maracupanela, jarra pequeña | $13.000 |
| Maracupanela, jarra grande | $20.000 |
| Limonada, vaso | $8.500 |
| Productos Postobón | $6.000 |
| Limonada de coco | $13.000 |
| Piña hierbabuena | $10.000 |
| Limonada de cereza | $13.000 |
| Té Hatsu —blanco, rosado o negro— | $10.000 |
| Agua Hatsu con gas | $8.000 |
| Agua Hatsu sin gas | $8.000 |
| Mr Tea | $8.000 |
| Soda Bretaña | $6.000 |
| Agua Brisa con gas | $6.000 |
| Agua Brisa sin gas | $5.000 |

## Licores

| Bebida | Precio |
| --- | --- |
| Coronita | $7.000 |
| Club Colombia dorada | $7.000 |
| Corona | $10.000 |
| Cola y Pola | $5.000 |
| Costeñita | $5.000 |
| Águila | $5.000 |
| Vinos | Sin precio indicado |
| Tragos | Sin precio indicado |

---

## Reglas de nombres para la web

Los nombres de la carta no se corrigen ni se embellecen: se publican tal cual, porque son
la interfaz entre lo que el cliente lee en la web y lo que pide en la mesa.

- **«Rib eye»** va con espacio. No se escribe «Ribeye».
- La hamburguesa se llama **«Brangus»**. «Hamburguesa Brangus» es contexto de categoría,
  no el nombre del plato.
- **«Baby junior»**, **«Bluecheese steak»**, **«Casaguas»** y **«Rellena»** se escriben
  como en la carta, aunque parezcan inconsistencias.
- La frase de acompañamiento de una sección **nunca** se aplica a platos de otra sección.

## Pendientes de la carta

1. **Precio de vinos y de tragos.** Hoy se muestran sin precio. No se inventa un valor
   ni un texto de reemplazo («precio en el local», «consultar») sin autorización del
   restaurante.
2. **«Picada de mamona o mixta».** El PDF de la carta tiene ese título de sección, sin
   precio y sin plato asociado, y no aparece en la lista del cliente. Confirmar si
   existe o si era un encabezado.
3. **Descripciones.** La lista del cliente no trae descripciones; el PDF sí, para la
   mayoría de los platos. La carta web las usa, y las que falten quedan sin descripción
   en lugar de inventarse.

## Diferencias entre los dos acompañamientos

No es un detalle de estilo: si la web mezcla los dos, el cliente reclama en la mesa.

- **Cortes especiales** (Filet mignon, Lomito mozzarella, Steak tres pimientas, Lomito
  Brangus, Bluecheese steak): papa sour cream, **plátano tentación** y ensalada.
- **Cortes Brangus** (New York, Rib eye, Punta de anca, Churrasco, Baby beef, Tomahawk,
  Porter house): papa sour cream, **maduro** y ensalada.

---

## Descripciones de los platos

Agregadas el 29 de noviembre de 2026 a `src/data/carta.json` (campo `descripcion`).
Fuente: la carta oficial que el restaurante enlaza desde el destacado «MENU BRANGUS»
de su Instagram (`Carta Brangus Campestre 2.pdf`, en Google Drive). Se leyó en
pantalla, página por página; los precios de esa carta coinciden con los de arriba.

Se copiaron los gramajes, los ingredientes y los acompañamientos tal como aparecen.
Sólo se corrigió la ortografía (plátano, pídela, hogao, fríjoles), se unificó «g» y
se quitaron adjetivos de venta («exquisita», «deliciosa»). Las cremas, las
adiciones, las bebidas y los licores no traen descripción en la carta.
