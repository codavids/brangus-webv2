# Definición de la página web — Brangus Campestre

Documento de trabajo para la reunión con el cliente.
Versión 1 · 27 de noviembre de 2026

Este documento no describe cómo se construye la página. Describe **qué se busca
lograr, para quién, y por qué cada decisión es la que es**. Es el respaldo de las
decisiones de diseño frente al restaurante.

---

## 1. Qué se busca con la página

1. **Que una persona decida venir sin tener que escribirle a nadie.** Que vea qué
   se come, cuánto cuesta y si está abierto.
2. **Que quien ya decidió pueda reservar en menos de un minuto**, sin registro, sin
   esperar respuesta de un sistema automático.
3. **Que Brangus sea encontrado y citado correctamente** por buscadores, por
   asistentes de voz y respuestas, y por asistentes de inteligencia artificial,
   con datos exactos de dirección, horario, teléfono y precios.

El tercer objetivo no es un extra técnico: es la razón por la que hoy un negocio
local existe o no existe en el momento en que alguien pregunta "¿dónde comemos
carne en Villavicencio?". Y es la razón por la que la página debe estar publicada
en un dominio propio, no solo en redes sociales.

---

## 2. Para quién

La página no es para "los clientes". Son tres personas distintas, que llegan por
caminos distintos y necesitan resolver cosas distintas en los primeros segundos.

| Perfil | Cómo llega | Qué trae en la cabeza | Qué necesita resolver | Dónde lo resuelve en la página |
| --- | --- | --- | --- | --- |
| **El local que decide hoy** | Busca en Google o Maps "restaurante cerca", "carne a la parrilla Villavicencio" | Hambre y apuro. Va con el celular en la mano. | ¿Está abierto ahora? ¿Queda cerca? ¿Qué vale? | Estado del servicio, dirección con mapa, plato destacado con precio |
| **La pareja o familia de plan** | Viene de Instagram, de una recomendación, o de una visita anterior | Quiere ver si el lugar es lindo y qué se come | ¿Qué platos hay? ¿Cuánto sale una salida acá? ¿Hay terraza? | Carta completa con precios, ambiente, fotos del espacio |
| **El grupo que celebra** | Busca dónde hacer un cumpleaños, una reunión o un almuerzo de trabajo | Necesita coordinar con otros y saber si cabe | ¿Se puede reservar para varios? ¿A quién le escribo? | Bloque de eventos y botón de WhatsApp con mensaje ya armado |

### Las preguntas que ordenaron el diseño

Estas cuatro decisiones no las tomó el diseñador por gusto estético: se definieron
con el restaurante y cambian la estructura de la página.

**¿Cuál es el objetivo primario del sitio?**
→ *Que vean la carta y vengan.* La carta es el argumento de venta; reservar es el
atajo de quien ya se convenció.

**¿Cómo llega la solicitud de reserva al restaurante?**
→ *WhatsApp con el mensaje prellenado.* En la primera entrega, el botón de reserva
abre WhatsApp con el saludo ya escrito. Más adelante, con la página de reservas, un
formulario arma el texto con nombre, fecha, hora, personas y detalle. El restaurante
atiende y confirma como siempre, y la página no guarda ningún dato personal.

**¿Qué significa "eventos" y qué debe hacer la página?**
→ *Solo consulta por WhatsApp.* Un bloque breve que invita a escribir. Sin
formulario de eventos, sin capacidad declarada, sin menú de eventos.

**¿Por dónde llega la gente al sitio?**
→ *Buscadores y mapas, con tres focos de trabajo simultáneos:* que la página sea
encontrada en buscadores, que sus datos sean la respuesta que un asistente lee en
voz alta, y que un asistente de inteligencia artificial la cite correctamente al
recomendar dónde comer.

---

## 3. Las decisiones de diseño y su justificación

