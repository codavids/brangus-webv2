# Brangus Campestre — Las cinco páginas restantes

Pierna: `/reservas`, `/eventos`, `/contacto` y `/preguntas-frecuentes` como esqueleto funcional, más el cierre de `/carta`. Sin pulido visual: eso lo hace otro modelo sobre estos esqueletos.
Riesgo: ítem 2 — `/reservas` maneja datos personales (nombre, teléfono, fecha). Mitigado por R1: no se guardan, no se envían a ningún servidor, no hay backend.

Aplica el **contrato base** (`odd/contrato-base.md`). Este documento sólo agrega lo propio de cada página: **cuatro reglas cada una**. No hay contrato nuevo por página.

## Estado de partida

- `/` cerrada. `/carta` implementada, le falta la medición por página.
- El shell, las fuentes, los tokens, el sistema de CTA y los datos ya existen. Ninguna página nueva los redefine (B3).
- Los datos disponibles: `restaurante.json`, `carta.json`, `inventario.json` y el diseño de `/carta`.

## Reglas compartidas

**N1 · Navegación completa y cabecera única.** La cabecera es **idéntica en las seis páginas**: marca, la lista completa de rutas en el orden Inicio · Carta · Reservas · Eventos · Contacto · Preguntas, y un **CTA de reserva siempre visible** que apunta al mismo enlace en todo el sitio. La página actual se muestra como texto con `aria-current="page"`, nunca como enlace a sí misma. La cabecera no lleva anclas de sección: los saltos internos viven en el cuerpo de la página. Queda fija al hacer scroll, así que en cualquier punto hay una acción a la vista; en pantalla angosta la navegación se desplaza en una fila y no envuelve.

**N2 · El auditor mide todas las páginas.** `scripts/auditar-home.mjs` recorre cada ruta generada, mide sus rubros con el CSS que esa ruta referencia y reporta por página. Una sola corrida al final. Sin esto, cuatro páginas quedan sin presupuesto.

**N3 · Una sola lista de rutas excluidas.** `RUTAS_EXCLUIDAS` se define una vez y se importa; hoy está duplicada en el auditor y en `tests/reservas.test.mjs`. Al existir `/carta` y `/eventos`, salen de la lista en el único lugar donde vivan.

## `/reservas`

**R1 · No envía ni guarda nada.** El formulario compone un texto y abre `https://wa.me/` con el mensaje ya escrito. Un test verifica: cero `<form action>`, cero `fetch`, cero `XMLHttpRequest`, cero `localStorage`, `sessionStorage`, cookies o IndexedDB en el build.

**R2 · El mensaje lleva los cinco campos, con los valores escritos.** Nombre, teléfono, fecha, hora y personas, en ese orden, con etiquetas exactas y los valores tal como los escribió la persona. Un campo vacío no se rellena con texto inventado: se omite del mensaje. Un test comprueba el texto exacto para un juego de valores dado.

**R3 · Sin JavaScript sigue sirviendo.** El enlace directo de WhatsApp y el teléfono están en el HTML y funcionan. El formulario se muestra con un `<noscript>` que explica que se puede reservar por el enlace. Un test verifica que el enlace exista en el HTML entregado.

**R4 · Fechas y horas coherentes con el horario real.** La fecha mínima es hoy en `America/Bogota`. Las horas ofrecidas salen de `restaurante.json` para el día elegido y ningún día cerrado se ofrece. Un test comprueba, para un día y una hora fijos, qué opciones se emiten y que una hora fuera de servicio no sea seleccionable.

## `/eventos`

Reemplaza a la página «El lugar» que estaba prevista. El bloque «El lugar» del home **no se toca**.

**E1 · No se afirma lo que no está confirmado.** No se publica capacidad, cantidad de personas, precios, menús ni paquetes de eventos: no hay fuente. Un test verifica que no aparezcan cifras de personas ni precios en la página.

**E2 · El espacio se describe con lo que acredita el inventario de fotos.** Terraza techada con techo de palma, salón con cava, mesas largas para grupos. Las tres fotos de ambiente se usan con el `alt` que ya tienen declarado.

**E3 · Un solo CTA propio.** WhatsApp con un mensaje de eventos distinto del de reservas, con texto exacto y verificable, más el teléfono. Sin formulario: el evento se cierra conversando.

**E4 · Datos estructurados honestos.** `WebPage` con el `Restaurant` enlazado. Sin `Event`, sin `capacity`, sin `offers`: no hay dato que los respalde.

## `/contacto`

**K1 · Los datos coinciden con el home, carácter por carácter.** Nombre, dirección de la ficha, referencia de llegada, teléfono, WhatsApp, Instagram y enlace de Maps salen de `restaurante.json`. Un test compara los valores publicados en `/` y en `/contacto` y falla si difieren.

