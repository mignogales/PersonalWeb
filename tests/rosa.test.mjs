import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/worker.js';
import { rosaScript, nodeGpuJobs, gpuTypes, gpuRequestTypes, sortQueueJobs, jobScheduleLabel, reachabilityView, uptimeDuration } from '../src/rosa-views.js';

test('reachability never treats missing viewer or collector reports as downtime', () => {
  const checkedAt = '2026-11-04T21:00:00Z', now = Date.parse(checkedAt);
  const data = { uptime:{ validForSeconds:600, current:{status:'down',reason:'no_route',checkedAt} } };
  assert.equal(reachabilityView(data, now + 300000).status, 'down');
  assert.equal(reachabilityView(data, now + 600000).status, 'unknown');
  assert.equal(reachabilityView({...data, monitorUnavailable:true}, now).reason, 'viewer_error');
  assert.equal(reachabilityView({}, now).status, 'unknown');
  assert.equal(uptimeDuration(90061), '1d 1h 1m');
  assert.equal(uptimeDuration(null), '—');
});

test('queue order uses scheduler estimates, priority ties, and dependencies without changing the snapshot', () => {
  const pending = { state:'PENDING', startTime:'2026-10-31T11:00:38Z', priority:10, reason:'(Priority)' };
  const jobs = [
    { ...pending, id:'92078', priority:100, dependencies:'afterok:92077(unfulfilled)' },
    { ...pending, id:'92077' },
    { ...pending, id:'91996', priority:20 },
    { ...pending, id:'1', startTime:null, priority:50 },
    { ...pending, id:'91809', state:'RUNNING', endTime:'2026-10-30T20:15:27Z' },
    { ...pending, id:'2', startTime:'2026-10-30T20:15:27Z', priority:1 },
    { ...pending, id:'92079', reason:'(Dependency)', startTime:null, priority:200 },
  ];
  assert.deepEqual(sortQueueJobs(jobs).map(j => j.id), ['91809','2','91996','92077','1','92079','92078']);
  assert.deepEqual(sortQueueJobs(jobs, 'priority').map(j => j.id), ['91809','1','91996','92077','2','92079','92078']);
  assert.equal(jobs[0].id, '92078');
  assert.deepEqual(sortQueueJobs([{id:'10',state:'PENDING'}, {id:'2',state:'PENDING'}]).map(j=>j.id), ['2','10']);
  assert.match(jobScheduleLabel(jobs[1], '2026-10-30T00:00:00Z'), /Est\. 31 Oct,? 12:00/);
  assert.equal(jobScheduleLabel(jobs[0]), 'After #92077 succeeds');
  assert.equal(jobScheduleLabel(jobs[6]), 'Waiting for dependency');
  assert.equal(jobScheduleLabel(jobs[3]), 'No estimate reported');
  assert.match(jobScheduleLabel(jobs[1], '2026-11-01T00:00:00Z'), /overdue/);
  assert.match(jobScheduleLabel(jobs[4]), /Limit ends/);
});

test('GPU filters group A100 variants and distinguish unspecified/CPU requests', () => {
  assert.deepEqual(gpuTypes('gpu:NVIDIAA100-PCIE-40GB:1(S:0),gpu:A100:2'), ['A100']);
  assert.deepEqual(gpuRequestTypes('gres:gpu:a100:1'), ['A100']);
  assert.deepEqual(gpuRequestTypes('gres/gpu:NVIDIA_A100-SXM4-80GB:2'), ['A100']);
  assert.deepEqual(gpuTypes('gpu:GeForceRTX3090:1(S:0)'), ['RTX3090']);
  assert.deepEqual(gpuRequestTypes('gres:gpu:1'), ['untyped']);
  assert.deepEqual(gpuRequestTypes('N/A'), ['none']);
  assert.deepEqual(gpuRequestTypes('gres:gpu:a100:1,gres:gpu:rtx3090:1'), ['A100', 'RTX3090']);
});

test('GPU node users come only from active GPU jobs on that exact node', () => {
  const job = { state: 'RUNNING', gres: 'gres:gpu:1', reason: 'icsnode[05-06,08],icsnode42', user: 'nogalm' };
  const jobs = [job, { ...job, user: 'other' }, { ...job, state: 'PENDING', user: 'waiting' }, { ...job, gres: 'N/A', user: 'cpu-only' }];
  assert.deepEqual(nodeGpuJobs(jobs, 'icsnode05').map(j => j.user), ['nogalm', 'other']);
  assert.equal(nodeGpuJobs(jobs, 'icsnode07').length, 0);
  assert.equal(nodeGpuJobs(jobs, 'icsnode5').length, 0);
  assert.equal(nodeGpuJobs(jobs, 'icsnode42').length, 2);
  assert.equal(nodeGpuJobs([{ ...job, reason: '(Resources)' }], 'icsnode05').length, 0);
  assert.equal(nodeGpuJobs([{ ...job, reason: 'icsnode[0-99999999]' }], 'icsnode05').length, 0);
});

test('Rosa is private; viewer only reads the fixed upstream with the session cookie', async () => {
  const original = globalThis.fetch;
  let apps = null, forwarded;
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith('/auth/session')) return apps ? Response.json({ user: { id: 'owner' }, apps }) : Response.json({}, { status: 401 });
    forwarded = { url, init };
    return Response.json({ state: 'unavailable', snapshot: null });
  };
  const request = (path, method = 'GET', origin = 'https://personal.miguelnogales.com') => new Request('https://personal.miguelnogales.com' + path, { method, headers: { Cookie: 'synthetic', Authorization: 'Bearer ignored', Origin: origin } });
  const env = { ASSETS: { fetch() { throw Error('Private content reached static assets'); } } };
  try {
    assert.equal((await worker.fetch(request('/personal/rosa'), env)).status, 303);
    assert.equal((await worker.fetch(request('/api/personal/rosa'), env)).status, 401);
    apps = ['italian'];
    assert.equal((await worker.fetch(request('/personal/rosa.js'), env)).status, 403);
    apps = ['personal'];
    const page = await worker.fetch(request('/personal/rosa'), env);
    assert.match(page.headers.get('Cache-Control'), /no-store/);
    assert.match(await page.text(), /Job queues/);
    assert.equal((await worker.fetch(request('/api/personal/rosa', 'POST', 'https://attacker.example'), env)).status, 405);
    assert.equal((await worker.fetch(request('/api/personal/rosa', 'POST'), env)).status, 405);
    assert.equal((await worker.fetch(request('/api/personal/rosa'), env)).status, 200);
    assert.equal(forwarded.url, 'https://api.miguelnogales.com/rosa/summary');
    assert.equal(forwarded.init.headers.Cookie, 'synthetic');
    assert.equal(forwarded.init.headers.Authorization, undefined);
    assert.equal(forwarded.init.redirect, 'manual');
    assert.equal((await worker.fetch(request('/api/personal/rosa', 'DELETE'), env)).status, 405);
    new Function(rosaScript);
  } finally { globalThis.fetch = original; }
});
