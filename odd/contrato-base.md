# Contrato base del sitio — Brangus Campestre

Reglas que valen para **todas** las páginas y que no dependen de ninguna pantalla
para decidirse. Cada página aporta después su propio delta, máximo cuatro reglas,
y sólo cuando su pantalla existe.

Páginas previstas: `/` (hecha), `/carta`, `/reservas`, `/el-lugar`, `/contacto`,
`/preguntas-frecuentes`.

## Reglas

**B1 · Rutas y navegación honesta.** Sólo se enlaza lo que existe en el build.
La cabecera muestra un enlace a una página si y sólo si esa página se generó; nada
de enlaces preparados para el futuro. Cuando `/carta` existe, el CTA primario del
home pasa a «Ver la carta y precios» y apunta a `/carta`, como ya previó S5, y la
reserva queda como botón de contorno. La prueba de B1 es de doble sentido: si la
ruta existe, el enlace está y el CTA apunta ahí; si no existe, no hay ninguno de
los dos.

**B2 · Una fuente por tipo de dato.** Datos de negocio en `restaurante.json`,
platos y precios en `carta.json`, fotos en `inventario.json`, platos destacados en
`destacados.json`. Ninguna página escribe un teléfono, una dirección, un horario,
un precio o una coordenada literal. Si un dato no está en su archivo, no se
publica.

**B3 · Shell compartido.** Cabecera, pie, botones, tipografías y tokens viven en un
solo lugar. Una página nueva aporta su contenido y, como mucho, una hoja de estilos
propia para su composición. Ninguna redefine colores, fuentes ni el sistema de CTA.

**B4 · Datos estructurados por tipo de página.** Home: `Restaurant`. Carta: `Menu`
con sus secciones e ítems y sus precios. Contacto: `Restaurant` con `hasMap`.
Preguntas: `FAQPage`. Reservas: `WebPage`. Los campos que no tengan fuente
autorizada se omiten: no se rellena un campo por completar el esquema.

**B5 · Prohibido inventar y prohibido el relleno.** Ningún dato de negocio sin
fuente, y ningún texto sustituto: nada de «consultar», «precio en el local» o
«próximamente» tapando un hueco. Lo que falta se ve como falta o no se muestra.

**B6 · Presupuesto medido en todas las páginas.** Los rubros de S22 aplican a cada
página del build, no sólo al home. El auditor recorre todas las rutas generadas y
reporta por página. Una sola medición por rubro por iteración, registrada en
`docs/verificacion-home.md`; se repite sólo si cambia lo que mide.

**B7 · Una prueba por error caro, ninguna por error barato.** Se testea lo que no
se detecta mirando: precios, datos de contacto, horarios, marca, enlaces, datos
estructurados, presupuesto. El copy, el espaciado y la composición se corrigen
mirando la pantalla, sin spec ni test.