**La carta es el centro, pero el home no es la carta.**
Quien llega desde Maps no viene a leer cuarenta platos: viene a saber si está
abierto, dónde queda y si puede ir hoy. Por eso el home abre con la identidad, el
estado del servicio, la ubicación y cuatro a seis platos destacados con precio, y
desde ahí lleva a la carta completa. Un home con toda la carta convierte la
primera pantalla en un menú de PDF.

**La carta completa está publicada como contenido real, no como imagen ni como
PDF.**
Un archivo de imagen o un PDF es invisible para un buscador, para un asistente de
voz y para un asistente de inteligencia artificial. Significa que Brangus no
aparece cuando alguien busca un plato concreto, y que un asistente no puede citar
sus precios. Publicar la carta como texto es lo que habilita los tres focos del
punto 1.

**Los precios se muestran.**
Un restaurante que oculta precios obliga al cliente a preguntar, y en la práctica
pierde al que estaba dispuesto a ir. El precio es información, no una objeción. A
cambio, se asume un compromiso: los precios tienen un único origen de datos, con
fecha de actualización visible, para que no queden desactualizados sin que nadie
lo note.

**El estado "abierto / cerrado" se calcula, no se escribe.**
Un texto fijo que diga "abierto" queda mintiendo a las once de la noche y a la
mañana siguiente. Se calcula desde el horario oficial y en la zona horaria correcta.
Si el horario de un día no está confirmado, no se muestra estado: antes que dar un
dato falso, no darlo. Junto al estado va siempre la aclaración de que festivos y
cierres especiales se confirman por WhatsApp.

**El horario publicado es información, no marketing.**
Se muestra el horario completo por bloques de días, siempre visible. Un cliente que
maneja hasta el local y encuentra la puerta cerrada no vuelve: deja una reseña de
una estrella. El horario visible es la defensa más barata contra eso.

**Eventos sin formulario propio.**
Un evento privado se cierra conversando: número de personas, fecha, qué necesita.
Un formulario rígido agrega trabajo y pierde información. Un botón de WhatsApp que
abre la conversación resuelve lo mismo con menos fricción y sin guardar datos.

**Sin sistema automático de reservas.**
La página no consulta disponibilidad ni confirma nada. Eso está fuera de alcance y
es deliberado: un sistema de disponibilidad que se desactualiza es peor que no
tenerlo, porque promete mesas que no existen. El restaurante sigue confirmando como
siempre lo hizo, y la página solo le ahorra al cliente tener que redactar el mensaje.

**Una página para el teléfono primero.**
La mayoría de estas visitas ocurre en un celular, de pie, con mala señal. Todo lo
que alguien necesita para decidir tiene que verse sin hacer zoom y sin esperar
imágenes pesadas.

---

## 4. Los tres focos de visibilidad

Son tres cosas distintas. Se trabajan juntas porque se apoyan entre sí, pero
conviene tenerlas separadas para no prometer lo que no corresponde.

**Encontrar en buscadores.** La página entrega contenido real y legible: carta,
precios, horario, dirección y teléfono. Cada dato está marcado de forma que el
buscador entienda que es un restaurante, dónde queda, cuándo abre y cuánto cuesta.
La dirección y el teléfono de la página son idénticos a los de la ficha de Google.

**Ser la respuesta.** Los asistentes de voz y los resúmenes de búsqueda no leen una
página entera: extraen frases cortas. Por eso las preguntas reales —"¿cuál es el
horario?", "¿dónde queda?", "¿se puede reservar?"— aparecen como encabezados con la
respuesta en la primera línea, y los datos van en formato de lista o tabla, no
escondidos en un párrafo.

**Ser citado por asistentes de inteligencia artificial.** Un asistente recomienda lo
que puede leer y verificar. Eso exige dos cosas: que el contenido no dependa de
JavaScript para existir, y que los datos coincidan entre la página, la ficha de
Google y las redes. Si el horario dice una cosa en la página y otra en Maps, el
asistente elige no recomendar.

**Lo que estos tres focos no garantizan.** Nadie puede garantizar una posición en
Google, ni aparecer en un resumen generado, ni que un asistente recomiende el
restaurante. Lo que se garantiza es que la página entrega la información en el
formato que esos sistemas consumen. La recomendación depende de ellos, y de la
reputación que el restaurante construya en reseñas.

