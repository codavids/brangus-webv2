import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * Carta (I2): C1 contenido exacto, C2 sin precio no se inventa, C3 restricción de
 * día, C4 sin JavaScript, C5 datos estructurados de menú.
 *
 * Lo que se testea acá es clase «caro» (B7): un precio mal publicado es un
 * compromiso comercial, y un precio mal declarado en el JSON-LD es el que un
 * asistente cita. El copy y la composición no se testean: se miran.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => readFileSync(path.join(raiz, rel), 'utf8');

const carta = JSON.parse(leer('src/data/carta.json'));
const html = leer('dist/carta/index.html');

const items = carta.categorias.flatMap((categoria) => categoria.items);
const conPrecio = items.filter((item) => item.precio !== undefined);
const sinPrecio = items.filter((item) => item.precio === undefined);
const formato = new Intl.NumberFormat('es-CO');
const esperado = (item) => `$${formato.format(item.precio)}`;

test('C1 · la carta publica los 75 ítems de la fuente, ni uno más ni uno menos', () => {
  assert.equal(carta.categorias.length, 12, `la fuente declara ${carta.categorias.length} categorías`);
  assert.equal(items.length, 75, `la fuente declara ${items.length} ítems`);
  assert.equal(conPrecio.length, 73, `${conPrecio.length} ítems con precio, se esperan 73`);

  assert.equal(
    (html.match(/class="item"/g) ?? []).length,
    items.length,
    'el build publica otro número de ítems que la fuente',
  );
  assert.equal(
    (html.match(/class="item__precio"/g) ?? []).length,
    conPrecio.length,
    'el build publica otro número de precios que la fuente',
  );
});

test('C1 · cada precio publicado existe en la fuente y no hay un precio que sobre', () => {
  const permitidos = new Set(conPrecio.map(esperado));
  for (const item of conPrecio) {
    assert.ok(
      html.includes(esperado(item)),
      `falta el precio de «${item.nombre}»: se esperaba ${esperado(item)}`,
    );
  }
  // Un precio mal transcrito aparecería acá aunque el nombre esté bien.
  const publicados = new Set(html.match(/\$[\d.]+/g) ?? []);
  for (const publicado of publicados) {
    assert.ok(permitidos.has(publicado), `el build publica ${publicado}, que no está en la fuente`);
  }
});

test('C2 · los ítems sin precio no llevan relleno', () => {
  assert.deepEqual(
    sinPrecio.map((item) => item.nombre).sort(),
    ['Tragos', 'Vinos'],
    'la fuente cambió qué ítems no traen precio',
  );
  for (const item of sinPrecio) {
    assert.ok(html.includes(item.nombre), `falta «${item.nombre}»`);
  }
  for (const relleno of ['precio en el local', 'próximamente', 'a consultar', 'previa consulta', 'consultar precio']) {
    assert.ok(!html.toLowerCase().includes(relleno), `el build usa relleno: «${relleno}»`);
  }
});

test('C3 · sólo los tres platos de fin de semana llevan la leyenda de días', () => {
  const leyenda = 'Viernes, sábados, domingos y lunes festivos';
  assert.equal(
    (html.match(/class="item__solo"/g) ?? []).length,
    3,
    'la leyenda de días no está exactamente en tres platos',
  );
  assert.equal(html.split(leyenda).length - 1, 3, 'la leyenda no aparece tres veces');
  for (const nombre of ['Sancocho de res', 'Mondongo', 'Mojarra frita']) {
    assert.ok(html.includes(nombre), `falta «${nombre}»`);
  }
});

test('C4 · las doce categorías viven en el HTML entregado, sin JavaScript', () => {
  assert.equal((html.match(/<h2 id="titulo-/g) ?? []).length, 12, 'faltan encabezados de categoría');
  const anclas = new Set(html.match(/href="#[a-z-]+"/g) ?? []);
  for (const categoria of carta.categorias) {
    assert.ok(anclas.has(`href="#${categoria.id}"`), `el índice no enlaza «${categoria.id}»`);
  }
  assert.ok(!/<script>[\s\S]*document\.querySelector/.test(html), 'la carta depende de JavaScript para pintarse');
});

test('C5 · el JSON-LD de menú declara 12 secciones y 73 precios en COP', () => {
  const bloque = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html);
  assert.ok(bloque, 'falta el JSON-LD de la carta');
  const datos = JSON.parse(bloque[1]);

  assert.equal(datos['@type'], 'Menu');
  assert.equal(datos.hasMenuSection.length, 12, 'el menú no declara doce secciones');

  const declarados = datos.hasMenuSection.flatMap((seccion) => seccion.hasMenuItem);
  assert.equal(declarados.length, 75, 'el menú no declara los 75 ítems');
  const conOferta = declarados.filter((item) => item.offers !== undefined);
  assert.equal(conOferta.length, 73, 'el menú no declara 73 precios');
  for (const item of conOferta) {
    assert.equal(item.offers.priceCurrency, 'COP', `«${item.name}» no declara pesos`);
    assert.match(item.offers.price, /^\d+$/, `«${item.name}» publica un precio no numérico`);
  }
  const tomahawk = declarados.find((item) => item.name === 'Tomahawk');
  assert.equal(tomahawk?.offers?.price, '155000', 'el precio del Tomahawk en el JSON-LD no es el de la fuente');
});
