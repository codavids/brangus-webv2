import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * Fotos del home: la portada del primer bloque (S24) y las tres fotos de
 * ambiente de «El lugar» (S15, S22, S23).
 *
 * S24 pide **una** foto de producto en el primer bloque, derivada del material
 * del cliente con una caja de recorte declarada en `inventario.json`, servida en
 * AVIF y WebP con `srcset` y `sizes="100vw"`, `loading="eager"` y
 * `fetchpriority="high"`, con `width`/`height` reales, y con el mayor candidato
 * emitido —respaldo incluido— por debajo de 150 KB. S15 exige además que cada
 * `<img>` declare las medidas reales de su archivo y un `alt` en español que
 * describa lo que se ve, sin presentar la foto como un plato de la carta: la
 * correspondencia plato-foto sigue sin confirmar (bloqueo 3).
 *
 * Las tres fotos de ambiente siguen siendo los originales del cliente, byte por
 * byte, y siguen diferidas en «El lugar»; ninguna sube al primer pantallazo. Por
 * eso este test fija dos contratos distintos: el de la portada (recorte
 * declarado, procedencia, prioridad) y el de las fotos de ambiente (originales,
 * diferidas).
 *
 * El presupuesto de imágenes de S22 se mide sobre el archivo que el navegador
 * pide, nunca sobre la suma de todos los candidatos: acá se compara el mayor
 * candidato de la portada y no se suma nada.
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

const inventarioCompleto = () => JSON.parse(leer('src/assets/fotos/inventario.json'));

const inventario = () => {
  const datos = inventarioCompleto();
  assert.ok(Array.isArray(datos.fotos), 'el inventario de fotos no declara la lista `fotos`');
  return datos.fotos;
};

/** Portada del primer bloque (S24): entrada propia del inventario. */
function portada() {
  const entrada = inventarioCompleto().portada;
  assert.ok(entrada, 'el inventario no declara la foto de portada (S24)');
  return entrada;
}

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

