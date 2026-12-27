import * as THREE from 'three';

const channel = 'gardens-scene-v1';
let frames = 0;
let sampledAt = performance.now();
let readySent = false;
let lighting = 'day';
const send = data => parent.postMessage({channel, ...data}, '*');

const previous = THREE.Scene.prototype.onBeforeRender;
THREE.Scene.prototype.onBeforeRender = function(renderer, scene, camera, ...args) {
  previous?.call(this, renderer, scene, camera, ...args);
  frames++;
  if (!readySent) {
    readySent = true;
    requestAnimationFrame(() => {
      const input = document.getElementById('spin');
      if (input) {input.checked = true; input.dispatchEvent(new Event('change',{bubbles:true}));}
      else {const button = document.getElementById('bOrbit'); if (button?.getAttribute('aria-pressed') !== 'true') button?.click();}
    });
    send({ready:true});
  }
  const now = performance.now();
  if (now - sampledAt < 1000) return;
  let objects = 0;
  this.traverse(object => {
    if (object.isMesh) objects += object.isInstancedMesh ? object.count : 1;
  });
  send({ready:true, objects, fps:Math.round(frames * 1000 / (now - sampledAt))});
  frames = 0; sampledAt = now;
};

function click(...ids) {
  const button = ids.map(id => document.getElementById(id)).find(Boolean);
  if (!button) return false;
  button.click(); return true;
}
window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.channel !== channel) return;
  const action = event.data.action;
  if (action === 'reset') {
    click('reset','bReset');
  } else if (action === 'orbit') {
    const input = document.getElementById('spin');
    if (input) {input.checked = !input.checked; input.dispatchEvent(new Event('change',{bubbles:true}));}
    else click('bOrbit');
  } else if (action === 'wire') {
    const input = document.querySelector('input#wire');
    if (input) {input.checked = !input.checked; input.dispatchEvent(new Event('change',{bubbles:true}));}
    else click('wire','wireBtn','bWire');
  } else if (action === 'day' || action === 'dusk') {
    const hasDayButton = document.getElementById('day') || document.getElementById('bDay');
    if (hasDayButton) click(action, action === 'day' ? 'bDay' : 'bDusk');
    else if (lighting !== action) click('bDusk');
    lighting = action;

  }
});

window.addEventListener('error', () => send({error:true}));
