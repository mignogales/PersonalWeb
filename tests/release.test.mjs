import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

const { default: worker } = await import(process.env.WORKER_BUNDLE
  ? pathToFileURL(process.env.WORKER_BUNDLE) : '../src/worker.js');

test('public assets and private routes stay separate', async () => {
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const config = JSON.parse(await read('wrangler.jsonc'));
  assert.equal(config.assets.directory, './dist/site');
  for (const route of ['/italian/*', '/calories/*', '/apps/office-scheduler/*', '/apps/chat-lab/*',
    '/apps/vocabulary/*', '/personal/*', '/api/*', '/aiside/meetings/*']) {
    assert.ok(config.assets.run_worker_first.includes(route), route);
  }
  const list = (await read('publication/public-files.txt')).trim().split(/\r?\n/);
  const pdfs = Object.keys(JSON.parse(await read('publication/published-pdfs.json')));
  for (const file of [...list, ...pdfs]) {
    assert.doesNotMatch(file, /company-cv|^(?:memory|src|backend_secrets|tmp|experiments|services|tests)\/|\.(?:log|tex|sql|toml)$/i);
  }
  for (const file of ['_headers', 'pages/research/tsfm.html', 'css/tsfm.css', 'apps/inkcheck/index.html',
    'apps/gardens/catalog-vision.json', 'apps/detailed-gardens/nano/manifest.json',
    'assets/research/paper-images/tsfm/does-more-history-help.webp']) assert.ok(list.includes(file), file);
  assert.ok(pdfs.includes('output/pdf/miguel-nogales-cv.pdf'));
  assert.equal((await read('index.html')).match(/href="\/apps\/inkcheck\/"/g)?.length, 1);
});

test('compiled pages and proxies preserve office and personal access boundaries', async t => {
  let apps = ['office'];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { pathname, search } = new URL(url);
    if (pathname === '/auth/session') return apps ? Response.json({ user: { id: 'test' }, apps }) : Response.json({}, { status: 401 });
    assert.equal(init.headers.Cookie, 'synthetic');
    if (pathname.startsWith('/gpu-league/')) {
      if (!apps?.includes('office')) return Response.json({}, { status: apps ? 403 : 401 });
      return Response.json({ pathname, search });
    }
    if (['/rosa/summary', '/office-light/summary'].includes(pathname)) return Response.json({ state: 'waiting' });
    throw Error('Unexpected upstream ' + pathname);
  });
  const env = { ASSETS: { fetch() { throw Error('Private route fell through to static hosting'); } } };
  const get = (path, method = 'GET') => worker.fetch(new Request('https://personal.miguelnogales.com' + path,
    { method, headers: { Cookie: 'synthetic' } }), env);
  assert.equal((await get('/personal/rosa')).status, 403);
  assert.equal((await get('/gpu-league')).status, 200);
  assert.equal((await get('/personal/gpu-league?period=day')).headers.get('location'),
    'https://personal.miguelnogales.com/gpu-league?period=day');
  const api = '/api/personal/gpu-league/';
  assert.deepEqual(await (await get(api + 'league?period=all&extra=ignore')).json(),
    { pathname: '/gpu-league/league', search: '?period=all' });
  assert.equal((await get(api + 'unknown')).status, 404);
  assert.equal((await get(api + 'live', 'POST')).status, 405);
  apps = ['personal'];
  assert.equal((await get('/gpu-league')).status, 403);
  assert.equal((await get(api + 'live')).status, 403);
  for (const path of ['/personal/rosa', '/personal/office-light', '/personal/dashboard',
    '/personal/office-light.js', '/personal/dashboard.js', '/api/personal/office-light', '/api/personal/rosa']) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('cache-control'), /no-store/);
  }
  // These functions are serialized into a browser script. Bundler-only helpers
  // may compile but still throw when the browser renders the first batch of jobs.
  const script = await (await get('/personal/rosa.js')).text();
  const end = script.indexOf('const allocationLabels');
  assert.ok(end > 0);
  const result = runInNewContext(script.slice(0, end) +
    'sortQueueJobs([{state:"PENDING"},{state:"RUNNING"}])[0].state + ":" + nodeGpuJobs([{state:"RUNNING",reason:"icsnode[01-02]",gres:"gpu:1"}], "icsnode01").length');
  assert.equal(result, 'RUNNING:1');
  apps = null;
  for (const p of ['/personal/dashboard', '/personal/office-light', '/personal/rosa', '/gpu-league', '/apps/vocabulary/']) {
    assert.equal((await get(p)).status, 303, p);
  }
  assert.equal((await get(api + 'meta')).status, 401);
  assert.equal((await get('/personal/affluenza')).status, 200);
});
