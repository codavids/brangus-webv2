import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  PAGINAS,
  RUTAS_EXCLUIDAS,
  paginasDisponibles,
  rutaDeArchivo,
  rutaNormalizada,
} from '../src/lib/rutas.ts';

/**
 * Navegación de las seis rutas y lista única de excluidas (N1, N3).
 *
 * Lo que se prueba es lo que un usuario nota cuando falla y nadie mira: un
 * enlace a una página que el build no generó, una página que se enlaza a sí
 * misma, una navegación que depende de JavaScript o una ruta que quedó
 * declarada como «excluida» después de publicarse. Todo se lee sobre `dist/`,
 * es decir sobre el HTML que se entrega.
 *
 * La prueba es de doble sentido y por eso sirve en T1 y en T2–T6: si una página
 * existe en el build, su enlace está; si no existe, no está. No se codifica la
 * lista de páginas generadas: se descubre.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');

/** Rutas canónicas de N1, en el orden en que se publican. */
const RUTAS = ['/', '/carta', '/reservas', '/eventos', '/contacto', '/preguntas-frecuentes'];
const ETIQUETAS = ['Inicio', 'Carta', 'Reservas', 'Eventos', 'Contacto', 'Preguntas'];

/** Páginas que el build emitió: `{ archivo, ruta }`, sin las de error. */
function paginasDelBuild() {
  assert.ok(existsSync(ruta('dist/index.html')), 'falta dist/index.html: corré `npm run build`');
  return readdirSync(ruta('dist'), { recursive: true })
    .map((entrada) => String(entrada).split(path.sep).join('/'))
    .filter((rel) => rel.endsWith('.html'))
    .filter((rel) => !/(?:^|\/)(?:404|500)\.html$/.test(rel))
    .map((rel) => ({
      archivo: `dist/${rel}`,
      ruta: rel === 'index.html' ? '/' : rutaNormalizada(`/${rel.replace(/index\.html$/, '')}`),
    }));
}

