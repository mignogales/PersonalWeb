(() => {
  const script = document.currentScript;
  const meeting = script.dataset.meeting;
  const section = document.createElement('section');
  section.id = 'comments';
  section.innerHTML = `<style>
  #comments{margin-top:32px;border-top:1px solid #dbe4e3;padding-top:12px}#comments label{display:block;font-size:14px;font-weight:600;margin:12px 0 5px}#comments input,#comments textarea{font:inherit;width:100%;padding:10px;border:1px solid #b9cac5;border-radius:7px;background:white;color:#182c33}#comments textarea{min-height:110px;resize:vertical}#comments button{font:inherit;padding:9px 16px;border:0;border-radius:7px;background:#16685d;color:white;cursor:pointer;margin-top:12px}#comments button:disabled{opacity:.6;cursor:wait}#comments .comment{padding:15px 0;border-bottom:1px solid #dbe4e3}#comments .comment p{white-space:pre-wrap;overflow-wrap:anywhere}#comments .comment time{font-size:12px;color:#596b70;margin-left:10px}#comments .comment strong{overflow-wrap:anywhere}#comments-status{font-size:14px;color:#596b70}#comments .comments-note{font-size:13px;color:#596b70}@media print{#comments form,#comments-more{display:none}}
  </style><h2>Comments &amp; additions</h2><p class="comments-note">Add a correction, idea or next step. Your name and comment will be visible to everyone with this page. Names are self-reported.</p><div id="comments-list"></div><button id="comments-more" type="button" hidden>Load earlier comments</button><p id="comments-status" role="status" aria-live="polite">Loading comments…</p><form id="comments-form"><label for="comment-name">Your name</label><input id="comment-name" name="name" autocomplete="name" required maxlength="80"><label for="comment-body">Comment</label><textarea id="comment-body" name="body" required maxlength="4000"></textarea><button type="submit">Post comment</button></form>`;
  (document.querySelector('main') || document.body).append(section);
  const list = section.querySelector('#comments-list');
  const status = section.querySelector('#comments-status');
  const more = section.querySelector('#comments-more');
  const form = section.querySelector('form');
  const endpoint = '/api/aiside/comments?meeting=' + encodeURIComponent(meeting);
  let before = null;
  function render(comment) {
    const item = document.createElement('article'); item.className = 'comment';
    const name = document.createElement('strong'); name.textContent = comment.name;
    const date = document.createElement('time'); date.dateTime = comment.created_at;
    date.textContent = new Date(comment.created_at).toLocaleString();
    const body = document.createElement('p'); body.textContent = comment.body;
    item.append(name, date, body); return item;
  }
  async function load(older = false) {
    more.disabled = true;
    try {
      const response = await fetch(endpoint + (older && before ? '&before=' + before : ''));
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      const fragment = document.createDocumentFragment();
      data.comments.forEach(c => fragment.append(render(c)));
      if (older) list.prepend(fragment); else list.replaceChildren(fragment);
      before = data.before; more.hidden = !before;
      status.textContent = list.children.length ? '' : 'No comments yet. Add the first one below.';
    } catch (error) { status.textContent = error.message || 'Could not load comments. Please try again.'; }
    finally { more.disabled = false; }
  }
  more.addEventListener('click', () => load(true));
  form.addEventListener('submit', async event => {
    event.preventDefault(); const button = form.querySelector('button'); button.disabled = true;
    status.textContent = 'Posting…';
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.elements.name.value, body: form.elements.body.value }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      list.append(render(data.comment)); form.elements.body.value = ''; status.textContent = 'Comment posted.';
    } catch (error) { status.textContent = error.message || 'Could not post. Your text is still here; please try again.'; }
    finally { button.disabled = false; }
  });
  load();
})();
