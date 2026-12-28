// 두 방의 벽·창·칠판·가구·문. 조준용 상자(aim)도 함께 만듭니다.
import * as THREE from 'three';
import { ROOMS, WALLS, FURNITURE, BOARD_Z, WALL_H, DOOR, FIXTURES, FLOORS, SHELF_TIERS, HEATER, WINDOWS } from './layout.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, box, cyl, FONT } from './models.js';
import { buildOutside } from './outside.js';
import { textTexture, floorTexture, wainscotTexture, planarUV } from './textures.js';
import { indicatorColor } from './chem.js';

// 조준용 상자는 삼각형 대신 상자 수식으로 판정합니다. 조준선이 삼각형 이음매를 지나면 빠져나가기 때문입니다.
const inv = new THREE.Matrix4(), localRay = new THREE.Ray();
export function solidAim(mesh) {
  mesh.geometry.computeBoundingBox();
  mesh.raycast = (rc, hits) => {
    localRay.copy(rc.ray).applyMatrix4(inv.copy(mesh.matrixWorld).invert());
    const point = localRay.intersectBox(mesh.geometry.boundingBox, new THREE.Vector3());
    if (!point) return;
    point.applyMatrix4(mesh.matrixWorld);
    const distance = rc.ray.origin.distanceTo(point);
    if (distance >= rc.near && distance <= rc.far) hits.push({ distance, point, object: mesh });
  };
  return mesh;
}

const flat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 });

// 움직이지 않는 조각을 재질별로 한 메시로 합쳐 그리기 횟수를 줄입니다.
function mergeStatic(scene, pieces) {
  const byMat = new Map();
  for (const m of pieces) {
    m.updateMatrix();
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push(m.geometry.applyMatrix4(m.matrix));
  }
  for (const [mat, geos] of byMat) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.receiveShadow = true;
    scene.add(m);
  }
}

// 가구와 벽 아래의 부드러운 그늘. 모두 한 메시이고, 꼭짓점 투명도로 번지게 해 텍스처가 없습니다.
function contactShadows() {
  const pos = [], col = [], idx = [];
  const soft = (b, alpha, out, inset) => {
    const xs = [b.minX - out, b.minX + inset, b.maxX - inset, b.maxX + out], zs = [b.minZ - out, b.minZ + inset, b.maxZ - inset, b.maxZ + out], n = pos.length / 3;
    for (let i = 0; i < 16; i++) {
      const c = i % 4, r = i >> 2, inner = c % 3 && r % 3;
      pos.push(xs[c], 0.003, zs[r]); col.push(0.16, 0.12, 0.08, inner ? alpha : 0);
      if (c < 3 && r < 3) idx.push(n + i, n + i + 4, n + i + 1, n + i + 1, n + i + 4, n + i + 5);
    }
  };
  FURNITURE.forEach((b) => soft(b, 0.62, 0.2, 0.14));
  WALLS.forEach((b) => soft(b, 0.5, 0.3, 0));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
}

const panel = (w, h, tex, x, y, z, ry) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  m.position.set(x, y, z); m.rotation.y = ry;
  return m;
};

const signTexture = (text) => textTexture(512, 160, (g, w, h) => {
  g.fillStyle = '#2f7d68'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = '#fff'; g.font = `700 88px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 5);
});

// 칠판의 색깔표. 시작 화면에서 비커 너머로 보이므로 폰에서도 숫자가 읽히게 크게 씁니다.
const boardTexture = () => textTexture(1024, 420, (g, w, h) => {
  g.fillStyle = '#2b5547'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f3f3e6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 44px ${FONT}`; g.fillText('어떤 색이 될까? 먼저 예상해 보세요', w / 2, 38);
  const X = 168, STEP = 58, cells = (id, y, size) => { for (let pH = 1; pH <= 13; pH++) { g.fillStyle = indicatorColor(id, pH); g.fillRect(X + (pH - 1) * STEP, y, STEP - 3, size); } };
  const name = (t, y) => { g.fillStyle = '#f3f3e6'; g.font = `700 38px ${FONT}`; g.fillText(t, 88, y); };
  g.font = `700 32px ${FONT}`;
  [['산성', 1, 5], ['중성', 6, 8], ['염기성', 9, 13]].forEach(([t, a, b]) => {
    g.fillStyle = 'rgba(243,243,230,.16)'; g.fillRect(X + (a - 1) * STEP, 74, (b - a + 1) * STEP - 3, 44);
    g.fillStyle = '#f3f3e6'; g.fillText(t, X + ((a + b - 1) / 2) * STEP, 97);
  });
  // 두 색 줄은 아래쪽에 둡니다. 폰 시작 화면에서는 칠판 위쪽이 화면 밖이거나 버튼에 가려집니다.
  cells('btb', 186, 50); name('BTB', 212);
  cells('cabbage', 246, 104); name('양배추', 299);
  name('pH', 384); g.font = `700 42px ${FONT}`; for (let pH = 1; pH <= 13; pH++) g.fillText(pH, X + (pH - 0.5) * STEP, 384);
});

