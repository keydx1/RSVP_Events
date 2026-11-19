import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');
const assetsDir = join(dist, 'assets');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(assetsDir)
  .filter((file) => /\.(?:js|css|png|jpe?g|webp|svg|ico|woff2?)$/i.test(file))
  .map((file) => `/${relative(dist, file).split(sep).join('/')}`)
  .sort();

const buildId = createHash('sha256').update(files.join('|')).digest('hex').slice(0, 12);
const swPath = join(dist, 'sw.js');
let sw = readFileSync(swPath, 'utf8');

const assetMarker = 'const BUILD_ASSETS = [];';
if (!sw.includes(assetMarker)) {
  throw new Error('The built service worker is missing the BUILD_ASSETS marker.');
}

sw = sw.replace(assetMarker, `const BUILD_ASSETS = ${JSON.stringify(files)};`);
sw = sw.replace('__BUILD_ID__', buildId);
writeFileSync(swPath, sw);

console.log(`PWA precache: ${files.length} assets (build ${buildId}).`);
