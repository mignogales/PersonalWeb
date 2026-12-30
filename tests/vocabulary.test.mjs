import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const { default: worker } = await import(process.env.VOCABULARY_WORKER || '../src/worker.js');
import { vocabularyScript } from '../src/vocabulary-views.js';

test('shared vocabulary, private durable progress, resume, grading and race protection', async () => {
  new vm.Script(vocabularyScript);
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../src/vocabulary-schema.sql', import.meta.url), 'utf8'));
  const db = { prepare(sql) { let args = []; const statement = sqlite.prepare(sql); return {
    bind(...values) { args = values; return this; },
    async all() { return { results: statement.all(...args) }; },
    async first() { return statement.get(...args); },
    async run() { return { meta: statement.run(...args) }; },
  }; } };
  const savedFetch = globalThis.fetch;
  let user = 'alice';
  globalThis.fetch = async () => user ? Response.json({ user:{ id:user, name:user }, apps:user === 'learner' ? ['italian'] : ['vocabulary'] }) : Response.json({}, { status:401 });
  const env = { VOCABULARY:db, ASSETS:{ fetch:async () => new Response('public') } };
  const request = async (path = '/api/vocabulary', data, overrides = {}) => {
    const headers = { Cookie:'synthetic', ...(data ? { Origin:'https://example.test', 'Content-Type':'application/json', 'X-Expected-User':user } : {}), ...overrides };
    const response = await worker.fetch(new Request('https://example.test' + path, { method:data ? 'POST':'GET', headers, body:data ? JSON.stringify(data) : undefined }), env);
    const body = response.headers.get('Content-Type')?.includes('application/json') ? await response.json() : await response.text();
    return { status:response.status, body, response };
  };
  try {
    user = null;
    assert.equal((await request()).status, 401);
    assert.equal((await request('/apps/vocabulary/')).status, 303);
    user = 'learner';
    assert.equal((await request('/apps/vocabulary/')).status, 403);
    assert.equal((await request()).status, 403);
    assert.equal((await request('/api/vocabulary/words', { italian:'ciao', english:'hi' })).status, 403);
    user = 'alice';
    assert.equal((await request('/apps/vocabulary/')).status, 200);
    let a = (await request()).body;
    assert.equal(a.words.length, 0);
    assert.equal((await request('/api/vocabulary/start', { mode:'ten', direction:'en', revision:0 })).status, 400);
    assert.equal((await request('/api/vocabulary/words', { italian:'ciao', english:'hello' }, { Origin:'https://evil.test' })).status, 403);
    assert.equal((await request('/api/vocabulary/words', { italian:'ciao', english:'hello' }, { 'X-Expected-User':'bob' })).status, 409);
    assert.equal((await request('/api/vocabulary/words', { italian:'', english:'hello' })).status, 400);
    a = (await request('/api/vocabulary/words', { italian:'il caffè', english:'coffee; espresso', notes:'Un caffè, per favore.' })).body;
    assert.equal(a.words.length, 1);
    assert.equal((await request('/api/vocabulary/words', { italian:' IL  CAFFÈ ', english:'coffee; espresso' })).status, 409);
    user = 'bob';
    let b = (await request()).body;
    assert.equal(b.words.length, 1);
    assert.equal(b.state.attempts, 0);
    b = (await request('/api/vocabulary/start', { mode:'ten', direction:'en', revision:b.revision })).body;
    assert.equal(b.state.session.queue.length, 1); // Small collections remain usable.
    const sid = b.state.session.id;
    const revision = b.revision;
    assert.equal((await request('/api/vocabulary/next', { sessionId:sid, revision })).status, 409);
    b = (await request('/api/vocabulary/answer', { sessionId:sid, revision, answer:'  ESPRESSO  ', reveal:false })).body;
    assert.equal(b.state.correct, 1);
    assert.equal(b.state.session.feedback.correct, true);
    assert.equal((await request('/api/vocabulary/answer', { sessionId:sid, revision, answer:'coffee', reveal:false })).status, 409);
    assert.deepEqual((await request()).body.state, b.state); // A full reload keeps the checked card.
    b = (await request('/api/vocabulary/next', { sessionId:sid, revision:b.revision })).body;
    assert.equal(b.state.session.finished, true);
    assert.equal(b.state.rounds, 1);
    user = 'alice';
    a = (await request()).body;
    assert.equal(a.state.attempts, 0); assert.equal(a.state.session, null);
    for (let i = 0; i < 12; i++) await request('/api/vocabulary/words', { italian:'parola ' + i, english:'word ' + i });
    a = (await request('/api/vocabulary/start', { mode:'ten', direction:'it', revision:a.revision })).body;
    assert.equal(a.state.session.queue.length, 10);
    assert.equal(new Set(a.state.session.queue).size, 10);
    const target = a.words.find(word => word.id === a.state.session.queue[0]);
    a = (await request('/api/vocabulary/answer', { sessionId:a.state.session.id, revision:a.revision, answer:target.italian, reveal:true })).body;
    assert.equal(a.state.correct, 0); assert.equal(a.state.attempts, 1); // Reveal is never rewarded.
    a = (await request('/api/vocabulary/start', { mode:'infinite', direction:'it', revision:a.revision })).body;
    assert.equal(a.state.session.queue.length, 13);
    const queue = [...a.state.session.queue];
    await request('/api/vocabulary/words', { italian:'nuovo', english:'new' });
    for (const wordId of queue) {
      const word = a.words.find(word => word.id === wordId);
      a = (await request('/api/vocabulary/answer', { sessionId:a.state.session.id, revision:a.revision, answer:word.italian, reveal:false })).body;
      assert.equal(a.state.session.feedback.correct, true);
      a = (await request('/api/vocabulary/next', { sessionId:a.state.session.id, revision:a.revision })).body;
    }
    assert.equal(a.state.session.cycle, 2); assert.equal(a.state.session.queue.length, 14);
    const raceData = { sessionId:a.state.session.id, revision:a.revision, answer:'wrong', reveal:false };
    const races = await Promise.all([request('/api/vocabulary/answer', raceData), request('/api/vocabulary/answer', raceData)]);
    assert.deepEqual(races.map(x => x.status).sort(), [200, 409]);
    assert.equal((await request()).body.state.attempts, 15);
    // Accents are significant in the Italian direction.
    assert.equal((await request('/api/vocabulary/nope')).status, 404);
    assert.equal((await request('/api/vocabulary/words', { italian:'x', english:'hello;' })).status, 400);
    assert.equal((await request()).response.headers.get('Cache-Control'), 'private, no-store');
  } finally { globalThis.fetch = savedFetch; sqlite.close(); }
});