const posterTexture = () => textTexture(512, 700, (g, w, h) => {
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0a13a'; g.fillRect(0, 0, w, 120);
  g.fillStyle = '#fff'; g.font = `700 58px ${FONT}`; g.textAlign = 'center'; g.fillText('실험실 약속', w / 2, 80);
  g.fillStyle = '#39474d'; g.font = `600 36px ${FONT}`; g.textAlign = 'left';
  ['맛보거나 냄새 맡지 않기', '보안경과 장갑 쓰기', '뛰지 않고 걷기', '쓴 비커는 바로 씻기', '끝나면 손 씻기'].forEach((t, i) => g.fillText(`${i + 1}. ${t}`, 40, 215 + i * 98));
});

// 삼발이와 세라믹판, 램프 몸통. 움직이지 않아 벽과 함께 합칩니다.
function buildHeater(fixed) {
  const { x, z, y } = HEATER, T = 0.9;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.004, 6, 24).rotateX(Math.PI / 2), MAT.metal);
  ring.position.set(x, y - 0.01, z);
  fixed.push(ring, box(HEATER.size, 0.006, HEATER.size, MAT.white, x, y - 0.006, z));
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3, leg = cyl(0.0035, 0.0035, y - T - 0.01, MAT.metal, x + Math.cos(a) * 0.062, T, z + Math.sin(a) * 0.062, 6);
    fixed.push(leg);
  }
  fixed.push(cyl(0.024, 0.036, 0.022, flat('#8fbccb'), x, T + 0.018, z, 20), cyl(0.036, 0.033, 0.018, flat('#b79ad0'), x, T, z, 20), cyl(0.012, 0.012, 0.012, MAT.metal, x, T + 0.04, z, 14), cyl(0.004, 0.004, 0.012, MAT.white, x, T + 0.052, z, 8));
}

// 알코올램프의 뚜껑과 불꽃
function createLamp(scene) {
  const { x, z } = HEATER, T = 0.9, group = new THREE.Group();
  const cap = cyl(0.012, 0.015, 0.03, MAT.plastic, 0, 0, 0, 16);
  const drop = (r, h, color, opacity) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.75, 0.16], [1, 0.36], [0.62, 0.64], [0.2, 0.88], [0, 1]].map(([a, b]) => new THREE.Vector2(a * r, b * h)), 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.position.set(x, T + 0.06, z);
    return m;
  };
  const outer = drop(0.013, 0.074, '#ff8a1f', 0.82), inner = drop(0.007, 0.045, '#fff0a8', 0.95);
  inner.renderOrder = 1;
  group.add(cap, outer, inner); scene.add(group);
  let off = 1; // 1 = 뚜껑이 덮인 상태
  return {
    update(t, dt, lit) {
      off = Math.max(0, Math.min(1, off + (lit ? -dt : dt) / 0.35));
      const k = off * off * (3 - 2 * off);
      cap.position.set(x + 0.11 * (1 - k), T + 0.015 + 0.037 * k + 0.05 * Math.sin(Math.PI * k), z);
      outer.visible = inner.visible = lit && off < 0.4;
      const f = 1 + 0.08 * Math.sin(t * 13) + 0.05 * Math.sin(t * 29);
      outer.scale.set(1 / f, f, 1 / f); inner.scale.set(1, 1 + 0.1 * Math.sin(t * 17), 1);
      outer.rotation.z = 0.05 * Math.sin(t * 7);
    },
  };
}

// 창 구멍을 남기고 북쪽 벽을 조각으로 나눕니다. 조준·충돌용 벽은 통짜 그대로입니다.
function wallWithWindows(b, mat) {
  const { xs, half, sill, top } = WINDOWS, d = b.maxZ - b.minZ, z = (b.minZ + b.maxZ) / 2, w = b.maxX - b.minX, x = (b.minX + b.maxX) / 2;
  const out = [box(w, sill, d, mat, x, 0, z), box(w, WALL_H - top, d, mat, x, top, z)], edges = [b.minX, ...xs.flatMap((c) => [c - half, c + half]), b.maxX];
  for (let i = 0; i < edges.length; i += 2) out.push(box(edges[i + 1] - edges[i], top - sill, d, mat, (edges[i] + edges[i + 1]) / 2, sill, z));
  return out;
}

