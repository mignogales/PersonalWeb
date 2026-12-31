(() => {
  'use strict';
  const root = '/apps/gardens/';
  const list = document.getElementById('garden-list');
  const count = document.getElementById('collection-count');
  const names = { original: 'Qwen 3.8 27B', flash: 'Qwen 3.8 Flash', nano: 'Mistral 5 Nano' };
  const modelName = garden => names[garden.collection || 'original'] || garden.model;
  const gardenURL = garden => root + '?garden=' + encodeURIComponent(garden.id);
  const manifestFolders = { original: 'qwen3.8-27b', flash: 'qwen3.8-flash', nano: 'nano' };
  function walkURL(collection) {
    const folder = manifestFolders[collection] || manifestFolders.original;
    return '/apps/detailed-gardens/?walk=1&manifest=/apps/detailed-gardens/' + folder + '/manifest.json';
  }
  let gardens = [];
  let filter = 'all';
  let modelFilter = 'all';
  let activeFrame;
  const displayName = garden => garden.name.split(" · ")[0];
  function liveDrafts(garden) { return (garden.drafts || []).filter(draft => draft.status === 'ready' && draft.page); }
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function unfinishedArt(garden) {
    const art = node('div', 'building-art');
    art.style.setProperty('--garden-sky', `${garden.palette[0]}44`);
    art.style.setProperty('--garden-mist', garden.palette[1]);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const rectangles = [[8,82,84,4,0],[18,78,64,4,0],[32,64,36,14,2],[25,59,50,5,0],[20,55,60,4,0],[30,51,40,4,0],[40,39,20,12,2],[30,35,40,4,0],[26,31,48,4,0],[35,27,30,4,0],[44,17,12,10,2],[36,13,28,4,0],[44,9,12,4,0],[48,3,4,6,2],[38,68,4,10,0],[58,68,4,10,0]];
    rectangles.forEach(([x,y,width,height,color]) => {
      const rect = document.createElementNS('http://www.w3.org/2000/svg','rect');
      Object.entries({x,y,width,height,fill:garden.palette[color]}).forEach(([k,v]) => rect.setAttribute(k,String(v)));
      svg.append(rect);
    });
    art.append(svg);
    return art;
  }
  function matchesModel(garden) {
    if (modelFilter === 'all') return true;
    if (modelFilter === 'original') return !garden.collection;
    return garden.collection === modelFilter;
  }
  // Native lazy loading can fetch several screens of 960px previews at once.
  const previews = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.src = target.dataset.src;
      previews.unobserve(target);
    }
  }, { rootMargin: '160px 0px' });
  function renderCards() {
    if (previews) previews.disconnect();
    list.replaceChildren();
    const matching = gardens.filter(matchesModel);
    const filters = document.querySelector('.filters');
    filters.hidden = !matching.some(g => !liveDrafts(g).length);
    const visible = matching.filter(garden => filters.hidden || filter === 'all' ||
      (filter === 'ready') === Boolean(liveDrafts(garden).length));
    const groups = new Map();
    for (const garden of visible) {
      const key = displayName(garden);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(garden);
    }

    // The catalog is ordered by model. Put the same brief side by side instead.
    const compare = modelFilter === 'all';
    list.classList.toggle('garden-grid', !compare);
    for (const [name, scenes] of groups) {
      let grid = list;
      if (compare) {
        const section = node('section', 'garden-group');
        const title = node('h2', '', name);
        title.prepend(node('span', '', String(scenes[0].number).padStart(2, '0')));
        grid = node('div', 'garden-grid');
        section.append(title, grid);
        list.append(section);
      }
      for (const garden of scenes) {
        const ready = liveDrafts(garden).length > 0;
        const card = node(ready ? 'a' : 'article', 'garden-card');
        if (ready) {
          card.href = gardenURL(garden);
          card.setAttribute('aria-label', 'Explore ' + name + ' by ' + modelName(garden));
        }
        const image = node('div', 'card-image');
        if (ready && garden.thumbnail) {
          const preview = node('img');
          preview.dataset.src = root + garden.thumbnail;
          if (previews) previews.observe(preview);
          else preview.src = preview.dataset.src;
          preview.alt = '';
          preview.decoding = 'async';
          preview.width = 960;
          preview.height = 640;
          image.append(preview);
        } else image.append(unfinishedArt(garden));
        const caption = node(compare ? 'h3' : 'h2', 'card-caption', compare ? modelName(garden) : name);
        caption.append(node('span', '', ready ? '→' : 'In progress'));
        card.append(image, caption);
        grid.append(card);
      }
    }
    document.getElementById('empty-state').hidden = visible.length !== 0;
    count.textContent = groups.size + (groups.size === 1 ? ' garden' : ' gardens') +
      (compare ? ' · ' + visible.length + ' scenes' : '');
    const selected = modelFilter === 'all' ? 'original' : modelFilter;
    const walk = document.getElementById('walk-all');
    walk.href = walkURL(selected);
    walk.textContent = 'Walk all eight' + (compare ? ' Qwen gardens' : '') + ' →';
  }

  function showGarden(garden) {
    const draft = liveDrafts(garden).at(-1);
    if (!draft) return showCollection();
    const name = displayName(garden);
    document.getElementById('collection').hidden = true;
    document.getElementById('garden-view').hidden = false;
    document.getElementById('view-title').textContent = name;
    document.title = name + ' · ' + modelName(garden) + ' · Gardens';
    const models = document.getElementById('view-models');
    models.replaceChildren();
    for (const item of gardens.filter(g => displayName(g) === name && liveDrafts(g).length)) {
      const link = node('a', '', modelName(item));
      link.href = gardenURL(item);
      if (item === garden) link.setAttribute('aria-current', 'page');
      models.append(link);
    }
    const walk = document.querySelector('.viewer-footer a');
    walk.href = walkURL(garden.collection);
    walk.textContent = 'Walk all eight ' + modelName(garden) + ' gardens →';
    const status = document.getElementById('frame-status');
    status.textContent = 'Loading garden…';
    status.hidden = false;
    activeFrame?.remove();
    const frame = node('iframe');
    frame.src = draft.viewer_page || draft.page;
    activeFrame = frame;
    document.getElementById('scene-objects').textContent = '—';
    document.getElementById('scene-fps').parentElement.hidden = true;
    frame.title = name + ' by ' + modelName(garden) + ', interactive 3D scene';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.setAttribute('allow', 'fullscreen');
    frame.allowFullscreen = true;
    frame.addEventListener('load', () => { if (frame === activeFrame) status.hidden = true; });
    document.getElementById('frame-holder').append(frame);
    const url = new URL(location.href);
    if (url.searchParams.has('draft')) {
      url.searchParams.delete('draft');
      history.replaceState(null, '', url);
    }
  }

  function showCollection() {
    document.getElementById('collection').hidden = false;
    document.getElementById('garden-view').hidden = true;
    activeFrame?.remove();
    activeFrame = undefined;
    document.title = 'Gardens · Miguel Nogales';
  }
  async function load() {
    const error = document.getElementById('load-error'); error.hidden = true;
    try {
      const response = await fetch(root + 'catalog-vision.json');
      if (!response.ok) throw new Error('Catalog unavailable');
      gardens = (await response.json()).gardens;
      if (!Array.isArray(gardens)) throw new Error('Invalid catalog');
      renderCards();
      const selected = new URLSearchParams(location.search).get('garden');
      if (selected) {
        const garden = gardens.find(g => g.id === selected && liveDrafts(g).length);
        if (garden) showGarden(garden);
        else { showCollection(); count.textContent = 'That garden is still growing. Explore the collection below.'; }
      }
    } catch { error.hidden = false; count.textContent = 'The collection is temporarily unavailable.'; }
  }
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click',() => {
    filter = button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    renderCards();
  }));
  document.querySelectorAll('[data-model]').forEach(button => button.addEventListener('click',() => {
    modelFilter = button.dataset.model;
    document.querySelectorAll('[data-model]').forEach(item => {
      item.setAttribute('aria-pressed', String(item === button));
    });
    renderCards();
  }));
  document.getElementById('retry').addEventListener('click',load);
  document.getElementById('fullscreen').addEventListener('click',async () => {
    const status = document.getElementById('frame-status');
    try { await document.getElementById('frame-holder').requestFullscreen(); }
    catch { status.textContent = 'Your browser could not open fullscreen. The garden is still interactive below.'; status.hidden = false; }
  });
  window.addEventListener('popstate',() => {
    const params = new URLSearchParams(location.search);
    const garden = gardens.find(g => g.id === params.get('garden') && liveDrafts(g).length);
    if (garden) showGarden(garden); else showCollection();
  });
  document.querySelectorAll('[data-scene-action]').forEach(button => button.addEventListener('click', () => {
    activeFrame?.contentWindow.postMessage({channel:'gardens-scene-v1',action:button.dataset.sceneAction}, '*');
  }));
  window.addEventListener('message', event => {
    if (!activeFrame || event.source !== activeFrame.contentWindow || event.data?.channel !== 'gardens-scene-v1') return;
    const data = event.data;
    if (Number.isFinite(data.objects) && data.objects >= 0) document.getElementById('scene-objects').textContent = Math.round(data.objects).toLocaleString();
    if (Number.isFinite(data.fps) && data.fps >= 0) {
      const rate = document.getElementById('scene-fps');
      rate.parentElement.hidden = false;
      rate.textContent = Math.round(data.fps);
    }
    if (data.ready) document.getElementById('frame-status').hidden = true;
    if (data.error) {const status=document.getElementById('frame-status'); status.hidden=false; status.textContent='This garden encountered a scene error.';}
  });
  load();
})();
