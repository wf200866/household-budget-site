// Hand the site in: copy app/ and screenshots/ beside this file into the output folder
// (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and write dossier.json with the
// kit's buildDossier. Standard library only, no network, identical bytes on every run.

import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-frontend.ts';

const root = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

await mkdir(join(destination, 'screenshots'), { recursive: true });
await cp(join(root, 'app'), join(destination, 'app'), { recursive: true });

const shotsDir = join(root, 'screenshots');
if (existsSync(shotsDir)) {
  await cp(shotsDir, join(destination, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(destination, caps);
await writeFile(join(destination, 'dossier.json'), dossier);

const appEntries = await readdir(join(destination, 'app'), { withFileTypes: true });
const appBytes = (await Promise.all(
  appEntries.map(async (entry) => (await stat(join(destination, 'app', entry.name))).size),
)).reduce((total, size) => total + size, 0);

console.log(`handed in ${join(destination, 'app')} (${appEntries.length} entries, ${appBytes} bytes)`);
console.log(`wrote ${join(destination, 'dossier.json')} (${Buffer.byteLength(dossier)} bytes)`);
