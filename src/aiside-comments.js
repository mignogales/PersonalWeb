const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const reply = (data, status = 200) => Response.json(data, { status, headers });
export async function handleMeetingComments(request, env) {
  const url = new URL(request.url);
  const meeting = url.searchParams.get('meeting') || '';
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(meeting)) return reply({ error: 'Invalid meeting.' }, 400);
  if (!env.MEETING_COMMENTS) return reply({ error: 'Comments are temporarily unavailable.' }, 503);
  if (request.method === 'GET') {
    const before = url.searchParams.get('before');
    if (before && !/^[1-9][0-9]{0,14}$/.test(before)) return reply({ error: 'Invalid page.' }, 400);
    const { results } = await env.MEETING_COMMENTS.prepare(
      'SELECT id, name, body, created_at FROM comments WHERE meeting = ? AND id < ? ORDER BY id DESC LIMIT 51'
    ).bind(meeting, before ? Number(before) : Number.MAX_SAFE_INTEGER).all();
    const more = results.length > 50;
    const comments = results.slice(0, 50).reverse();
    return reply({ comments, before: more ? comments[0].id : null });
  }
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);
  if (request.headers.get('Origin') !== url.origin) return reply({ error: 'Please post from the meeting page.' }, 403);
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return reply({ error: 'JSON required.' }, 415);
  if (Number(request.headers.get('Content-Length')) > 16000) return reply({ error: 'Comment is too long.' }, 413);
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip || !env.MEETING_COMMENT_LIMITER) return reply({ error: 'Comments are temporarily unavailable.' }, 503);
  const { success } = await env.MEETING_COMMENT_LIMITER.limit({ key: ip });
  if (!success) return reply({ error: 'Please wait a minute before posting again.' }, 429);
  let raw = '', data;
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: 'Missing comment.' }, 400);
    let size = 0; const chunks = [];
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > 16000) { await reader.cancel(); return reply({ error: 'Comment is too long.' }, 413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    raw = new TextDecoder().decode(bytes); data = JSON.parse(raw);
  } catch { return reply({ error: 'Invalid comment.' }, 400); }
  if (!data || typeof data.name !== 'string' || typeof data.body !== 'string') return reply({ error: 'Enter your name and comment.' }, 400);
  const name = data.name.trim(); const body = data.body.trim();
  if (!name || name.length > 80 || !body || body.length > 4000) return reply({ error: 'Use a name up to 80 characters and a comment up to 4,000 characters.' }, 400);
  const created = new Date().toISOString();
  const result = await env.MEETING_COMMENTS.prepare(
    'INSERT INTO comments (meeting, name, body, created_at) VALUES (?, ?, ?, ?)'
  ).bind(meeting, name, body, created).run();
  return reply({ comment: { id: result.meta.last_row_id, name, body, created_at: created } }, 201);
}