---

## 5. Qué la página no hace

Se declara explícitamente, porque cada cosa que no hace es una cosa que no se
rompe y no hay que mantener.

- No procesa pagos ni pedidos en línea.
- No gestiona domicilios.
- No crea cuentas de usuario.
- No consulta disponibilidad ni confirma reservas automáticamente.
- No guarda datos personales de los clientes.
- No tiene panel de administración, ni blog, ni versión en otros idiomas.

---

## 6. Cómo vamos a saber si funcionó

Criterios verificables, sin adjetivos.

1. Alguien que llega desde Maps ve **horario, estado y dirección sin hacer scroll**
   en un celular corriente, con JavaScript habilitado, que es el caso normal: el
   estado se calcula al abrir la página, no se publica fijo.
2. La **carta completa con precios se lee con JavaScript desactivado**.
3. Quien toca "Reservar" termina en WhatsApp **con el mensaje ya escrito**.
4. **Ningún plato aparece con una foto que no es suya**; las fotos de ambiente no se
   presentan como platos.
5. Se llega con teclado y con lector de pantalla a las cuatro acciones: **carta,
   reservar, WhatsApp y mapa**.
6. **El horario, la dirección y el teléfono de la página coinciden exactamente** con
   la ficha de Google.

---

## 7. Datos confirmados

| Dato | Valor |
| --- | --- |
| Nombre | Brangus Campestre |
| Categoría | Restaurante de carnes a la parrilla |
| Ciudad | Villavicencio, Meta (Colombia) |
| Lunes a jueves | 11:30 a. m. a 10:00 p. m. |
| Viernes y sábado | 11:30 a. m. a 11:00 p. m. |
| Domingo | 11:30 a. m. a 8:00 p. m. |
| Ubicación | Anillo vial, al lado del barrio Bosques de Rosa Blanca |
| Dirección (ficha de Google) | Calle 1, Anillo Vial, Villavicencio, Meta |
| Referencia para llegar | Al lado del barrio Bosques de Rosa Blanca |
| Teléfono para reservas | 311 495 1089 |
| Instagram | instagram.com/brangusrestaurante |
| Ficha de Google | Brangus Campestre, mapa incorporado en la propuesta |
| Enlace de la ficha | https://maps.app.goo.gl/e48mvpfaUB3m2mVSA |
| Identificador de la ficha | 0x8e3e2f19a42a4f67:0xe1d61cb7a7bc752b |
| Coordenadas del mapa | 4.1162841, -73.6263665 |

---

## 8. Pendiente de confirmar con el cliente

La dirección oficial y la identidad de la ficha quedaron resueltas: el restaurante
confirmó que la marca hacia adelante es **Brangus Campestre** y que la dirección es
**Calle 1, Anillo Vial, Villavicencio, Meta**, tal como figura en Google Maps.

1. **Fotografías confirmadas por plato**, o la decisión de mostrar solo ambiente y
   un grupo reducido de destacados.
2. **Los cuatro a seis platos destacados** que abren el home.
3. **Facebook u otras redes**, si existen. Instagram ya está confirmado
   (instagram.com/brangusrestaurante); falta saber si hay otros perfiles activos que
   deban decir lo mismo que la página.
4. **Precio de vinos y tragos**, que la carta del cliente no trae.
5. **Dominio** (por ejemplo branguscampestre.com) y alojamiento: se cotizan aparte,
   según la propuesta.

### Nota sobre el perfil de Google

La marca anterior, "Brangus The Steak Place", tiene su propia ficha con 146 reseñas.
El sitio **no muestra esa calificación**: pertenece a otra ficha y presentarla como
propia sería engañoso ante el cliente y ante Google. Si el restaurante decide unificar
o renombrar perfiles, es una decisión sobre su cuenta de Google, con efecto sobre el
historial de reseñas, y se trata aparte de la página web.
