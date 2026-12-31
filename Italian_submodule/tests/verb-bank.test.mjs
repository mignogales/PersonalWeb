import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { pack, unpack } from '../scripts/verb-bank.mjs';

test('compact practice data restores every form, accepted answer and progress ID in order', async () => {
  const verbs = JSON.parse(await readFile(new URL('../src/data/verbs.json', import.meta.url), 'utf8'));
  const packed = JSON.stringify(pack(verbs));
  assert.ok(packed.length < JSON.stringify(verbs).length / 2);
  assert.deepEqual(unpack(JSON.parse(packed)), verbs);
});
