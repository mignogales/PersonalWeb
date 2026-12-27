import * as THREE from 'three';
const footprints = {
    'jade-cloud-monastery': [55.5, 55.5, false],
    'moonwater-pavilion': [26.5, 26.5, true],
    'ember-maple-sanctuary': [55.5, 55.5, false],
    'wisteria-cascade': [34, 43, false, 0, -9],
    'snow-crane-retreat': [55, 55, false],
    'amber-dune-temple': [28, 28, true],
    'obsidian-rain-sanctuary': [54, 54, false],
    'coral-tide-pavilion': [52, 52, false]
  };


export function addWoodland(scene, entries) {
  const colliders = [];
  let seed = 172913;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const box = new THREE.BoxGeometry(1, 1, 1);
  function instances(geometry, color, rows, solid = false) {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({color}), rows.length);
    const transform = new THREE.Object3D();
    rows.forEach((r, i) => {
      transform.position.set(r[0], r[1], r[2]); transform.scale.set(r[3], r[4], r[5]);
      transform.rotation.y = r[6] || 0; transform.updateMatrix(); mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, new THREE.Color(color).multiplyScalar(.85 + random() * .3));
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingBox(); mesh.computeBoundingSphere();
    scene.add(mesh); if (solid) colliders.push(mesh);
  }
  const trunks = [], broad = [], pines = [], grass = [], shrubs = [];
  const occupied = [];
  const fencedGardens = entries.map(e => {
    const [rx,rz,round,ox=0,oz=0]=footprints[e.id]||[55,55,false];
    const r=e.rotation||0;
    return {x:e.x+64+ox*Math.cos(r)+oz*Math.sin(r),z:e.z+64-ox*Math.sin(r)+oz*Math.cos(r),rx,rz,round};
  });
  const columns=[...new Set(entries.map(e=>e.x+64))].sort((a,b)=>a-b);
  const crossings=columns.slice(1).map((x,i)=>(x+columns[i])/2);
  const halfWidth=Math.max(...columns.map(Math.abs))+94;
  const outside = (x, z) => !fencedGardens.some(g => {
    const dx=Math.abs(x-g.x), dz=Math.abs(z-g.z);
    return g.round ? (dx/(g.rx+3))**2+(dz/(g.rz+3))**2<1 : dx<g.rx+3&&dz<g.rz+3;
  });
  const clearPath = (x, z) => Math.abs(z) > 7 && !crossings.some(cx=>Math.abs(x-cx)<5) && !(columns.some(cx => Math.abs(x-cx)<5) && Math.abs(z)<36);
  for (let i = 0; i < 1250*entries.length && trunks.length < 70*entries.length; i++) {
    const x = (random() - .5) * (halfWidth*2-6), z = (random() - .5) * 298;
    if (!outside(x, z) || !clearPath(x, z) || occupied.some(p => Math.hypot(p[0] - x, p[1] - z) < 4)) continue;
    occupied.push([x, z]);
    const height = 5 + random() * 5, width = 2 + random() * 1.4;
    trunks.push([x, height * .29, z, .4 + random() * .25, height * .58, .45]);
    if (random() < .48) {
      pines.push([x, height * .64, z, width, height * .72, width]);
      pines.push([x, height * .86, z, width * .7, height * .55, width * .7]);
    } else {
      broad.push([x, height * .7, z, width, height * .32, width * .9, random() * Math.PI]);
      broad.push([x + .8, height * .65, z - .4, width * .7, height * .25, width * .8]);
    }
  }
  for (let i = 0; i < 850*entries.length; i++) {
    const x = (random() - .5) * (halfWidth*2), z = (random() - .5) * 304;
    if (!outside(x, z) || !clearPath(x, z)) continue;
    if (random() < .12) shrubs.push([x, .45, z, 1 + random(), .7 + random() * .4, 1 + random()]);
    else grass.push([x, .12, z, .12, .2 + random() * .3, .12, random() * Math.PI]);
  }
  instances(box, '#70513b', trunks, true);
  instances(new THREE.IcosahedronGeometry(1, 0), '#4f8045', broad);
  instances(new THREE.ConeGeometry(1, 1, 6), '#315e45', pines);
  instances(new THREE.IcosahedronGeometry(1, 0), '#638a48', shrubs);
  instances(box, '#91ab59', grass);
  return colliders;
}

// Hedges follow the planted courtyard, rather than the full allocated parcel.
export function addGardenHedge(scene, parcel) {
  const [rx, rz, rounded, ox = 0, oz = 0] = footprints[parcel.id] || [34, 34, false];
  const rows = [];
  if (rounded) {
    const count = Math.ceil(2 * Math.PI * Math.max(rx, rz) / 1.8);
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, x = Math.cos(a) * rx, z = Math.sin(a) * rz;
      if (z < -rz + 2 && Math.abs(x) < 4) continue;
      rows.push([x, z, Math.atan2(-rx * Math.sin(a), rz * Math.cos(a)), 2]);
    }
  } else {
    for (const side of [-1, 1]) {
      for (let z = -rz; z <= rz; z += 1.8) rows.push([side * rx, z, 0, 2]);
      for (let x = -rx; x <= rx; x += 1.8) {
        if (side === -1 && Math.abs(x) < 4) continue;
        rows.push([x, side * rz, Math.PI / 2, 2]);
      }
    }
  }
  const hedge = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.3, 1),
    new THREE.MeshLambertMaterial({color:'#47733d'}), rows.length);
  const transform = new THREE.Object3D(), rotation = parcel.rotation || 0;
  rows.forEach(([x, z, angle, length], i) => {
    transform.position.set(x + ox, .7, z + oz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
    transform.position.add(new THREE.Vector3(parcel.x + 64, 0, parcel.z + 64));
    transform.rotation.y = angle + rotation; transform.scale.set(1, 1, length);
    transform.updateMatrix(); hedge.setMatrixAt(i, transform.matrix);
  });
  hedge.instanceMatrix.needsUpdate = true; hedge.computeBoundingBox(); hedge.computeBoundingSphere();
  scene.add(hedge);
  // Continue the entrance approach from the inset gate to the shared promenade.
  const frontZ = oz - rz;
  const length = 56 + frontZ;
  const approach = new THREE.Mesh(new THREE.BoxGeometry(3, .1, length),
    new THREE.MeshLambertMaterial({color:'#e4d5b6'}));
  approach.position.set(ox, .05, frontZ - length / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
  approach.position.add(new THREE.Vector3(parcel.x + 64, 0, parcel.z + 64));
  approach.rotation.y = rotation; scene.add(approach);
  return [hedge];
}
