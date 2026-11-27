import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * Fotos de ambiente del home (S15, S22, S23).
 *
 * S15 pide que cada `<img>` declare `width` y `height` reales y un `alt` en
 * español que describa lo que se ve, y que ninguna foto se presente como un
 * plato. Acá se fija el contrato completo: qué fotos del inventario del cliente
 * entran (y que sean las originales, byte por byte), cómo se sirven (AVIF/WebP
 * responsive con `sizes` atado al layout real) y dónde viven (en el bloque «El
 * lugar», nunca en el primer pantallazo de S23, cuyo presupuesto de imágenes es
 * entonces cero).
 *
 * La correspondencia plato-foto sigue sin confirmar (bloqueo 3): ninguna foto se
 * asocia a un plato ni en el `alt`, ni en un pie, ni en el nombre del archivo.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (rel) => path.join(raiz, rel);
const leer = (rel) => readFileSync(ruta(rel), 'utf8');
const bytes = (rel) => readFileSync(ruta(rel));
const existe = (rel) => existsSync(ruta(rel));

/** Archivos de una carpeta, recursivo y relativo a la raíz del repo. */
function archivos(rel) {
  if (!existe(rel)) return [];
  return readdirSync(ruta(rel), { recursive: true })
    .map((entrada) => path.posix.join(rel, String(entrada).split(path.sep).join('/')))
    .filter((archivo) => statSync(ruta(archivo)).isFile());
}

const inventario = () => JSON.parse(leer('src/assets/fotos/inventario.json')).fotos;

/** Inventario original del cliente (`src/imagenes.json`), si está en el árbol. */
function inventarioDelCliente() {
  return existe('src/imagenes.json') ? JSON.parse(leer('src/imagenes.json')).imagenes_recibidas : null;
}

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

