import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const STATIC_ENTRIES = ['index.html', 'bg.jpg', 'favicon.svg', 'css', 'js'];

async function syncDist() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });

  for (const entry of STATIC_ENTRIES) {
    const src = path.join(ROOT_DIR, entry);
    const dest = path.join(DIST_DIR, entry);
    await fs.cp(src, dest, { recursive: true });
  }

  await fs.writeFile(path.join(DIST_DIR, '.nojekyll'), '');
  console.log('Synced static assets to dist/ cleanly.');
}

syncDist().catch((error) => {
  console.error('Failed to sync dist/:', error);
  process.exitCode = 1;
});
