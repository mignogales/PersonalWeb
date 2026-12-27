// Wrangler runs this before publishing. Only these files may become static assets.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const files = (await readFile(join(root, 'publication/public-files.txt'), 'utf8')).trim().split(/\r?\n/);
const pdfs = JSON.parse(await readFile(join(root, 'publication/published-pdfs.json'), 'utf8'));
const paths = [...files, ...Object.keys(pdfs)];
if (new Set(paths).size !== paths.length) throw Error('Duplicate public path');

// Keep private/reference PDFs out of Git. A clean checkout can recover only the
// previously published copies, with the original immutable version as a fallback.
async function publishedPdf(file, sha256) {
  const check = bytes => createHash('sha256').update(bytes).digest('hex') === sha256;
  try {
    const local = await readFile(join(root, file));
    if (!check(local)) throw Error('Local PDF differs from the published hash: ' + file);
    return local;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  for (const host of ['personal.miguelnogales.com', 'ea5047db-mainpersonalweb.miguelnogales-92b.workers.dev']) {
    try {
      const response = await fetch('https://' + host + '/' + file, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) continue;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (check(bytes)) return bytes;
    } catch (error) {
      console.warn('Could not fetch', file, 'from', host, error.message);
    }
  }
  throw Error('Cannot verify published PDF: ' + file);
}

for (const file of paths) {
  if (file.split('/').some(part => !part || part.startsWith('.')) ||
      !/^(?:_headers$|index\.html$|(?:apps|assets|aiside|calories|css|italian|js|pages|reports)\/|papers\/|output\/pdf\/miguel-nogales-cv\.pdf$)/.test(file) ||
      file.includes('\\') || file.includes('company-cv') ||
      /\.pdf$/i.test(file) !== Object.hasOwn(pdfs, file)) {
    throw Error('Unexpected public path: ' + file);
  }
}

const dist = join(root, 'dist');
await mkdir(dist, { recursive: true });
if (await realpath(dist) !== dist) throw Error('Refusing to stage through a symlink');
const stage = await mkdtemp(join(dist, 'public-'));
try {
  for (const file of files) {
    const source = resolve(root, file);
    if (await realpath(source) !== source) throw Error('Refusing linked asset: ' + file);
    await mkdir(dirname(join(stage, file)), { recursive: true });
    await copyFile(source, join(stage, file));
  }
  await Promise.all(Object.entries(pdfs).map(async ([file, sha256]) => {
    const bytes = await publishedPdf(file, sha256);
    await mkdir(dirname(join(stage, file)), { recursive: true });
    await writeFile(join(stage, file), bytes);
  }));
  // A fresh tree prevents old builds leaving unwanted files in the release.
  await rm(join(dist, 'site'), { recursive: true, force: true });
  await rename(stage, join(dist, 'site'));
  console.log('Prepared', paths.length, 'public files including headers.');
} finally {
  await rm(stage, { recursive: true, force: true });
}
