# Brief para un modelo de UI — Brangus Campestre

Este documento se pega **entero** en el prompt de cualquier modelo que vaya a proponer
la interfaz. No es un README: son instrucciones y prohibiciones. Si algo de acá se
contradice con lo que el modelo prefiere, gana este documento.

## Qué es el proyecto

Sitio de seis páginas para un restaurante de carnes en Villavicencio, Colombia.
Su objetivo no es impresionar: es que alguien decida ir a comer y, si hace falta,
reserve por WhatsApp. Los tres focos del cliente son buscadores, asistentes de voz y
asistentes de IA. Todo lo que rompa eso, no sirve.

## Stack: no se cambia

- **Astro** con versión exacta pinneada. Salida 100 % estática.
- **CSS propio con tokens**. Sin Tailwind, sin frameworks de componentes.
- **Cero librerías de movimiento** por defecto. Cero JavaScript de terceros.
- Fuentes autoalojadas en `.woff2`, nunca por CDN.

Si tu propuesta necesita React, Vite, Next o Tailwind para verse bien, entonces no
es una propuesta para este proyecto.

## Contenido: congelado

Los datos viven en archivos y **no se reescriben**:

| Archivo | Qué tiene |
| --- | --- |
| `src/data/restaurante.json` | Nombre, dirección, referencia, teléfono, WhatsApp, Instagram, coordenadas, mapa, horarios |
| `src/data/carta.json` | 75 ítems en 12 categorías, con precios en COP. Vinos y tragos sin precio |
| `src/assets/fotos/inventario.json` | Fotos con su descripción, sus medidas y, cuando corresponde, el plato al que pertenecen |

**Hay nueve fotos de plato autorizadas.** El restaurante nombró los archivos con el nombre
real del plato y esa correspondencia está verificada: `tomahawk`, `punta-de-anca`,
`filet-mignon`, `bluecheese-steak`, `salmon-pasion`, `hamburguesa-brangus`,
`hamburguesa-latina`, `hamburguesa-tradicional` y `casaguas`. **Sólo esas nueve se pueden
presentar como un plato.** El resto —ambiente y una foto estacional sin plato en la carta—
es material de relleno: textura y atmósfera, nunca «esto es lo que te sirven». El detalle
está en `docs/fotos-por-plato.md`.

**Prohibido inventar**: precios, horarios, capacidad de eventos, parqueadero, medios
de pago, platos nuevos, promociones o años de trayectoria. Si un dato falta, se ve
como falta: nada de «consultar» ni «próximamente» tapando el hueco.

**Prohibido también inventar copy aspiracional.** Nada de «el mejor corte de los
llanos». El restaurante no lo dijo.

## Tokens vigentes

```
--color-carbon   #100E0C      fondo
--color-crema    #F7F2EA      texto
--color-brasa    #D06B36      acento
--color-accion   #1B7A4B      botón primario (único relleno)
--color-borde    crema al 20%
--radio          2px
```

Titulares en **Fraunces**, texto en **Inter**. Podés proponer otra pareja, pero
declarala y justificá el peso: cada familia suma entre 30 y 65 KB.

## Lo que el sitio ya tiene y hay que respetar

- Sistema de CTA: **un solo botón relleno por bloque**, el resto de contorno. Rótulos
  de acción, nunca «Enviar» ni «Más información».
- Estado del servicio calculado en el cliente («Abierto ahora · cierra a las 10:00
  p. m.») y **nunca escrito en el HTML**, porque un buscador o un asistente lo citaría
  desactualizado.
- La carta completa en el HTML entregado, legible sin JavaScript.

## Presupuesto: números, no intenciones
- Primera carga: HTML + CSS + fuentes ≤ **200 KB** sin comprimir.
- JavaScript propio ≤ **3 KB**.
- CLS ≤ **0,1**. Hoy mide 0 en las seis rutas; cualquier animación nueva consume de acá.
- **LCP ≤ 2,5 s** en 4G con CPU ralentizada 4×. Lo medido hoy: entre 0,7 y 1,8 s.

## Movimiento: qué se puede animar y qué se paga

El sitio puede ser mucho más dinámico que hoy sin tocar su velocidad de lectura. La
condición es una sola y no se negocia:

> **Ningún contenido puede depender de JavaScript para existir.**

Todo el texto —carta, precios, horarios, respuestas— tiene que estar en el HTML que
llega del servidor. GSAP, CSS y View Transitions animan elementos que ya están en el
documento; lo que está prohibido es generarlos con JS, porque entonces un rastreador
de IA lee una página vacía.

Con esa condición cumplida, el movimiento tiene su propio presupuesto:

| Rubro | Antes | Con movimiento |
| --- | --- | --- |
| JavaScript por página | ≤ 3 KB en todas | ≤ **60 KB en las que animan**; las otras siguen en 0 |
| Bytes de primera carga | ≤ 200 KB | igual: sin video de fondo |
| CLS | ≤ 0,1 | **≤ 0,1, medido después de animar** |
| LCP | ≤ 2,5 s | igual, y ningún efecto puede ser requisito para pintar |

**Se anima `transform`, `opacity`, `filter` y `clip-path`. Nunca `width`, `height`,
`top`, `left` ni `margin`.** Si una animación mueve el layout, rompe el CLS y el daño
supera al beneficio. Las animaciones se disparan **después** del primer pintado: la
portada se pinta y después se mueve.

Una librería de movimiento (GSAP y similares) sólo entra si el efecto es imposible en
CSS, se carga como isla en esa página y su razón queda escrita al lado del código.

## Qué entregar

**Una página por pedido**, no seis. En este formato:

- **Un archivo HTML autocontenido**: CSS embebido, sin build, sin `npm`, sin React.
- Fuentes del sistema o las declaradas arriba; nada de Google Fonts por CDN.
- Las fotos reales incrustadas o maquetadas con su descripción y medidas; nunca otra
  foto de stock.
- Contenido real en cada bloque. Cero lorem ipsum, cero datos de ejemplo.
- Marcado semántico, contraste AA, foco visible, `prefers-reduced-motion` respetado.

## Páginas y su cometido

| Ruta | Cometido |
| --- | --- |
| `/` | Decidir hoy: estado, ubicación, cuatro platos con precio |
| `/carta` | Encontrar un plato y su precio, y reservar desde ahí |
| `/reservas` | Armar el mensaje de WhatsApp con nombre, fecha, hora y personas |
| `/eventos` | Consultar un grupo. Sin capacidad ni precios: no hay dato |
| `/contacto` | Llegar: dirección, mapa, teléfono, horario |
| `/preguntas-frecuentes` | Responder en la primera frase lo que un asistente citaría |

No agregues rutas. No agregues secciones que no estén en esta tabla.

## Cómo se usa tu salida

Tu entrega es un **artboard**, no el producto. Se traduce a Astro: tu CSS se convierte
en tokens y recetas de componentes, y tu maquetado se rehace respetando el DOM
accesible del proyecto. Por eso el formato importa: si traés React, el trabajo se
pierde.

Si creés que Astro limita el resultado, decilo explícitamente y mostralo con números
de peso y de LCP. La decisión de cambiar el stack no es del modelo de diseño: es de
quien paga el sitio.
