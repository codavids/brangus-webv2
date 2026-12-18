/**
 * Paquete para un modelo de UI.
 *
 * Arma un ZIP con lo mínimo que un modelo de diseño necesita para proponer la
 * interfaz sin adivinar: el brief, el contenido congelado, los tokens, dos
 * páginas de referencia ya renderizadas y las fotos de plato autorizadas.
 *
 * No incluye el repositorio. Un modelo de diseño con el proyecto entero tiende a
 * reescribirlo en su stack; con esta carpeta sólo puede proponer forma sobre
 * contenido que ya existe.
 *
 * Uso: `npm run paquete-ui`  →  `paquete-ui.zip` en la raíz (ignorado por git).
 */
import { existsSync, mkdirSync, rmSync, cpSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const salida = path.join(raiz, 'paquete-ui');
const zip = path.join(raiz, 'paquete-ui.zip');

const ARCHIVOS = [
  ['docs/brief-para-modelo-ui.md', 'LEEME-BRIEF.md'],
  ['docs/fotos-por-plato.md', 'fotos-por-plato.md'],
  ['src/data/restaurante.json', 'contenido/restaurante.json'],
  ['src/data/carta.json', 'contenido/carta.json'],
  ['src/styles/tokens.css', 'contenido/tokens.css'],
];

const PAGINAS = [
  ['dist/index.html', 'referencia/inicio.html'],
  ['dist/carta/index.html', 'referencia/carta.html'],
];

const FOTOS = [
  'tomahawk.jpeg',
  'punta-de-anca.jpeg',
  'filet-mignon.jpeg',
  'bluecheese-steak.jpeg',
  'salmon-pasion.jpeg',
  'hamburguesa-brangus.jpeg',
  'hamburguesa-latina.jpeg',
  'hamburguesa-tradicional.jpeg',
  'casaguas.jpeg',
  'terraza-mesa-larga.jpeg',
  'terraza-nocturna.jpeg',
  'exterior-guirnaldas.jpeg',
];

if (existsSync(salida)) rmSync(salida, { recursive: true, force: true });
mkdirSync(salida, { recursive: true });

const copiados = [];
for (const [origen, destino] of ARCHIVOS) {
  const desde = path.join(raiz, origen);
  if (!existsSync(desde)) {
    console.error(`falta ${origen}: corré \`npm run build\` antes de armar el paquete`);
    process.exit(1);
  }
  mkdirSync(path.dirname(path.join(salida, destino)), { recursive: true });
  cpSync(desde, path.join(salida, destino));
  copiados.push(destino);
}

// Las páginas de referencia se copian con el CSS embebido: abrirlas con doble clic
// tiene que alcanzar, sin servidor. Las tipografías caen al fallback del sistema,
// que es suficiente para juzgar composición.
for (const [origen, destino] of PAGINAS) {
  const desde = path.join(raiz, origen);
  if (!existsSync(desde)) {
    console.error(`falta ${origen}: corré \`npm run build\` antes de armar el paquete`);
    process.exit(1);
  }
  const html = readFileSync(desde, 'utf8').replace(
    /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,
    (_, href) => {
      const css = path.join(raiz, 'dist', href.replace(/^\//, ''));
      return existsSync(css) ? `<style>${readFileSync(css, 'utf8')}</style>` : '';
    },
  );
  mkdirSync(path.dirname(path.join(salida, destino)), { recursive: true });
  writeFileSync(path.join(salida, destino), html);
  copiados.push(destino);
}

mkdirSync(path.join(salida, 'fotos'), { recursive: true });
for (const foto of FOTOS) {
  const desde = path.join(raiz, 'src/assets/fotos', foto);
  if (!existsSync(desde)) continue;
  cpSync(desde, path.join(salida, 'fotos', foto));
  copiados.push(`fotos/${foto}`);
}

writeFileSync(
  path.join(salida, 'INDICE.txt'),
  [
    'Paquete para el modelo de UI — Brangus Campestre',
    '',
    'Orden de lectura:',
    '  1. LEEME-BRIEF.md         instrucciones, prohibiciones y presupuesto',
    '  2. contenido/             los datos que NO se reescriben',
    '  3. referencia/            dos páginas ya construidas, para imitar la estructura',
    '  4. fotos/                 las únicas imágenes utilizables; nueve son platos',
    '',
    'Las páginas de referencia llevan el CSS embebido: abrirlas con doble clic alcanza.',
    'Las tipografías caen al fallback del sistema; sirven para juzgar composición, no tipografía.',
    'Todo lo demás que no esté acá no existe para el modelo, y eso es a propósito.',
    '',
    `Archivos incluidos: ${copiados.length}`,
  ].join('\n') + '\n',
);

// ZIP con el comando del sistema, sin agregar dependencias al proyecto.
if (existsSync(zip)) rmSync(zip, { force: true });
execFileSync('powershell', [
  '-NoProfile',
  '-Command',
  `Compress-Archive -Path '${salida}\\*' -DestinationPath '${zip}' -Force`,
], { stdio: 'inherit' });
rmSync(salida, { recursive: true, force: true });

console.log(`paquete-ui.zip listo con ${copiados.length} archivos`);