/** Dimensiones reales de un JPEG, leídas de su marcador SOF. */
function dimensionesJpeg(buffer) {
  let i = 2;
  while (i < buffer.length) {
    if (buffer[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marcador = buffer[i + 1];
    const esSof = marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador);
    if (esSof) return { ancho: buffer.readUInt16BE(i + 7), alto: buffer.readUInt16BE(i + 5) };
    i += 2 + buffer.readUInt16BE(i + 2);
  }
  return null;
}

function dist() {
  assert.ok(existe('dist/index.html'), 'falta dist/index.html: corré `npm run build`');
  return leer('dist/index.html');
}

function atributo(atributos, nombre) {
  const encontrado = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(atributos);
  return encontrado === null ? null : encontrado[1].replace(/&amp;/g, '&');
}

/** Fotos publicadas: cada `<figure data-foto>` con sus `<source>` y su `<img>`. */
function fotosDelBuild() {
  return [...dist().matchAll(/<figure\b([^>]*)>([\s\S]*?)<\/figure>/gi)].map(([, attrs, interior]) => {
    const foto = atributo(attrs, 'data-foto');
    assert.ok(foto, 'hay un <figure> sin data-foto en el home');
    const img = /<img\b([^>]*)>/i.exec(interior);
    assert.ok(img, `la foto «${foto}» no tiene <img>`);
    return {
      id: foto,
      atributosDelFigure: attrs,
      fuentes: [...interior.matchAll(/<source\b([^>]*)>/gi)].map(([, fuente]) => fuente),
      img: img[1],
      interior,
    };
  });
}

/** URLs emitidas por `src` y `srcset` de una foto. */
function urlsDeImagen({ fuentes, img }) {
  const urls = [atributo(img, 'src')].filter(Boolean);
  for (const fuente of fuentes) {
    for (const candidato of (atributo(fuente, 'srcset') ?? '').split(',')) {
      const url = candidato.trim().split(/\s+/)[0];
      if (url) urls.push(url);
    }
  }
  return urls;
}

function primerBloque() {
  const bloque = /<section\b[^>]*\sdata-bloque-primario(?=[\s>=])[^>]*>([\s\S]*?)<\/section>/i.exec(dist());
  assert.ok(bloque, 'el home no marca su primer bloque con data-bloque-primario');
  return bloque[0];
}

function bloqueDelLugar() {
  const lugar = /<section\b[^>]*\sdata-lugar(?=[\s>=])[^>]*>([\s\S]*?)<\/section>/i.exec(dist());
  assert.ok(lugar, 'el home no tiene el bloque El lugar');
  return lugar[0];
}

/** Palabras que presentarían una foto como un plato de la carta (S15). */
const PLATO = /hamburgues|\bcarne|\bcarnes|plato|\bcorte|\bcortes|tomahawk|rib\s?eye|churrasco|brangus|pescado|bistec|men[úu]|precio|parrillada/i;

/** Alt esperado de cada foto: describe la escena, nunca un plato. */
const ALT_ESPERADO = [
  'Terraza techada con techo de palma, una mesa larga de madera, sillas verdes y plantas altas.',
  'Terraza de noche bajo techo de palma, con mesas y sillas de madera y guirnaldas de luces cálidas.',
  'Patio al aire libre al atardecer, con guirnaldas de bombillas encendidas entre los árboles.',
];

const RUBRO_IMAGENES = 150 * 1024;

test('S15 · las fotos publicadas son las originales de ambiente del inventario', () => {
  const fotos = inventario();
  assert.equal(fotos.length, 3, `el inventario de fotos declara ${fotos.length}, se esperan tres`);

  const publicadas = archivos('src/assets/fotos').filter((archivo) => /\.(?:jpe?g|png|webp|avif)$/i.test(archivo));
  assert.equal(publicadas.length, fotos.length, `hay ${publicadas.length} fotos en src/assets/fotos y ${fotos.length} en el inventario`);

  const delCliente = inventarioDelCliente();
  for (const foto of fotos) {
    const archivo = `src/assets/fotos/${foto.archivo}`;
    assert.ok(existe(archivo), `falta la foto ${archivo}`);
    assert.equal(sha256(bytes(archivo)), foto.sha256, `${archivo} no es la foto original del cliente`);
    assert.ok(['interior', 'exterior'].includes(foto.categoria), `${archivo} no es una foto de ambiente (categoría «${foto.categoria}»)`);
    assert.doesNotMatch(foto.descripcion, PLATO, `la foto ${archivo} se describe como un plato`);
    assert.doesNotMatch(path.basename(archivo), PLATO, `el archivo ${archivo} lleva nombre de plato`);
    assert.deepEqual(
      { ancho: foto.ancho_px, alto: foto.alto_px },
      dimensionesJpeg(bytes(archivo)),
      `las medidas declaradas de ${archivo} no son las reales del archivo`,
    );

    if (delCliente !== null) {
      const original = delCliente.find((entrada) => entrada.sha256 === foto.sha256);
      assert.ok(original, `${archivo} no coincide con ninguna imagen del inventario del cliente`);
      assert.equal(original.archivo, foto.origen, `${archivo} declara otro origen en el inventario`);
      assert.ok(['interior', 'exterior'].includes(original.categoria), `el inventario clasifica ${foto.origen} como «${original.categoria}»`);
      assert.equal(original.ancho_px, foto.ancho_px, `el ancho declarado de ${foto.origen} no es el del inventario`);
      assert.equal(original.alto_px, foto.alto_px, `el alto declarado de ${foto.origen} no es el del inventario`);
    }
  }
});

test('S15/S23 · las tres fotos viven en «El lugar» y ninguna en el primer pantallazo', () => {
  const fotos = fotosDelBuild();
  assert.equal(fotos.length, 3, `el build publica ${fotos.length} fotos, se esperan tres`);

  assert.doesNotMatch(primerBloque(), /<(?:img|picture)\b/i, 'el primer pantallazo publica una foto: S23 y su presupuesto se miden sin ella');

  const lugar = bloqueDelLugar();
  for (const foto of fotos) {
    assert.ok(lugar.includes(foto.interior), `la foto «${foto.id}» está fuera del bloque El lugar`);
  }
  assert.equal(lugar.match(/<figcaption\b/gi), null, 'un pie de foto podría asociar la imagen a un plato sin confirmarlo');
});

test('S15 · cada img declara width y height reales de su archivo', () => {
  const porArchivo = new Map(inventario().map((foto) => [foto.archivo.replace(/\.[a-z]+$/i, ''), foto]));
  for (const foto of fotosDelBuild()) {
    const ancho = Number(atributo(foto.img, 'width'));
    const alto = Number(atributo(foto.img, 'height'));
    assert.ok(Number.isInteger(ancho) && ancho > 0, `la foto «${foto.id}» no declara un width válido`);
    assert.ok(Number.isInteger(alto) && alto > 0, `la foto «${foto.id}» no declara un height válido`);

    const declarada = porArchivo.get(foto.id);
    assert.ok(declarada, `data-foto="${foto.id}" no corresponde a ninguna foto del inventario`);
    assert.deepEqual({ ancho, alto }, { ancho: declarada.ancho_px, alto: declarada.alto_px }, `«${foto.id}» no usa las medidas reales de la foto`);

    const archivo = atributo(foto.img, 'src').replace(/^\//, 'dist/');
    assert.ok(existe(archivo), `falta el archivo de respaldo ${archivo}`);
    assert.deepEqual({ ancho, alto }, dimensionesJpeg(bytes(archivo)), `el width/height de «${foto.id}» no coincide con ${archivo}`);
  }
});

test('S15 · cada foto trae alt en español que describe la escena y no un plato', () => {
  const alt = fotosDelBuild().map((foto) => atributo(foto.img, 'alt'));
  for (const esperado of ALT_ESPERADO) {
    assert.equal(alt.filter((texto) => texto === esperado).length, 1, `falta el alt «${esperado}»`);
  }
  for (const texto of alt) {
    assert.ok(texto.length > 30, `el alt «${texto}» no describe la escena`);
    assert.doesNotMatch(texto, PLATO, `el alt «${texto}» relaciona la foto con un plato`);
    assert.doesNotMatch(texto, /\b(?:the|and|with|terrace|table|lights)\b/i, `el alt «${texto}» no está en español`);
    assert.match(texto, /[áéíóúñ]|\b(?:de|con)\b/i, `el alt «${texto}» no está en español`);
  }
  assert.equal(new Set(alt).size, alt.length, 'hay dos fotos con el mismo alt');
});

test('S22 · las fotos se sirven AVIF y WebP responsive y caben en el rubro', () => {
  const fotos = fotosDelBuild();
  const hoja = leer('src/styles/fotos.css');
  const cortesDeLaHoja = [...hoja.matchAll(/\(min-width:\s*([\d.]+rem)\)/g)].map(([, valor]) => valor);
  assert.ok(cortesDeLaHoja.length >= 2, 'fotos.css no declara los cortes de la rejilla');

  for (const foto of fotos) {
    const tipos = foto.fuentes.map((fuente) => atributo(fuente, 'type'));
    assert.ok(tipos.includes('image/avif'), `«${foto.id}» no se sirve en AVIF: ${tipos}`);
    assert.ok(tipos.includes('image/webp'), `«${foto.id}» no se sirve en WebP: ${tipos}`);

    const sizes = atributo(foto.img, 'sizes');
    assert.ok(sizes, `«${foto.id}» no declara sizes`);
    const cortesDeSizes = [...sizes.matchAll(/\(min-width:\s*([\d.]+rem)\)/g)].map(([, valor]) => valor);
    for (const corte of cortesDeLaHoja) {
      assert.ok(cortesDeSizes.includes(corte), `sizes «${sizes}» no sigue el corte (min-width: ${corte}) de fotos.css`);
    }

    for (const fuente of foto.fuentes) {
      const candidatos = (atributo(fuente, 'srcset') ?? '').split(',').filter(Boolean);
      assert.ok(candidatos.length >= 3, `la fuente ${atributo(fuente, 'type')} de «${foto.id}» ofrece ${candidatos.length} anchos`);
    }

    assert.equal(atributo(foto.img, 'loading'), 'lazy', `«${foto.id}» está bajo el pliegue y se carga con prioridad alta`);
    assert.equal(atributo(foto.img, 'decoding'), 'async', `«${foto.id}» no decodifica de forma asíncrona`);

    for (const url of urlsDeImagen(foto)) {
      const archivo = url.replace(/^\//, 'dist/');
      assert.ok(existe(archivo), `falta el archivo emitido ${archivo}`);
      const tamano = statSync(ruta(archivo)).size;
      assert.ok(tamano > 0, `${archivo} está vacío`);
      assert.ok(tamano <= RUBRO_IMAGENES, `${archivo} pesa ${tamano} B y agota por sí solo el rubro de imágenes`);
    }
  }
});

test('S13 · la hoja de fotos no agrega movimiento ni colores literales', () => {
  const hoja = leer('src/styles/fotos.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const prohibido of [/@keyframes/i, /\banimation\s*:/i, /\btransition\s*:/i, /\btransform\s*:/i]) {
    assert.doesNotMatch(hoja, prohibido, `fotos.css agrega movimiento fuera de alcance: ${prohibido}`);
  }
  assert.doesNotMatch(hoja, /#[0-9a-fA-F]{3,8}\b/, 'fotos.css escribe un color literal');
  assert.match(hoja, /var\(--espacio-/, 'fotos.css no usa los tokens de espacio');
});
