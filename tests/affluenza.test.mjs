import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../src/worker.js";
import { affluenzaScript } from "../src/affluenza-views.js";

test("gym is public without forwarding credentials; other apps stay private", async () => {
  const saved = globalThis.fetch;
  let apps = null, forwarded, authChecks = 0;
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith("/auth/session")) {
      authChecks++;
      return apps ? Response.json({ user: { id: "owner" }, apps }) : Response.json({}, { status: 401 });
    }
    forwarded = { url, init };
    return Response.json({ daily: [], profile: [], hourly: [] });
  };
  const request = (path, method = "GET", signedIn = false) => new Request("https://personal.miguelnogales.com" + path, { method, headers: signedIn ? { Cookie: "personalweb_session=synthetic", Authorization: "Bearer ignored" } : {} });
  const env = { ASSETS: { fetch: () => { throw Error("Unexpected asset fallback"); } } };
  try {
    for (const grants of [null, ["italian"], ["personal"]]) {
      apps = grants;
      for (const path of ["/personal/affluenza", "/personal/affluenza/", "/personal/affluenza.css", "/personal/affluenza.js"]) {
        const response = await worker.fetch(request(path, "GET", !!grants), env);
        assert.equal(response.status, 200);
        assert.match(response.headers.get("Cache-Control"), /no-store/);
        assert.equal((await worker.fetch(request(path, "HEAD"), env)).status, 200);
        assert.equal(await (await worker.fetch(request(path, "HEAD"), env)).text(), "");
        assert.equal((await worker.fetch(request(path, "POST"), env)).status, 405);
      }
      const html = await (await worker.fetch(request("/personal/affluenza"), env)).text();
      assert.match(html, /Your day ahead/);
      assert.doesNotMatch(html, /personal\/dashboard|auth\//);
      assert.equal((await worker.fetch(request("/api/personal/affluenza", "POST"), env)).status, 405);
      assert.equal((await worker.fetch(request("/api/personal/affluenza", "GET", true), env)).status, 200);
      assert.equal(forwarded.url, "https://api.miguelnogales.com/affluenza/summary");
      assert.equal(forwarded.init.headers.Cookie, undefined);
      assert.equal(forwarded.init.headers.Authorization, undefined);
      assert.equal(forwarded.init.redirect, "manual");
    }
    assert.equal(authChecks, 0);
    apps = null;
    for (const path of ["/personal/dashboard", "/personal/rosa", "/personal/affluenza/private"]) assert.equal((await worker.fetch(request(path), env)).status, 303);
    for (const path of ["/api/personal/rosa", "/api/personal/status"]) assert.equal((await worker.fetch(request(path), env)).status, 401);
    apps = ["italian"];
    assert.equal((await worker.fetch(request("/personal/rosa"), env)).status, 403);
    new Function(affluenzaScript);
    assert.doesNotMatch(affluenzaScript, /location.replace/);
    globalThis.fetch = async () => new Response("redirect", { status: 302 });
    assert.equal((await worker.fetch(request("/api/personal/affluenza"), env)).status, 503);
    globalThis.fetch = async () => { throw Error("offline"); };
    assert.equal((await worker.fetch(request("/api/personal/affluenza"), env)).status, 503);
  } finally { globalThis.fetch = saved; }
});

test("selected-day chart overlays only a matching forecast and handles its absence", async () => {
  const { runInNewContext } = await import('node:vm');
  const draw = affluenzaScript.slice(affluenzaScript.indexOf('function draw()'), affluenzaScript.indexOf('function list('));
  const elements = { overlay: { checked: false }, day: { value: '2026-10-20' }, 'day-note': {} };
  const calls = [];
  const today = { date: '2026-10-20', profile: [20, null, 30], mean: 25, intervals: 2, expectedIntervals: 144 };
  const yesterday = { ...today, date: '2026-10-19' };
  const data = { profile: [{ time: '06:00', mean: 20 }], hourly: [], daily: [yesterday, today], forecast: { date: today.date, profile: [25, 35, 40], generatedAt: '2026-10-20T04:00:00Z' } };
  const context = { data, $: id => elements[id], palette: name => name, chart: (...args) => calls.push(args), dateLabel: x => x, percent: x => x + '%', timestamp: x => x };
  runInNewContext(draw + '\ndraw();', context);
  let trend = calls.find(c => c[0] === 'trend');
  assert.equal(trend[2].length, 2);
  assert.equal(trend[2][0].values, today.profile);
  assert.equal(trend[2][1].values, data.forecast.profile);
  assert.match(elements['day-note'].textContent, /generated 2026-10-20/);
  elements.day.value = yesterday.date;
  calls.length = 0;
  runInNewContext('draw();', context);
  assert.equal(calls.find(c => c[0] === 'trend')[2].length, 1);
  assert.match(elements['day-note'].textContent, /No prediction available/);
  elements.day.value = today.date;
  data.forecast = null;
  calls.length = 0;
  runInNewContext('draw();', context);
  assert.equal(calls.find(c => c[0] === 'trend')[2].length, 1);
  assert.match(elements['day-note'].textContent, /No prediction available/);
});
