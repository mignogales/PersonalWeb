(() => {
  'use strict';
  const root = '/apps/gardens/';
  const visionTrial = true;
  const collectionQuery = '';
  if (visionTrial) {
    document.getElementById('collection-title').textContent = 'The collection';
    document.querySelectorAll('#garden-view a[href="/apps/gardens/"]').forEach(a => a.href = '/apps/gardens/');
    document.querySelectorAll('a[href="/apps/detailed-gardens/?walk=1"]').forEach(a => a.href = '/apps/detailed-gardens/?walk=1');
  }
  const list = document.getElementById('garden-list');
  const count = document.getElementById('collection-count');
  const collectionLabels = {
    flash: 'Flash',
    nano: 'Nano',
  };
  let gardens = [];
  let filter = 'all';
  let modelFilter = 'all';
  let activeGarden;
  let activeDraft;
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
  function renderCards() {
    list.replaceChildren();
    const visible = gardens.filter(g => {
      if (!matchesModel(g)) return false;
      if (filter === 'ready') return liveDrafts(g).length > 0;
      if (filter === 'building') return liveDrafts(g).length === 0;
      return true;
    });
    visible.forEach(garden => {
      const versions = liveDrafts(garden);
      const ready = versions.length > 0;
      const card = node(ready ? 'a' : 'article', `garden-card${ready ? '' : ' is-building'}`);
      if (ready) { card.href = `${root}?${collectionQuery}garden=${encodeURIComponent(garden.id)}`; card.setAttribute('aria-label',`Explore ${garden.name}`); }
      const image = node('div','card-image');
      const preview = ready && garden.thumbnail;
      if (preview) {
        const thumbnail = document.createElement('img');
        thumbnail.src = root + preview; thumbnail.alt = displayName(garden) + ', a miniature voxel garden';
        thumbnail.loading = 'lazy'; thumbnail.width = 960; thumbnail.height = 640;
        image.append(thumbnail);
      } else image.append(unfinishedArt(garden));
      const copy = node('div','card-copy');
      copy.append(node('p','card-number',`GARDEN ${String(garden.number).padStart(2,'0')} / ${garden.season}`),node('h3','',displayName(garden)),node('p','card-description',garden.description));
      copy.append(node('p','card-model',garden.model || versions.at(-1)?.model || 'Qwen'));
      const bottom = node('div','card-bottom');
      bottom.append(node('span','',ready ? 'Detailed 3D garden' : 'A new world is growing'),node('strong','',ready ? 'Enter garden ↗' : 'Coming soon'));
      copy.append(bottom); card.append(image,copy); list.append(card);
    });
    document.getElementById('empty-state').hidden = visible.length !== 0;
    const ready = visible.filter(g => liveDrafts(g).length > 0).length;
    const building = visible.length - ready;
    count.textContent = `${ready} ${ready === 1 ? 'garden' : 'gardens'} ready to explore${building ? ` · ${building} in progress` : ''}`;
  }
  function selectDraft(draft, updateUrl = true) {
    if (!draft?.page) return;
    const versions = liveDrafts(activeGarden);
    const index = versions.findIndex(v => v.id === draft.id);
    if (index < 0) return;
    activeDraft = draft;
    document.getElementById('view-number').textContent = `Garden ${String(activeGarden.number).padStart(2,'0')}`;
    const collectionLabel = collectionLabels[activeGarden.collection];
    document.querySelectorAll('#garden-view a[href*="walk=1"]').forEach(link => {
      link.href = '/apps/detailed-gardens/?walk=1';
      link.textContent = 'Walk all eight gardens ↗';
      if (collectionLabel) {
        link.href += '&manifest=/apps/detailed-gardens/' + activeGarden.collection + '/manifest.json';
        link.textContent = 'Walk the eight ' + collectionLabel + ' gardens ↗';
      }
    });
    document.getElementById('view-credit').textContent = `Built with local ${draft.model || 'Qwen'}`;
    const status = document.getElementById('frame-status');
    status.textContent = 'Opening the gate…'; status.hidden = false;
    const holder = document.getElementById('frame-holder');
    holder.querySelectorAll('iframe,img').forEach(element => element.remove());
    const frame = document.createElement('iframe');
    frame.src = draft.viewer_page || draft.page;
    activeFrame = frame;
    document.getElementById('scene-objects').textContent = '—';
    document.getElementById('scene-fps').textContent = '—'; frame.title = `${activeGarden.name}, interactive 3D scene`;
    frame.setAttribute('sandbox','allow-scripts allow-same-origin'); frame.setAttribute('allow','fullscreen');
    frame.allowFullscreen = true;
    frame.addEventListener('load', () => { if (activeDraft === draft && frame.isConnected) status.hidden = true; });
    holder.append(frame);
    if (updateUrl) {
      const url = new URL(location.href); url.searchParams.set('garden',activeGarden.id); url.searchParams.delete('draft');
      history.pushState(null,'',url);
    }
  }
  function showGarden(garden) {
    const versions = liveDrafts(garden);
    if (!versions.length) { showCollection(); return; }
    activeGarden = garden;
    document.body.classList.add('viewing-garden');
    document.getElementById('collection').hidden = true;
    document.getElementById('garden-view').hidden = false;
    document.getElementById('view-title').textContent = displayName(garden);
    document.getElementById('view-description').textContent = garden.description;
    document.title = `${garden.name} · Gardens`;
    selectDraft(versions.at(-1),false);
    const url = new URL(location.href);
    if (url.searchParams.has('draft')) {url.searchParams.delete('draft'); history.replaceState(null,'',url);}
  }
  function showCollection() {
    document.body.classList.remove('viewing-garden');
    document.getElementById('collection').hidden = false;
    document.getElementById('garden-view').hidden = true;
    document.getElementById('frame-holder').querySelectorAll('iframe').forEach(frame => frame.remove());
    activeGarden = undefined; activeDraft = undefined; activeFrame = undefined;
    document.title = 'Gardens · Miguel Nogales';
  }
  async function load() {
    const error = document.getElementById('load-error'); error.hidden = true;
    try {
      const response = await fetch(root + (visionTrial ? 'catalog-vision.json' : 'catalog.json'), {cache:'no-cache'});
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
      item.setAttribute('aria-selected', String(item === button));
      item.classList.toggle('active', item === button);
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
    if (Number.isFinite(data.fps) && data.fps >= 0) document.getElementById('scene-fps').textContent = Math.round(data.fps);
    if (data.ready) document.getElementById('frame-status').hidden = true;
    if (data.error) {const status=document.getElementById('frame-status'); status.hidden=false; status.textContent='This garden encountered a scene error.';}
  });
  load();
})();