/** Fotos de ambiente publicadas: cada `<figure data-foto>` con sus `<source>` y su `<img>`. */
function fotosDelBuild() {
  return [...dist().matchAll(/<figure\b([^>]*\bdata-foto="[^"]*"[^>]*)>([\s\S]*?)<\/figure>/gi)].map(([, attrs, interior]) => {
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

/** URLs emitidas por `src` y `srcset` de las fuentes de una foto de ambiente. */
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

/** Portada publicada en el primer bloque: `<figure data-portada>` con sus fuentes y su `<img>`. */
function portadaDelBuild() {
  const bloque = primerBloque();
  const figura = /<figure\b([^>]*)\sdata-portada(?=[\s>=])([^>]*)>([\s\S]*?)<\/figure>/i.exec(bloque);
  assert.ok(figura, 'el primer bloque no publica la foto de portada (falta <figure data-portada>)');
  const interior = figura[3];
  const img = /<img\b([^>]*)>/i.exec(interior);
  assert.ok(img, 'la portada no tiene <img>');
  return {
    figura: figura[0],
    interior,
    fuentes: [...interior.matchAll(/<source\b([^>]*)>/gi)].map(([, fuente]) => fuente),
    img: img[1],
  };
}

/** Pares URL + ancho declarado de un `srcset`. */
function candidatosConAncho(srcset) {
  return (srcset ?? '')
    .split(',')
    .map((candidato) => candidato.trim())
    .filter(Boolean)
    .map((candidato) => {
      const [url, descriptor = ''] = candidato.split(/\s+/);
      return { url, ancho: Number(descriptor.replace(/w$/, '')) };
    });
}

/** Todas las URLs emitidas por la portada: fuentes, `srcset` del `<img>` y respaldo. */
function urlsDePortada({ fuentes, img }) {
  const urls = [atributo(img, 'src')].filter(Boolean);
  for (const candidato of candidatosConAncho(atributo(img, 'srcset'))) urls.push(candidato.url);
  for (const fuente of fuentes) {
    for (const candidato of candidatosConAncho(atributo(fuente, 'srcset'))) urls.push(candidato.url);
  }
  return urls;
}

/** Bytes en disco del archivo emitido que nombra una URL del build. */
function bytesDeUrl(url) {
  const archivo = url.replace(/^\//, 'dist/');
  assert.ok(existe(archivo), `falta el archivo emitido ${archivo}`);
  return statSync(ruta(archivo)).size;
}

function bloqueDelLugar() {
  const lugar = /<section\b[^>]*\sdata-lugar(?=[\s>=])[^>]*>([\s\S]*?)<\/section>/i.exec(dist());
  assert.ok(lugar, 'el home no tiene el bloque El lugar');
  return lugar[0];
}

/** Palabras que presentarían una foto de ambiente como comida (S15). */
// «carne» o «corte» describen lo que se ve; no atribuyen un plato de la carta.
// Lo que S15 prohíbe es nombrar un plato del menú, no describir la comida.
const PLATO = /hamburgues|\bplato|tomahawk|rib\s?eye|churrasco|brangus|pescado|bistec|men[úu]|precio|parrillada/i;

/** Nombres de platos de la carta: una foto no se presenta como uno de ellos (S15, S24). */
const PLATO_DE_LA_CARTA = /tomahawk|rib\s?eye|churrasco|hamburguesa\s+brangus|\bbrangus\b|parrillada|picada|punta\s+de\s+anca|bistec|salm[oó]n|precio|carta/i;

/** Alt esperado de cada foto de ambiente: describe la escena, nunca un plato. */
const ALT_ESPERADO = [
  'Terraza techada con techo de palma, una mesa larga de madera, sillas verdes y plantas altas.',
  'Terraza de noche bajo techo de palma, con mesas y sillas de madera y guirnaldas de luces cálidas.',
  'Patio al aire libre al atardecer, con guirnaldas de bombillas encendidas entre los árboles.',
];

const RUBRO_IMAGENES = 150 * 1024;

test('S15 · las fotos son las originales del cliente y cada una declara su uso', () => {
  const fotos = inventario();
  const ambiente = fotos.filter((foto) => ['interior', 'exterior'].includes(foto.categoria));
  const dePlato = fotos.filter((foto) => foto.categoria === 'plato');
  assert.equal(ambiente.length, 3, `el inventario declara ${ambiente.length} fotos de ambiente, se esperan tres`);
  assert.equal(dePlato.length, 9, `el inventario declara ${dePlato.length} fotos atribuidas a un plato, se esperan nueve`);
  const relleno = fotos.filter((foto) => foto.categoria === 'cocina');
  assert.equal(relleno.length, 1, `el inventario declara ${relleno.length} fotos de relleno, se espera una`);

  const declaradas = [...fotos.map((foto) => foto.archivo), portada().archivo].map((archivo) => path.posix.basename(archivo)).sort();
  const publicadas = archivos('src/assets/fotos')
    .filter((archivo) => /\.(?:jpe?g|png|webp|avif)$/i.test(archivo))
    .map((archivo) => path.posix.basename(archivo))
    .sort();
  assert.deepEqual(publicadas, declaradas, 'src/assets/fotos guarda archivos que el inventario no declara (o al revés)');

  // Sin el inventario del cliente no hay procedencia verificable: se falla, no se
  // salta en silencio. Un check que se apaga solo es peor que uno que falla.
  const delCliente = inventarioDelCliente();
  assert.ok(delCliente, 'falta src/imagenes.json: sin el inventario del cliente no se puede verificar la procedencia');

  const platosDeLaCarta = new Set(
    JSON.parse(leer('src/data/carta.json')).categorias.flatMap((categoria) => categoria.items.map((item) => item.nombre)),
  );

  for (const foto of fotos) {
    const archivo = `src/assets/fotos/${foto.archivo}`;
    assert.ok(existe(archivo), `falta la foto ${archivo}`);
    assert.equal(sha256(bytes(archivo)), foto.sha256, `${archivo} no coincide con el sha256 declarado`);
    assert.ok(
      ['interior', 'exterior', 'plato', 'cocina'].includes(foto.categoria),
      `categoría no admitida en ${archivo}: «${foto.categoria}»`,
    );
    assert.deepEqual(
      { ancho: foto.ancho_px, alto: foto.alto_px },
      dimensionesJpeg(bytes(archivo)),
      `las medidas declaradas de ${archivo} no son las reales del archivo`,
    );

    // Sólo las fotos que el restaurante nombró pueden presentarse como un plato
    // (docs/fotos-por-plato.md). El resto no puede nombrar ninguno, ni en el
    // texto ni en el nombre del archivo.
    if (foto.plato !== undefined) {
      assert.ok(
        platosDeLaCarta.has(foto.plato),
        `«${foto.plato}» no es un plato de la carta: el nombre de la foto no puede inventarlo`,
      );
    } else {
      assert.doesNotMatch(foto.descripcion, PLATO, `la foto ${archivo} se describe como un plato`);
      assert.doesNotMatch(path.basename(archivo), PLATO, `el archivo ${archivo} lleva nombre de plato`);
    }

    const original = delCliente.find((entrada) => entrada.sha256 === foto.sha256);
    assert.ok(original, `${archivo} no coincide con ninguna imagen del inventario del cliente`);
    assert.equal(original.archivo, foto.origen, `${archivo} declara otro origen en el inventario`);
  }
});

test('S24 · la portada se deriva del material del cliente con la caja de recorte declarada', () => {
  const entrada = portada();
  const recorte = entrada.recorte;
  assert.ok(recorte, 'la portada no declara su caja de recorte');
  // Caja acordada para la única toma de producto del cliente que sirve de
  // portada: (86, 543) → (1066, 1131), es decir 980 × 588 px.
  assert.deepEqual(
    { x: recorte.x, y: recorte.y, ancho: recorte.ancho, alto: recorte.alto },
    { x: 86, y: 543, ancho: 980, alto: 588 },
    'la portada no usa la caja de recorte declarada en el inventario',
  );

  const origen = `src/${entrada.origen}`;
  assert.deepEqual(
    { ancho: entrada.origen_ancho_px, alto: entrada.origen_alto_px },
    { ancho: 1066, alto: 1600 },
    'la portada no declara las medidas del material del que sale',
  );
  assert.ok(recorte.x + recorte.ancho <= entrada.origen_ancho_px, 'la caja de recorte se sale del ancho del original');
  assert.ok(recorte.y + recorte.alto <= entrada.origen_alto_px, 'la caja de recorte se sale del alto del original');

  // El material original del cliente no se commitea: cuando está en el árbol se
  // verifica byte por byte; cuando no, la procedencia queda fijada por el sha256
  // declarado en el inventario y por el inventario de `src/imagenes.json`.
  if (existe(origen)) {
    assert.equal(sha256(bytes(origen)), entrada.origen_sha256, `${origen} no es la imagen que declara el inventario de la portada`);
    assert.deepEqual(
      dimensionesJpeg(bytes(origen)),
      { ancho: entrada.origen_ancho_px, alto: entrada.origen_alto_px },
      `las medidas declaradas del material de ${origen} no son las reales`,
    );
  }

  const archivo = `src/assets/fotos/${entrada.archivo}`;
  assert.ok(existe(archivo), `falta la portada ${archivo}`);
  assert.equal(sha256(bytes(archivo)), entrada.sha256, `${archivo} no es la portada que declara el inventario`);
  assert.deepEqual(
    { ancho: entrada.ancho_px, alto: entrada.alto_px },
    { ancho: recorte.ancho, alto: recorte.alto },
    'las medidas de la portada no son las de su caja de recorte',
  );
  assert.deepEqual(dimensionesJpeg(bytes(archivo)), { ancho: recorte.ancho, alto: recorte.alto }, `${archivo} no mide lo que declara`);
  assert.match(entrada.atribucion ?? '', /cliente/i, 'la portada no registra su procedencia en el inventario');

  const delCliente = inventarioDelCliente();
  if (delCliente !== null) {
    const fuente = delCliente.find((imagen) => imagen.sha256 === entrada.origen_sha256);
    assert.ok(fuente, `${origen} no coincide con ninguna imagen del inventario del cliente`);
    assert.equal(fuente.archivo, entrada.origen, `${archivo} declara otro origen en el inventario del cliente`);
  }
});

test('S15/S23 · «El lugar» conserva sus tres fotos y la portada es la única del primer bloque', () => {
  const bloque = primerBloque();
  assert.equal((bloque.match(/<figure\b/gi) ?? []).length, 1, 'el primer bloque publica más de una foto');
  assert.ok(portadaDelBuild(), 'el primer bloque no publica la foto de portada');
  assert.doesNotMatch(bloque, /<figure\b[^>]*\bdata-foto="/, 'la portada se ata al inventario de fotos de ambiente');

  const fotos = fotosDelBuild();
  assert.equal(fotos.length, 3, `el build publica ${fotos.length} fotos de ambiente, se esperan tres`);

  const lugar = bloqueDelLugar();
  for (const foto of fotos) {
    assert.ok(lugar.includes(foto.interior), `la foto «${foto.id}» está fuera del bloque El lugar`);
    assert.equal(atributo(foto.img, 'loading'), 'lazy', `«${foto.id}» sube al primer pantallazo: se espera loading="lazy"`);
  }
  assert.equal(lugar.match(/<figcaption\b/gi), null, 'un pie de foto podría asociar la imagen a un plato sin confirmarlo');
});

test('S24 · la portada se sirve en AVIF y WebP, eager y con prioridad alta', () => {
  const entrada = portada();
  const publicada = portadaDelBuild();

  const tipos = publicada.fuentes.map((fuente) => atributo(fuente, 'type'));
  assert.ok(tipos.includes('image/avif'), `la portada no se sirve en AVIF: ${tipos}`);
  assert.ok(tipos.includes('image/webp'), `la portada no se sirve en WebP: ${tipos}`);

  assert.equal(atributo(publicada.img, 'sizes'), '100vw', 'la portada no declara sizes="100vw"');
  assert.equal(atributo(publicada.img, 'loading'), 'eager', 'la portada no se carga con loading="eager"');
  assert.equal(atributo(publicada.img, 'fetchpriority'), 'high', 'la portada no declara fetchpriority="high"');
  assert.doesNotMatch(publicada.interior, /loading="lazy"/i, 'la portada está diferida y es el LCP del primer bloque');

  for (const fuente of publicada.fuentes) {
    const candidatos = candidatosConAncho(atributo(fuente, 'srcset'));
    assert.ok(candidatos.length >= 2, `la fuente ${atributo(fuente, 'type')} de la portada ofrece ${candidatos.length} anchos`);
    for (const candidato of candidatos) {
      assert.ok(Number.isInteger(candidato.ancho) && candidato.ancho > 0, `la fuente ${atributo(fuente, 'type')} no declara anchos en «w»: ${atributo(fuente, 'srcset')}`);
      assert.ok(candidato.ancho <= entrada.ancho_px, `la portada ofrece ${candidato.ancho}w y su recorte mide ${entrada.ancho_px} px: se estaría agrandando`);
    }
  }

  const ancho = Number(atributo(publicada.img, 'width'));
  const alto = Number(atributo(publicada.img, 'height'));
  assert.deepEqual({ ancho, alto }, { ancho: entrada.ancho_px, alto: entrada.alto_px }, 'la portada no declara las medidas reales de su recorte');

  const respaldo = atributo(publicada.img, 'src');
  assert.ok(respaldo, 'la portada no emite un respaldo para navegadores sin AVIF ni WebP');
  assert.deepEqual({ ancho, alto }, dimensionesJpeg(bytes(respaldo.replace(/^\//, 'dist/'))), `las medidas de la portada no coinciden con su respaldo ${respaldo}`);
});

test('S24 · el mayor candidato emitido de la portada, respaldo incluido, cabe en el rubro', () => {
  const urls = [...new Set(urlsDePortada(portadaDelBuild()))];
  assert.ok(urls.length >= 3, `la portada emite ${urls.length} archivos (AVIF, WebP y respaldo)`);

  const tamano = urls.map((url) => ({ url, bytes: bytesDeUrl(url) }));
  for (const { url, bytes: peso } of tamano) {
    assert.ok(peso > 0, `${url} está vacío`);
  }

  // S22 acota el archivo que el navegador pide, nunca la suma de candidatos.
  const mayor = tamano.reduce((maximo, candidato) => (candidato.bytes > maximo.bytes ? candidato : maximo));
  assert.ok(mayor.bytes <= RUBRO_IMAGENES, `el mayor candidato de la portada pesa ${mayor.bytes} B (> ${RUBRO_IMAGENES} B): ${mayor.url}`);
});

test('S15 · cada img declara width y height reales de su archivo', () => {
  const porArchivo = new Map(
    [...inventario(), portada()].map((foto) => [foto.archivo.replace(/\.[a-z]+$/i, ''), foto]),
  );

  const publicadas = [
    ...fotosDelBuild().map((foto) => ({ id: foto.id, img: foto.img })),
    { id: portada().archivo.replace(/\.[a-z]+$/i, ''), img: portadaDelBuild().img },
  ];

  for (const foto of publicadas) {
    const ancho = Number(atributo(foto.img, 'width'));
    const alto = Number(atributo(foto.img, 'height'));
    assert.ok(Number.isInteger(ancho) && ancho > 0, `la foto «${foto.id}» no declara un width válido`);
    assert.ok(Number.isInteger(alto) && alto > 0, `la foto «${foto.id}» no declara un height válido`);

    const declarada = porArchivo.get(foto.id);
    assert.ok(declarada, `${foto.id} no corresponde a ninguna foto del inventario`);
    assert.deepEqual({ ancho, alto }, { ancho: declarada.ancho_px, alto: declarada.alto_px }, `«${foto.id}» no usa las medidas reales de la foto`);

    const archivo = atributo(foto.img, 'src').replace(/^\//, 'dist/');
    assert.ok(existe(archivo), `falta el archivo de respaldo ${archivo}`);
    assert.deepEqual({ ancho, alto }, dimensionesJpeg(bytes(archivo)), `el width/height de «${foto.id}» no coincide con ${archivo}`);
  }
});

test('S15 · cada foto trae alt en español que describe la escena y no nombra un plato', () => {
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

  const altPortada = atributo(portadaDelBuild().img, 'alt');
  assert.ok(altPortada, 'la portada no declara alt');
  assert.ok(altPortada.length > 30, `el alt «${altPortada}» no describe lo que se ve`);
  assert.doesNotMatch(altPortada, PLATO_DE_LA_CARTA, `el alt «${altPortada}» nombra un plato de la carta`);
  assert.match(altPortada, /[áéíóúñ]|\b(?:de|con)\b/i, `el alt «${altPortada}» no está en español`);
});

test('S22 · las fotos de ambiente se sirven AVIF y WebP responsive y caben en el rubro', () => {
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