**K2 · El mapa es un enlace, nunca un iframe.** Cero recursos de terceros en la carga inicial; un test lo verifica sobre el build.

**K3 · Horario completo con la misma fuente y el mismo aviso** de que los festivos se confirman por WhatsApp. Idéntico al del home.

**K4 · `Restaurant` con `hasMap` y `address` estructurada** exactamente igual a la dirección publicada en el texto. Sin `priceRange`.

## `/preguntas-frecuentes`

**F1 · Sólo se responde lo que la fuente sostiene.** Entran: horario, cómo reservar, cómo llegar, si hay menú infantil, si se atienden grupos y si hay parqueadero. Las demás preguntas del cliente quedan como pendiente escrito, no se contestan.

**F2 · Respuesta en la primera frase.** Cada pregunta es un encabezado y su respuesta empieza con la respuesta, no con contexto. Un test verifica que cada bloque tenga la respuesta en la primera oración y que ninguna cite un dato que no esté en `restaurante.json` o `carta.json`.

**F3 · `FAQPage` con las mismas preguntas y respuestas** que el HTML, ni una más.

**F4 · Cada respuesta termina en la acción que corresponde:** carta, reservas o contacto. Sin acciones inventadas.

## Tareas

Formato: `T<n> · <regla> · <superficie> · <commit>`.

- T1 · N1, N3 · `src/layouts/Base.astro` o cabecera compartida, `scripts/auditar-home.mjs`, `tests/reservas.test.mjs` · navegación de seis y lista única de excluidas ·
- T2 · R1, R2 · `src/pages/reservas.astro` y el script del formulario · composición del mensaje ·
- T3 · R3, R4 · `src/pages/reservas.astro`, `src/lib/horarios.ts` · sin JavaScript y horas válidas ·
- T4 · E1, E2, E3, E4 · `src/pages/eventos.astro` ·
- T5 · K1, K2, K3, K4 · `src/pages/contacto.astro` ·
- T6 · F1, F2, F3, F4 · `src/pages/preguntas-frecuentes.astro` ·
- T7 · N2 · `scripts/auditar-home.mjs`, `docs/verificacion-home.md` · medición por página, una sola corrida ·
- T8 · todas · `tests/` · una prueba por regla de clase caro, ninguna para copy ni composición ·
- T9 · B6 · `docs/verificacion-home.md`, `scripts/` · protocolo de medición: tres corridas por ruta, se reporta mediana y peor, y se descarta la primera después de arrancar el servidor ·
- T10 · B6 · `scripts/auditar-home.mjs` · el rubro de imágenes del primer pantallazo se mide con navegador o se declara fuera de cobertura por ruta; el proxy estático no alcanza ·
- T11 · S22, B6 · `src/layouts/Base.astro`, `src/assets/fonts/`, `src/styles/` · CLS: precarga de fuentes, métricas del fallback y caja reservada del hero ·
- T12 · B6 · `docs/verificacion-home.md` · registrar el método de fuentes de layout-shift como instrumento de diagnóstico de CLS ·

## Lo que no entra

Modo cinemático, fotos por plato, reserva con disponibilidad real, pagos, cuentas, CMS, analítica, multi-idioma y publicación. Tampoco pulido visual: el esqueleto es lo que se entrega acá.

## Log

**L20** — T9 y T10 verificadas por el orquestador. 185/185 tests; el auditor sale con código **2** (cobertura parcial) y su contrato de salida quedó documentado: 0 completo, 1 falla, 2 parcial. El rubro de imágenes se declara fuera de cobertura por ruta en vez de inventar 0 B, y el «inventario de imágenes» se reporta aparte, sin presentarse como veredicto de S22.

**Hallazgo del orquestador, con instrumento propio.** El CLS se midió con `PerformanceObserver` de `layout-shift` y sus fuentes, a 390 × 844, en contextos fríos y con caché caliente. Resultado: el desplazamiento es una **carrera de primera carga**, no un defecto de maquetado de una página.

| Ruta | Carga fría | Carga caliente | Fuente del shift |
| --- | --- | --- | --- |
| `/` | 0 · 0,0175 · 0,1014 | 0 | `figure.hero__foto`, `p.hero__direccion`, botones |
| `/preguntas-frecuentes` | **0,209** | 0 | `div.preguntas`, `p.preguntas-frecuentes__entrada` |
| `/reservas` | 0,0007 | — | `a.cabecera__cta` |

Consecuencias: la página peor no es `/reservas` —donde se concentró el reporte— sino **`/preguntas-frecuentes`, con 0,209 en carga fría**, más del doble del techo de 0,1. Y el CLS de `/` llega a 0,1014, apenas por encima. La firma —primera carga sí, segunda no— corresponde al intercambio de fuentes, y el `figure.hero__foto` como fuente indica que la caja de la portada no está reservada antes de que la imagen llegue. T11 ataca las dos cosas; medir más no las arregla.
