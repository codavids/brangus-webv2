# Brangus Campestre — Carta (I2)

Pierna: página `/carta` con la carta completa, sus precios y sus restricciones de día.
Riesgo: ítem 3 — la carta publica precios que otros consumen (el cliente, Google, los asistentes); un precio mal publicado es un compromiso comercial. Mitigado con la regla C1.

Aplica el **contrato base** (`odd/contrato-base.md`). Este documento sólo agrega lo
que es propio de esta página.

## Estado

Pantalla ya renderizada y pendiente de revisión visual del humano: 12 categorías,
75 ítems, 73 con precio, 2 sin precio, 3 con restricción de día. Datos generados
por script desde `docs/carta-brangus.md`, con el conteo verificado contra la fuente.

## Specs

**C1 · Contenido exacto.** `/carta` publica los 75 ítems de `src/data/carta.json`
en sus 12 categorías, con el nombre tal cual la fuente y el precio en formato
colombiano («$155.000»). Un test falla si el build publica otro número de ítems,
si falta un nombre o si un precio no coincide exactamente con `carta.json`.

**C2 · Sin precio no se inventa.** «Vinos» y «Tragos» se publican sin precio y sin
texto sustituto. El test verifica que el build no contenga «consultar»,
«precio en el local», «próximamente» ni ningún relleno junto a esos dos nombres.

**C3 · Restricción de día visible.** «Sancocho de res», «Mondongo» y «Mojarra frita»
muestran «Viernes, sábados, domingos y lunes festivos». Ningún otro plato lleva esa
leyenda.

**C4 · La carta se lee sin JavaScript y se navega con teclado.** Las 12 categorías
están en el HTML entregado, sus anclas funcionan con JavaScript desactivado, y el
índice de categorías se recorre con teclado con foco visible.

**C5 · Datos estructurados de menú.** `Menu` con una `MenuSection` por categoría y
un `MenuItem` por ítem con `name` y `offers.price` en COP. Los ítems sin precio se
declaran sin `offers`. Sin este JSON-LD no hay precio en el HTML que un asistente
pueda citar mal.

## Tareas

- T1 · C1, C2, C3 · `tests/carta.test.mjs` · verificar los 75 ítems, los precios, los dos sin precio y las tres leyendas ·
- T2 · C5 · `src/pages/carta.astro` · JSON-LD `Menu` generado desde `carta.json` ·
- T3 · B1 · `src/pages/index.astro`, `src/components/HomeHero.astro`, tests del home · CTA primario a `/carta` con prueba de doble sentido ·
- T4 · C4 · revisión de teclado y sin JavaScript sobre `dist/carta` · reportar, no estimar ·
- T5 · B6 · `scripts/auditar-home.mjs`, `docs/verificacion-home.md` · el auditor recorre todas las rutas y reporta por página · una sola medición final ·

## Lo que no entra

`/reservas`, `/el-lugar`, `/contacto` y `/preguntas-frecuentes`. Tampoco el modo
cinemático, que espera los clips del restaurante. Ni fotos por plato: la
correspondencia sigue sin confirmar.