/** Resuelve una ruta del sitio al archivo emitido, o `null`. */
function archivoDeRuta(rutaDelSitio) {
  const limpia = rutaNormalizada(rutaDelSitio).replace(/^\//, '');
  if (limpia === '') return existsSync(ruta('dist/index.html')) ? 'dist/index.html' : null;
  for (const candidato of [`dist/${limpia}`, `dist/${limpia}/index.html`, `dist/${limpia}.html`]) {
    if (existsSync(ruta(candidato))) return candidato;
  }
  return null;
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

function textoVisible(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Contenido del `<nav>` con ese nombre accesible: la navegación es un landmark. */
function navegacion(html, etiqueta) {
  const encontrado = new RegExp(`<nav\\b[^>]*aria-label="${etiqueta}"[^>]*>([\\s\\S]*?)</nav>`, 'i').exec(html);
  assert.ok(encontrado, `no hay <nav aria-label="${etiqueta}"> en el documento`);
  return encontrado[1];
}

/** Anclas de un fragmento con su `href` y su texto visible. */
function anclas(fragmento) {
  return [...fragmento.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, atributos, interior]) => ({
    atributos,
    href: atributo(atributos, 'href'),
    texto: textoVisible(interior),
  }));
}

/** Escapa un texto para usarlo dentro de una expresión regular. */
const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('N1 · la lista central publica las seis rutas en el orden de la navegación', () => {
  assert.deepEqual(PAGINAS.map((pagina) => pagina.ruta), RUTAS);
  assert.deepEqual(PAGINAS.map((pagina) => pagina.etiqueta), ETIQUETAS);
});

test('N1 · la lista central filtra por los archivos que existen, sin tocar el orden', () => {
  assert.equal(rutaDeArchivo('../pages/index.astro'), '/');
  assert.equal(rutaDeArchivo('../pages/carta.astro'), '/carta');
  assert.equal(rutaDeArchivo('../pages/preguntas-frecuentes.astro'), '/preguntas-frecuentes');
  assert.equal(rutaNormalizada('/carta/'), '/carta');
  assert.equal(rutaNormalizada('/'), '/');
  assert.equal(rutaNormalizada('/carta?x=1#y'), '/carta');

  // Doble sentido de B1: con dos archivos hay dos rutas; con los seis, las seis.
  assert.deepEqual(
    paginasDisponibles(['../pages/index.astro', '../pages/carta.astro']).map((pagina) => pagina.ruta),
    ['/', '/carta'],
  );
  assert.deepEqual(
    paginasDisponibles([
      '../pages/preguntas-frecuentes.astro',
      '../pages/index.astro',
      '../pages/eventos.astro',
      '../pages/carta.astro',
      '../pages/contacto.astro',
      '../pages/reservas.astro',
    ]).map((pagina) => pagina.ruta),
    RUTAS,
  );
  // Una página fuera de la lista canónica (un 404) no entra en la navegación.
  assert.deepEqual(paginasDisponibles(['../pages/index.astro', '../pages/404.astro']).map((pagina) => pagina.ruta), ['/']);
});

test('N1 · la cabecera enlaza cada ruta generada una vez, en el orden canónico', () => {
  const generadas = new Set(paginasDelBuild().map((pagina) => pagina.ruta));
  const disponibles = PAGINAS.filter((pagina) => generadas.has(pagina.ruta));

  for (const pagina of paginasDelBuild()) {
    const html = leer(pagina.archivo);
    const actual = rutaNormalizada(pagina.ruta);
    const esperados = disponibles.filter((enlace) => enlace.ruta !== actual).map((enlace) => enlace.ruta);
    const destinos = anclas(navegacion(html, 'Principal'))
      .map(({ href }) => href)
      .filter((href) => href !== null && href.startsWith('/'));
    assert.deepEqual(
      destinos,
      esperados,
      `${pagina.archivo}: la navegación primaria enlaza ${destinos.join(' · ')}; se esperaba ${esperados.join(' · ')}`,
    );
  }
});

test('N1 · la página actual se muestra en la navegación sin enlazarse a sí misma', () => {
  for (const pagina of paginasDelBuild()) {
    const html = leer(pagina.archivo);
    const actual = rutaNormalizada(pagina.ruta);
    const definida = PAGINAS.find((candidata) => candidata.ruta === actual);
    assert.ok(definida, `la página ${pagina.archivo} no está en la lista central de rutas`);

    const nav = navegacion(html, 'Principal');
    const hrefs = anclas(nav).map(({ href }) => href);
    assert.equal(hrefs.includes(actual), false, `${pagina.archivo}: la navegación primaria se enlaza a sí misma (${actual})`);
    assert.match(
      nav,
      new RegExp(`<[^>]*aria-current="page"[^>]*>\\s*${escapar(definida.etiqueta)}`, 'i'),
      `${pagina.archivo}: la página actual no se muestra marcada con «${definida.etiqueta}»`,
    );
  }
});

test('N1 · la navegación primaria es HTML puro y se recorre con teclado', () => {
  for (const pagina of paginasDelBuild()) {
    const nav = navegacion(leer(pagina.archivo), 'Principal');
    assert.doesNotMatch(nav, /<button\b|<script\b|role="(?:button|menu|menuitem)"|tabindex=/i, `${pagina.archivo}: la navegación simula controles que necesitan JavaScript`);
    for (const { atributos, href, texto } of anclas(nav)) {
      assert.ok(href !== null && href.startsWith('/'), `${pagina.archivo}: un enlace de la navegación no apunta a una ruta del sitio`);
      assert.doesNotMatch(atributos, /\son[a-z]+=/i, `${pagina.archivo}: un enlace de la navegación depende de un manejador de JavaScript`);
      assert.notEqual(texto, '', `${pagina.archivo}: el enlace ${href} no tiene nombre accesible`);
    }
  }
  const fuente = leer('src/components/Cabecera.astro').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(fuente, /<script\b/, 'la cabecera compartida no necesita JavaScript');
  assert.doesNotMatch(fuente, /client:/, 'la cabecera compartida no se hidrata');
});

test('N1 · ninguna página enlaza una ruta que el build no generó', () => {
  const generadas = new Set(paginasDelBuild().map((pagina) => pagina.ruta));
  for (const pagina of paginasDelBuild()) {
    for (const { href, texto } of anclas(leer(pagina.archivo))) {
      if (href === null || !href.startsWith('/')) continue;
      const destino = rutaNormalizada(href);
      assert.ok(generadas.has(destino), `${pagina.archivo}: el enlace «${texto}» apunta a ${destino}, que no existe en dist/`);
    }
  }
});

test('N1 · ninguna cabecera del sitio lleva un nav de secciones', () => {
  const html = leer('dist/index.html');
  const principal = navegacion(html, 'Principal');

  // N1 revisado: la cabecera es la misma en las seis páginas, así que los saltos
  // a secciones no viven ahí. Los destinos siguen existiendo en el cuerpo.
  assert.doesNotMatch(html, /aria-label="En esta página"/, 'la cabecera del home volvió a tener un nav de secciones');
  assert.ok(principal.length > 0, 'el home no tiene navegación principal');
  for (const id of ['horario', 'el-lugar']) {
    assert.match(html, new RegExp(`id="${id}"`), `el home no publica el destino #${id}`);
    assert.doesNotMatch(principal, new RegExp(`href="#${id}"`), `«${id}» no es una página: no va en la navegación primaria`);
  }
});

test('B3 · cabecera, pie y salto al contenido viven en piezas compartidas', () => {
  const base = leer('src/layouts/Base.astro');
  assert.match(base, /import\s+'\.\.\/styles\/shell\.css'/, 'el layout no carga la hoja del shell');
  assert.match(base, /class="saltar"[^>]*href="#contenido"/, 'el salto al contenido no vive en el layout');
  assert.match(base, /<slot\s*\/>/, 'falta el slot del cuerpo');

  const cabecera = leer('src/components/Cabecera.astro');
  assert.match(cabecera, /\sdata-marca/, 'la cabecera compartida no marca la marca');
  assert.match(cabecera, /aria-label="Principal"/, 'la cabecera compartida no publica la navegación primaria');
  const pie = leer('src/components/Pie.astro');
  assert.match(pie, /<footer class="pie">/, 'el pie compartido no publica el landmark del pie');

  for (const archivo of ['src/pages/index.astro', 'src/pages/carta.astro']) {
    const fuente = leer(archivo);
    assert.match(fuente, /<Cabecera\b/, `${archivo} no monta la cabecera compartida`);
    assert.match(fuente, /<Pie\b/, `${archivo} no monta el pie compartido`);
    assert.doesNotMatch(fuente, /<header class="cabecera"/, `${archivo} rearma la cabecera`);
    assert.doesNotMatch(fuente, /<footer class="pie"/, `${archivo} rearma el pie`);
    assert.doesNotMatch(fuente, /class="saltar"/, `${archivo} repite el salto al contenido del layout`);
  }

  const shell = leer('src/styles/shell.css');
  for (const selector of ['.saltar', '.cabecera', '.pie']) {
    assert.match(shell, new RegExp(`${escapar(selector)}\\s*\\{`), `shell.css no declara ${selector}`);
  }
  assert.doesNotMatch(leer('src/styles/home.css'), /\.cabecera\s*\{/, 'home.css todavía rearma la cabecera');
  assert.doesNotMatch(leer('src/styles/carta.css'), /\.pie\s*\{/, 'carta.css todavía rearma el pie');
});

test('N3 · RUTAS_EXCLUIDAS se define una vez y los consumidores la importan', () => {
  const definiciones = [];
  for (const archivo of [
    'scripts/auditar-home.mjs',
    'tests/reservas.test.mjs',
    'tests/presupuesto.test.mjs',
    'tests/navegacion.test.mjs',
  ]) {
    if (/const\s+RUTAS_EXCLUIDAS\b/.test(leer(archivo))) definiciones.push(archivo);
  }
  for (const archivo of readdirSync(ruta('src'), { recursive: true }).map((entrada) => `src/${String(entrada).split(path.sep).join('/')}`)) {
    if (!/\.(?:ts|astro|mjs|js)$/.test(archivo) || !existsSync(ruta(archivo))) continue;
    if (/const\s+RUTAS_EXCLUIDAS\b/.test(leer(archivo))) definiciones.push(archivo);
  }
  assert.deepEqual(definiciones, ['src/lib/rutas.ts'], `RUTAS_EXCLUIDAS se define en ${definiciones.join(', ')}`);

  for (const archivo of ['scripts/auditar-home.mjs', 'tests/reservas.test.mjs']) {
    assert.match(
      leer(archivo),
      /import\s*\{[^}]*RUTAS_EXCLUIDAS[^}]*\}\s*from\s*'[^']*rutas\.ts'/,
      `${archivo} no importa RUTAS_EXCLUIDAS de la lista única`,
    );
  }
});

test('N3 · la lista de excluidas sólo tiene rutas que nunca se entregan', () => {
  const canonicas = new Set(PAGINAS.map((pagina) => pagina.ruta));
  for (const excluida of RUTAS_EXCLUIDAS) {
    assert.equal(canonicas.has(excluida), false, `${excluida} es una ruta publicada y no puede estar en RUTAS_EXCLUIDAS`);
    assert.equal(archivoDeRuta(excluida), null, `${excluida} dice estar excluida pero el build la emitió`);
  }
  assert.ok(RUTAS_EXCLUIDAS.includes('/el-lugar'), '«/el-lugar» quedó reemplazada por «/eventos»: tiene que seguir excluida');

  // Toda página emitida sale de la lista canónica: una ruta nueva no puede
  // quedar afuera del orden de N1 sin que este test lo diga.
  for (const pagina of paginasDelBuild()) {
    assert.ok(RUTAS.includes(pagina.ruta), `la página ${pagina.ruta} no está en la lista central de rutas`);
  }
});
