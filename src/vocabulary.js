import { sharedIdentity, loginRedirect } from './sso.js';
import { vocabularyHtml, vocabularyCss, vocabularyScript } from './vocabulary-views.js';

const vocabHeaders = {
  'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const vocabReply = (data, status = 200) => Response.json(data, { status, headers: vocabHeaders });
export const normalizeVocabularyAnswer = value => value.normalize('NFC').toLocaleLowerCase('it').replace(/[’‘]/g, "'").trim().replace(/\s+/g, ' ');
const vocabularyEmptyState = () => ({ attempts: 0, correct: 0, streak: 0, best: 0, rounds: 0, days: 0, lastDay: null, words: {}, session: null });
function vocabularyShuffle(words) {
  const ids = words.map(word => word.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}
async function vocabularyBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error('Missing data.');
  const chunks = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength;
    if (size > 8192) { await reader.cancel(); throw Error('Request is too large.'); }
    chunks.push(value);
  }
  const data = JSON.parse(await new Blob(chunks).text());
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid data.');
  return data;
}
export async function handleVocabulary(request, env) {
  const url = new URL(request.url), path = url.pathname;
  const api = path.startsWith('/api/vocabulary');
  const identity = await sharedIdentity(request);
  if (!identity) return api ? vocabReply({ error: 'Sign in to continue.' }, 401) : loginRedirect(request);
  if (!identity.apps.includes('vocabulary')) return vocabReply({ error: 'No access to Parole.' }, 403);
  const userId = String(identity.user.id);
  if (!api) {
    if (!['GET', 'HEAD'].includes(request.method)) return vocabReply({ error: 'Method not allowed.' }, 405);
    const pages = {
      '/apps/vocabulary': [vocabularyHtml, 'text/html'], '/apps/vocabulary/': [vocabularyHtml, 'text/html'],
      '/apps/vocabulary/style.css': [vocabularyCss, 'text/css'], '/apps/vocabulary/app.js': [vocabularyScript, 'application/javascript'],
    };
    if (!Object.hasOwn(pages, path)) return vocabReply({ error: 'Not found.' }, 404);
    const [body, type] = pages[path];
    return new Response(request.method === 'HEAD' ? null : body, { headers: { ...vocabHeaders, 'Content-Type': `${type}; charset=utf-8` } });
  }
  if (!['GET', 'POST'].includes(request.method)) return vocabReply({ error: 'Method not allowed.' }, 405);
  if (request.method === 'GET' && path !== '/api/vocabulary') return vocabReply({ error: 'Not found.' }, 404);
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return vocabReply({ error: 'Please use the vocabulary app.' }, 403);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return vocabReply({ error: 'JSON required.' }, 415);
    if (request.headers.get('X-Expected-User') !== userId) return vocabReply({ error: 'Your signed-in account changed. Reload before continuing.' }, 409);
  }
  if (!env.VOCABULARY) return vocabReply({ error: 'Vocabulary storage is temporarily unavailable.' }, 503);
  try {
    const db = env.VOCABULARY;
    const { results: words } = await db.prepare('SELECT id, italian, english, notes, created_at FROM vocabulary_words ORDER BY created_at DESC, id').all();
    await db.prepare('INSERT OR IGNORE INTO vocabulary_progress (user_id, revision, state) VALUES (?, 0, ?)').bind(userId, JSON.stringify(vocabularyEmptyState())).run();
    const row = await db.prepare('SELECT revision, state FROM vocabulary_progress WHERE user_id = ?').bind(userId).first();
    const state = JSON.parse(row.state);
    const result = () => ({ user: { id: userId, name: identity.user.name || identity.user.username || 'Learner' }, words, state, revision: row.revision });
    if (request.method === 'GET') return vocabReply(result());
    let data;
    try { data = await vocabularyBody(request); } catch { return vocabReply({ error: 'Invalid or oversized request.' }, 400); }
    if (path === '/api/vocabulary/words') {
      const italian = typeof data.italian === 'string' ? data.italian.normalize('NFC').trim() : '';
      const english = typeof data.english === 'string' ? data.english.normalize('NFC').trim() : '';
      const notes = typeof data.notes === 'string' ? data.notes.trim() : '';
      if (!italian || !english || italian.length > 120 || english.length > 240 || notes.length > 500 || english.split(';').some(x => !x.trim())) return vocabReply({ error: 'Add an Italian word (up to 120 characters), an English meaning (up to 240), and optional notes (up to 500). Separate alternative answers with semicolons.' }, 400);
      if (words.length >= 10000) return vocabReply({ error: 'The collection has reached its 10,000-word limit.' }, 409);
      const word = { id: crypto.randomUUID(), italian, english, notes, created_at: new Date().toISOString() };
      const added = await db.prepare('INSERT OR IGNORE INTO vocabulary_words (id, italian, english, notes, word_key, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(word.id, italian, english, notes, normalizeVocabularyAnswer(italian) + '\n' + normalizeVocabularyAnswer(english), userId, word.created_at).run();
      if (!added.meta.changes) return vocabReply({ error: 'That word and meaning are already in the collection.' }, 409);
      words.unshift(word);
      return vocabReply(result(), 201);
    }
    if (!['/api/vocabulary/start', '/api/vocabulary/answer', '/api/vocabulary/next'].includes(path)) return vocabReply({ error: 'Not found.' }, 404);
    if (!Number.isInteger(data.revision) || data.revision !== row.revision) return vocabReply({ error: 'Progress changed in another tab or device. Reload to resume the saved session.' }, 409);
    if (path.endsWith('/start')) {
      if (!['infinite', 'ten'].includes(data.mode) || !['en', 'it'].includes(data.direction)) return vocabReply({ error: 'Choose a practice mode and direction.' }, 400);
      if (!words.length) return vocabReply({ error: 'Add the first word before you play.' }, 400);
      const queue = vocabularyShuffle(words);
      state.session = { id: crypto.randomUUID(), mode: data.mode, direction: data.direction, queue: data.mode === 'ten' ? queue.slice(0, 10) : queue, index: 0, cycle: 1, attempted: 0, correct: 0, feedback: null, finished: false };
    } else {
      const session = state.session;
      if (!session || session.finished || data.sessionId !== session.id) return vocabReply({ error: 'This session has ended. Start a new round.' }, 409);
      if (path.endsWith('/answer')) {
        if (session.feedback) return vocabReply({ error: 'This word was already scored. Continue to the next word.' }, 409);
        if (typeof data.answer !== 'string' || data.answer.length > 500 || typeof data.reveal !== 'boolean') return vocabReply({ error: 'Enter an answer up to 500 characters.' }, 400);
        const word = words.find(word => word.id === session.queue[session.index]);
        if (!word) return vocabReply({ error: 'Word unavailable. Start a new round.' }, 409);
        const expected = session.direction === 'en' ? word.english : word.italian;
        const correct = !data.reveal && expected.split(';').some(answer => normalizeVocabularyAnswer(answer) === normalizeVocabularyAnswer(data.answer));
        session.feedback = { wordId: word.id, answer: data.answer, expected, correct, revealed: data.reveal };
        session.attempted++; session.correct += Number(correct);
        state.attempts++; state.correct += Number(correct); state.streak = correct ? state.streak + 1 : 0; state.best = Math.max(state.best, state.streak);
        const progress = state.words[word.id] ||= { attempts: 0, correct: 0, streak: 0 };
        progress.attempts++; progress.correct += Number(correct); progress.streak = correct ? progress.streak + 1 : 0;
        const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        if (state.lastDay !== day) {
          const yesterday = new Date(`${day}T12:00:00Z`); yesterday.setUTCDate(yesterday.getUTCDate() - 1);
          state.days = state.lastDay === yesterday.toISOString().slice(0, 10) ? state.days + 1 : 1; state.lastDay = day;
        }
      } else {
        if (!session.feedback) return vocabReply({ error: 'Answer or reveal the word first.' }, 409);
        session.index++; session.feedback = null;
        if (session.index >= session.queue.length) {
          if (session.mode === 'ten') { session.finished = true; state.rounds++; }
          else { session.queue = vocabularyShuffle(words); session.index = 0; session.cycle++; }
        }
      }
    }
    const saved = await db.prepare('UPDATE vocabulary_progress SET state = ?, revision = revision + 1 WHERE user_id = ? AND revision = ?').bind(JSON.stringify(state), userId, row.revision).run();
    if (!saved.meta.changes) return vocabReply({ error: 'Progress changed in another tab or device. Reload to resume.' }, 409);
    row.revision++;
    return vocabReply(result());
  } catch {
    return vocabReply({ error: 'Could not load or save vocabulary. Please try again; your last saved progress is kept.' }, 503);
  }
}