export function buildWorld(scene, models, { shadows, glass }) {
  const aim = []; // 레이캐스트 대상
  const addAim = (mesh, data) => { solidAim(mesh); mesh.visible = false; mesh.userData = data; scene.add(mesh); mesh.updateMatrixWorld(true); aim.push(mesh); return mesh; };

  const fixed = []; // 마지막에 재질별로 합칠 조각
  const tiles = floorTexture(), ceiling = new THREE.MeshBasicMaterial({ color: '#dedcd0' }), lampMat = new THREE.MeshBasicMaterial({ color: '#fffdf0' });
  for (const f of FLOORS) {
    const w = f.maxX - f.minX + 0.15, d = f.maxZ - f.minZ, cx = (f.minX + f.maxX) / 2, cz = (f.minZ + f.maxZ) / 2;
    const floor = new THREE.Mesh(planarUV(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), 1.2), new THREE.MeshStandardMaterial({ map: tiles, color: f.room === 'lab' ? '#cdbfa6' : '#b9c6c0', roughness: 0.7 }));
    floor.position.set(cx, 0, cz);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceiling);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, WALL_H, cz);
    fixed.push(floor, ceil);
    addAim(box(w, 0.1, d, MAT.white, cx, -0.1, cz), { type: 'floor', room: f.room });
    for (const x of [cx - w / 4, cx + w / 4]) {
      fixed.push(box(1.2, 0.04, 0.24, lampMat, x, WALL_H - 0.05, cz));
    }
  }

  const ivory = flat('#e9e3d0'), band = new THREE.MeshStandardMaterial({ map: wainscotTexture(), roughness: 0.5 }), H = 0.95;
  WALLS.forEach((b, i) => {
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ, x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2;
    const lower = box(w + 0.012, H, d + 0.012, band, x, 0, z);
    planarUV(lower.geometry, H, H, lower.position);
    fixed.push(...(i === 0 ? wallWithWindows(b, ivory) : [box(w, WALL_H, d, ivory, x, 0, z)]), lower, box(w + 0.03, 0.09, d + 0.03, MAT.woodDark, x, 0, z));
    addAim(box(w, WALL_H, d, MAT.white, x, 0, z), { type: 'wall' });
  });
  // 문틀과 문 위 벽
  const doorZ = DOOR.hingeZ + DOOR.width / 2;
  fixed.push(box(0.15, WALL_H - DOOR.height - 0.02, DOOR.width + 0.02, ivory, DOOR.hingeX, DOOR.height + 0.02, doorZ));
  fixed.push(box(0.2, 0.06, DOOR.width + 0.16, MAT.woodDark, DOOR.hingeX, DOOR.height + 0.01, doorZ));
  for (const s of [-1, 1]) fixed.push(box(0.2, DOOR.height + 0.06, 0.07, MAT.woodDark, DOOR.hingeX, 0, doorZ + s * (DOOR.width / 2 + 0.035)));
  scene.add(panel(0.72, 0.225, signTexture('준비실'), ROOMS.lab.maxX - 0.012, 1.72, doorZ + 0.98, -Math.PI / 2));
  scene.add(panel(0.72, 0.225, signTexture('실험실'), ROOMS.prep.minX + 0.012, 1.72, doorZ + 0.98, Math.PI / 2));

  // 창틀. 유리는 PC에서만 옅은 한 메시로 넣고, 실내의 투명한 물건보다 먼저 그립니다
  const { xs, sill, top } = WINDOWS, panes = [];
  for (const x of xs) {
    fixed.push(box(1.92, 0.06, 0.1, MAT.white, x, 1.2, -2.96), box(1.92, 0.06, 0.06, MAT.white, x, 2.37, -2.97));
    for (const dx of [-0.93, 0, 0.93]) fixed.push(box(0.05, top - sill, 0.06, MAT.white, x + dx, sill, -2.97));
    panes.push(new THREE.PlaneGeometry(1.8, top - sill).translate(x, (sill + top) / 2, -3.02));
  }
  const outside = buildOutside();
  scene.add(outside);
  if (glass) {
    const pane = new THREE.Mesh(mergeGeometries(panes), new THREE.MeshBasicMaterial({ color: '#d4eaf2', transparent: true, opacity: 0.12, depthWrite: false }));
    pane.renderOrder = -1;
    scene.add(pane);
  }
  buildHeater(fixed);
  fixed.push(box(0.05, 1.42, 3.2, MAT.wood, -3.99, 0.93, BOARD_Z), box(0.1, 0.03, 3.1, MAT.woodDark, -3.93, 0.96, BOARD_Z));
  const board = panel(3.1, 1.27, boardTexture(), -3.95, 1.645, BOARD_Z, Math.PI / 2);
  board.material = new THREE.MeshBasicMaterial({ map: board.material.map }); // 색깔표가 조명에 물들지 않게
  scene.add(board);
  scene.add(panel(0.8, 1.09, posterTexture(), 1.6, 1.6, ROOMS.lab.maxZ - 0.012, Math.PI), panel(0.7, 0.96, posterTexture(), 6.1, 1.6, ROOMS.prep.minZ + 0.012, 0));

  for (const f of FIXTURES) {
    const { root } = models.create(f.slot);
    root.position.set(f.x, 0, f.z); root.rotation.y = f.rot;
    if (shadows) root.traverse((o) => { if (o.isMesh) { o.castShadow = f.slot !== 'prep_shelf'; o.receiveShadow = true; } });
    scene.add(root);
    if (f.slot === 'prep_shelf') {
      root.updateMatrixWorld(true);
      const place = (w, h, d, x, y, z, mat = MAT.white) => { const m = box(w, h, d, mat, x, y, z); m.applyMatrix4(root.matrixWorld); return m; };
      SHELF_TIERS.forEach((y) => addAim(place(1.96, 0.03, 0.42, 0, y - 0.03, 0), { type: 'fixture', id: f.id }));
      addAim(place(2, 2, 0.03, 0, 0, -0.21), { type: 'fixture', id: f.id });
      for (const x of [-0.98, 0.98]) addAim(place(0.04, 2, 0.45, x, 0, 0), { type: 'fixture', id: f.id });
      // 맨 아래 칸은 장식 상자로 채웁니다(물건을 놓지 않는 칸).
      ['#9ccdbd', '#e6c48a', '#a9c3dc', '#d9b3a6'].forEach((tone, i) => scene.add(place(0.38, 0.22 + (i % 3) * 0.05, 0.3, -0.72 + i * 0.48, SHELF_TIERS[0], -0.02, flat(tone))));
    } else {
      const [w, d] = f.slot === 'lab_table' ? [2.4, 1] : [1.6, 0.7];
      addAim(box(w, 0.9, d, MAT.white, f.x, 0, f.z), { type: 'fixture', id: f.id });
      if (f.slot === 'sink_unit') addAim(box(0.34, 0.36, 0.42, MAT.white, f.x + 0.38, 0.9, f.z - 0.1), { type: 'fixture', id: f.id });
    }
  }

  addAim(box(HEATER.size + 0.02, 0.02, HEATER.size + 0.02, MAT.white, HEATER.x, HEATER.y - 0.02, HEATER.z), { type: 'fixture', id: HEATER.id });
  addAim(box(0.1, 0.12, 0.1, MAT.white, HEATER.x, 0.9, HEATER.z), { type: 'lamp', id: HEATER.id });
  const lamp = createLamp(scene);

  mergeStatic(scene, fixed);
  scene.add(contactShadows());

  const door = new THREE.Group();
  door.position.set(DOOR.hingeX, 0, DOOR.hingeZ);
  door.add(models.create('lab_door').root);
  scene.add(door);
  const doorAim = box(0.9, 2.1, 0.07, MAT.white, 0.45, 0, 0);
  doorAim.visible = false; doorAim.userData = { type: 'door' };
  solidAim(doorAim); door.add(doorAim); aim.push(doorAim);
  const setDoor = (angle) => { door.rotation.y = -Math.PI / 2 + angle; door.updateMatrixWorld(true); };
  setDoor(0);

  scene.add(new THREE.HemisphereLight('#f1f6ff', '#e4d6bd', 2.3));
  const sun = new THREE.DirectionalLight('#ffe9c4', 1.7);
  sun.position.set(-1.5, 6, -5.5); sun.target.position.set(0.8, 0, 0.4);
  if (shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 14 });
    sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  }
  const fill = new THREE.DirectionalLight('#dcebff', 0.55);
  fill.position.set(3, 3, 6);
  scene.add(sun, sun.target, fill);
  return { aim, setDoor, lamp, outside: { calls: glass ? 2 : 1, triangles: outside.geometry.attributes.position.count / 3 + (glass ? panes.length * 2 : 0) } };
}
