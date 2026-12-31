import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { affluenzaHtml } from '../src/affluenza-views.js';

const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const assets = new Set((await read('publication/public-files.txt')).trim().split(/\r?\n/));

test('three featured projects keep the other four accessible', async () => {
  const section = (await read('index.html')).split('id="running-projects"')[1].split('</section>')[0];
  const [featured, archive] = section.split('<details');
  assert.equal(featured.match(/running-project-card/g).length, 3);
  for (const href of ['/personal/affluenza', '/italian/', 'https://api.miguelnogales.com/auth/register/italian', '/apps/gardens/']) {
    assert.ok(featured.includes('href="' + href + '"'), href);
  }
  for (const href of ['/apps/vocabulary/', '/apps/inkcheck/', '/calories/']) {
    assert.ok(archive.includes('href="' + href + '"'), href);
  }
  assert.match(archive, /Office Scheduler/);
  assert.equal(archive.match(/<dt>/g).length, 4);
});

test('theme artwork and shared styles ship with their pages', async () => {
  const styles = await read('css/project-scenes.css');
  for (const app of ['italian', 'gardens', 'gym']) {
    for (const time of ['day', 'night']) {
      const file = 'assets/apps/' + app + '-' + time + '.png';
      assert.ok(assets.has(file) && styles.includes(file), file);
    }
  }
  assert.ok((await read('index.html')).includes('/css/project-scenes.css'));
  for (const html of [affluenzaHtml, await read('Italian_submodule/index.html'), await read('apps/gardens/index.html'), await read('italian/index.html')]) {
    assert.ok(html.includes('/css/project-scenes.css'));
    assert.ok(html.includes('/css/project-sky.css'));
    assert.ok(html.includes('/js/project-sky.js'));
    assert.ok(html.includes('<body class="project-sky">'));
  }
  assert.ok(assets.has('css/project-scenes.css'));
  assert.ok(assets.has('css/project-sky.css'));
  const sky = await read('css/project-sky.css');
  for (const [, file] of sky.matchAll(/url\("\.\.\/(assets\/[^"]+)"\)/g)) {
    assert.ok(assets.has(file), file);
    assert.ok((await read('italian/sw.js')).includes('/' + file), file);
  }
  assert.match(sky, /prefers-reduced-motion: no-preference/);
  assert.match(await read('_headers'), /\/assets\/fonts\/VT323-Regular\.ttf\n  Access-Control-Allow-Origin: https:\/\/api\.miguelnogales\.com/);
});

test('Italian offline shell includes the current shared assets and skips API requests', async () => {
  const source = await read('italian/sw.js');
  assert.equal(source, await read('Italian_submodule/public/sw.js'));
  const listeners = {};
  let urls;
  runInNewContext(source, {
    URL,
    self: {
      registration: { scope: 'https://test.invalid/italian/' },
      addEventListener(name, fn) { listeners[name] = fn; },
      skipWaiting() {}
    },
    caches: { async open() { return { addAll(paths) { urls = paths; } }; } }
  });
  let installing;
  listeners.install({ waitUntil(pending) { installing = pending; } });
  await installing;
  const html = await read('italian/index.html');
  for (const [, path] of html.matchAll(/(?:src|href)="(\/(?:js|css)\/[^"]+)"/g)) {
    assert.ok(urls.includes('https://test.invalid' + path), path);
    assert.ok(assets.has(path.slice(1).split('?')[0]));
  }
  for (const time of ['day', 'night']) {
    assert.ok(urls.includes('https://test.invalid/assets/apps/italian-' + time + '.png'));
  }
  listeners.fetch({ request: { url: 'https://test.invalid/api/italian/progress', method: 'GET' },
    respondWith() { assert.fail('API request reached offline cache'); } });
});
