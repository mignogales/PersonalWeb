import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const app = new URL('apps/caso-cero/', root);
const home = await readFile(new URL('index.html', root), 'utf8');
assert.doesNotMatch(home, /caso[- ]cero/i);
const published = await readFile(new URL('publication/public-files.txt', root), 'utf8');
assert.doesNotMatch(published, /^apps\/caso-cero\//m);
// Keep the old game self-contained in the repository archive.
const html = await readFile(new URL('index.html', app), 'utf8');
assert(html.includes('<title>Caso Cero'));
const assets = [...html.matchAll(/(?:src|href)="(\/apps\/caso-cero\/[^"?#]+)"/g)].map(match => match[1]);
assert(assets.some(path => path.endsWith('.js')));
assert(assets.some(path => path.endsWith('.css')));
for (const path of assets) {
  const file = new URL(path.slice(1), root);
  assert((await stat(file)).size > 0, `Missing ${path}`);
}
const icons = await readdir(new URL('icons/objects/', app));
assert.equal(icons.filter(name => name.endsWith('.svg')).length, 10);
const scriptPath = assets.find(path => path.endsWith('.js'));
const bundle = await readFile(new URL(scriptPath.slice(1), root), 'utf8');
assert(bundle.includes('/apps/caso-cero'));
assert(!html.includes('localhost'));
console.log('PASS: Caso Cero is archived and absent from the public site.', fileURLToPath(app));
