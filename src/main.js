import * as THREE from 'three';
import { SOLUTIONS, INDICATORS, SOLIDS, INITIAL_PROPS, TIPS, DOSES, BOTTLE_ML, DROPPER_ML, BEAKER_ML, JAR_COUNT, TUBE_ML } from './content/acid-base.js';
import { MATERIALS } from './content/materials.js';
import * as chem from './chem.js';
import * as L from './layout.js';
import { loadModels, createTube, labelMesh, cyl, MAT } from './models.js';
import { textTexture } from './textures.js';
import { actionAt, resumeAt, assistOrder, viewBlocked, smooth, CARD_DELAY_S } from './feel.js';
import { buildWorld, solidAim } from './world.js';
import { createControls, LOOK } from './controls.js';
import { createBubbles, createSolid, createStream, createImpact } from './effects.js';

const $ = (id) => document.getElementById(id);
const LITMUS = { red: ['빨강', '#d8344a'], blue: ['파랑', '#3558c0'], purple: ['보라', '#8a63b8'] };
const KIND = {
  bottle: { slot: 'reagent_bottle', r: 0.042, hit: [0.055, 0.17] },
  beaker: { slot: 'beaker_250ml', r: 0.055, hit: [0.06, 0.13] },
  dropper: { slot: 'dropper', r: 0.034, hit: [0.042, 0.18] },
  litmus: { slot: 'litmus_paper', r: 0.066, hit: [0.07, 0.04] },
  solid: { slot: 'reagent_bottle', r: 0.042, hit: [0.055, 0.17] },
  detector: { r: 0.036, hit: [0.05, 0.19] },
};
// 처음 들어 있는 양: 병·스포이트는 mL, 고체 병은 조각·스푼 수
const FULL = { bottle: BOTTLE_ML, dropper: DROPPER_ML, solid: JAR_COUNT };
// 용량 칩: 든 물건에 따라 mL·방울·개수 중 하나를 고릅니다
const DOSE_OF = { bottle: 'liquid', beaker: 'liquid', dropper: 'drop', solid: 'solid' };
const INNER = { r: 0.0358, bottom: 0.0065, top: 0.094 }; // 비커 안쪽: 액체를 그리는 범위
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const small = matchMedia('(pointer: coarse), (max-width: 820px)').matches;
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
renderer.shadowMap.enabled = !small;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9efe8');
const camera = new THREE.PerspectiveCamera(62, 1, 0.03, 170);
camera.rotation.order = 'YXZ';

const models = await loadModels('assets/models/');
const world = buildWorld(scene, models, { shadows: !small, glass: !small });
const stream = createStream(scene), impact = createImpact(scene, INNER.r);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// 물 나오는 곳과 물받이 바닥 높이. GLB 싱크대는 물받이가 더 깊고 수도꼭지가 낮습니다.
const sink = L.FIXTURES.find((f) => f.id === 'sink');
const TAP = { x: sink.x + 0.38, z: sink.z - 0.03, ...(models.status.sink_unit === 'glb' ? { top: 0.97, floor: 0.765 } : { top: 1.05, floor: 0.87 }) };

// ── 상태 ────────────────────────────────────────────────
const player = { ...L.PLAYER.start };
const door = { open: false, angle: 0, from: 0, to: 0, t: 1 };
let held = null, mode = 'free', paused = false, hintVisible = false, clock = 0, anim = null, queued = false;
const lamp = { lit: false };
const push = { w: 0, at: new THREE.Vector3(), cancelled: false }; // 「실험 순간」에 카메라가 다가간 정도
const contextLog = [];
const dose = { liquid: 0, drop: 0, solid: 0 };

const surfaceById = Object.fromEntries(L.SURFACES.map((s) => [s.id, s]));
const blobMat = new THREE.MeshBasicMaterial({
  transparent: true, opacity: small ? 0.5 : 0.3, depthWrite: false,
  map: textTexture(64, 64, (g) => {
    const s = g.createRadialGradient(32, 32, 14, 32, 32, 32);
    s.addColorStop(0, 'rgba(58,45,28,.9)'); s.addColorStop(1, 'rgba(58,45,28,0)');
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  }),
});
const blobGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);

const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
function createProp(def) {
  const k = KIND[def.kind], info = SOLUTIONS[def.id] || INDICATORS[def.id] || SOLIDS[def.id];
  const p = { def, id: def.id, kind: def.kind, name: def.name || info.name, call: info?.call || def.name || info.name, r: k.r, group: new THREE.Group(), placedOn: null };
  const { root, parts } = def.kind === 'detector' ? createTube(SOLUTIONS[def.solution].tint) : models.create(k.slot, info ? { liquid: info.tint, cap: info.cap } : {});
  p.parts = parts;
  p.group.add(root);
  if (def.kind === 'bottle' || def.kind === 'solid') p.group.add(labelMesh(info.name, info.cap, { r: 0.0356, h: 0.064, y: 0.049 }));
  if (def.kind === 'dropper') {
    // 스포이트 받침: 놓여 있을 때만 보입니다
    p.stand = new THREE.Group().add(cyl(0.028, 0.03, 0.04, MAT.white), labelMesh(info.short, info.tint, { r: 0.0302, h: 0.036, y: 0.021 }));
    root.position.y = 0.012;
    p.group.add(p.stand);
  }
  if (def.kind === 'detector') {
    p.stand = new THREE.Group().add(cyl(0.028, 0.03, 0.04, MAT.white), labelMesh('석회수', SOLUTIONS[def.solution].cap, { r: 0.0302, h: 0.036, y: 0.021 }));
    root.position.y = 0.012;
    p.bubbles = createBubbles(0.011); p.bubbles.mesh.position.y = 0.012;
    p.group.add(p.stand, p.bubbles.mesh);
    p.bubbling = 0;
  }
  if (def.kind === 'beaker') {
    p.liquid = new THREE.Mesh(new THREE.CylinderGeometry(INNER.r, INNER.r, 1, 28).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.93, roughness: 0.2, emissiveIntensity: 0.22 }));
    p.liquid.position.y = INNER.bottom; p.liquid.renderOrder = 1;
    // 액체 → 안쪽의 거품·고체 → 액체의 깊이만 → 유리 순서로 그려, 속이 보이면서도 유리 뒷면이 색을 흐리지 않게 합니다
    p.liquid.material.depthWrite = false;
    const depth = new THREE.Mesh(p.liquid.geometry, depthOnly);
    depth.renderOrder = 2.5; p.liquid.add(depth);
    p.solids = {};
    p.bubbles = createBubbles(INNER.r);
    p.group.add(p.liquid, p.bubbles.mesh);
    p.level = p.surge = p.revealAt = 0;
  }
  p.blob = new THREE.Mesh(blobGeo, blobMat);
  p.blob.scale.setScalar(k.r * 1.15); p.blob.position.y = 0.0015;
  p.hit = solidAim(cyl(k.hit[0], k.hit[0], k.hit[1], MAT.white, 0, 0, 0, 12));
  p.hit.visible = false; p.hit.userData = { type: 'prop', prop: p };
  p.group.add(p.blob, p.hit);
  if (!small) p.group.traverse((o) => { if (o.isMesh && o.material !== blobMat) o.castShadow = !o.material.transparent; });
  scene.add(p.group);
  return p;
}
const props = INITIAL_PROPS.map(createProp);
const beakers = props.filter((p) => p.kind === 'beaker'), detectors = props.filter((p) => p.kind === 'detector');

function setPlaced(p, surface, x, z, rot) {
  p.placedOn = surface.id;
  p.group.position.set(x, surface.y, z);
  p.group.rotation.set(0, rot, 0); p.group.scale.setScalar(1);
  p.blob.visible = p.kind !== 'litmus';
  if (p.stand) p.stand.visible = true;
  p.group.updateMatrixWorld(true);
}
const facing = (surface) => (surface.id.startsWith('shelf') ? -Math.PI / 2 : Math.round(player.yaw / (Math.PI / 2)) * (Math.PI / 2));

function reset(log = true) {
  held = null; anim = null; queued = false; lamp.lit = false; stream.hide(); impact.hide();
  for (const k of Object.keys(dose)) dose[k] = DOSES[k].start;
  for (const p of props) {
    const s = L.startSpot(p.def);
    setPlaced(p, s.surface, s.x, s.z, s.rot);
    p.remaining = FULL[p.kind];
    if (p.kind === 'beaker') { p.mix = chem.emptyMix(); p.litmus = null; p.level = p.surge = p.revealAt = 0; p.lastContextLabel = null; touch(p); }
    if (p.kind === 'detector') refill(p);
    if (p.kind === 'litmus') { p.result = null; p.parts.paper?.material.color.set('#a78bc4'); }
    p.fill = undefined;
  }
  if (log) logContext('전체 초기화', 'all');
}
// 검출관을 맑은 석회수로 채웁니다.
function refill(p) { p.mix = chem.addTo(chem.emptyMix(), 'components', p.def.solution, TUBE_ML); p.bubbling = 0; touch(p); }
// 병·스포이트 안의 남은 양이 부드럽게 줄어듭니다.
function updateRemaining(dt) {
  for (const p of props) {
    if (p.remaining === undefined || !p.parts.liquid) continue;
    const want = p.remaining / FULL[p.kind];
    p.fill = p.fill === undefined ? want : p.fill + (want - p.fill) * Math.min(1, dt * 6);
    p.parts.liquid.visible = p.fill > 0.004;
    p.parts.liquid.scale.y = Math.max(0.001, p.fill);
  }
}
// 내용물이 바뀐 비커의 계산값을 새로 적습니다.
function touch(b) {
  b.volume = chem.volumeOf(b.mix);
  b.pH = chem.pHOf(b.mix);
  b.color = chem.mixColor(b.mix, b.pH);
  b.turbidity = chem.turbidityOf(b.mix);
  b.empty = chem.isEmpty(b.mix);
}
const logContext = (label, targetId) => {
  contextLog.push({ label, targetId, t: Math.round(performance.now()) });
  if (contextLog.length > 30) contextLog.shift();
};

// ── 조준과 통합 버튼 ─────────────────────────────────────
const ray = new THREE.Raycaster();
ray.far = L.REACH;
const targets = () => [...world.aim, ...props.filter((p) => p !== held).map((p) => p.hit)];

// 「실험 순간」에 카메라가 비커 쪽으로 가는 비율
const pushRatio = (eye) => { const d = eye.distanceTo(push.at); return Math.max(0, Math.min(0.38 * d, d - 0.45)) / d; };
function placeCamera() {
  camera.position.set(player.x, L.PLAYER.eye, player.z);
  if (push.w > 0) camera.position.lerp(push.at, pushRatio(camera.position) * smooth(push.w));
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.updateMatrixWorld(true);
}
const centerOf = (p) => p.group.position.clone().add(V(0, KIND[p.kind].hit[1] / 2, 0));

const aimEuler = new THREE.Euler(0, 0, 0, 'YXZ');
function findHit() {
  // 카메라가 다가간 동안에도 조준은 원래 눈 위치에서 합니다
  const list = targets(), origin = V(player.x, L.PLAYER.eye, player.z), forward = V(0, 0, -1).applyEuler(aimEuler.set(player.pitch, player.yaw, 0));
  ray.set(origin, forward);
  const first = ray.intersectObjects(list, false)[0] || null;
  const wants = (p) => (held ? p.kind === 'beaker' : true);
  const type = first?.object.userData.type;
  if (type === 'door' || (type === 'lamp' && !held) || (type === 'prop' && wants(first.object.userData.prop))) return first;
  // 조준 보정: 조금 빗나가도 가장 가까운 물건을 잡되, 가려져 있으면 제외
  const near = assistOrder(props.filter((p) => p !== held && wants(p))
    .map((p) => { const dir = centerOf(p).sub(origin); return { p, dist: dir.length(), angle: dir.angleTo(forward), dir: dir.normalize() }; }), !!held, L.REACH);
  for (const c of near) {
    ray.set(origin, c.dir);
    const h = ray.intersectObjects(list, false)[0];
    if (h?.object === c.p.hit) return h;
  }
  return first;
}

function surfaceAt(hit) {
  const u = hit.object.userData;
  if (u.type === 'floor') return L.FLOORS.find((f) => f.room === u.room);
  if (u.type === 'prop') return surfaceById[u.prop.placedOn] || L.FLOORS.find((f) => f.room === L.roomOf(hit.point.x));
  if (u.type === 'lamp') return surfaceById[held.kind === 'beaker' ? L.HEATER.id : 'table-2'];
  if (u.type !== 'fixture') return null;
  const list = L.SURFACES.filter((s) => s.fixture === u.id);
  return list.filter((s) => s.y <= hit.point.y + 0.02).at(-1) || list[0];
}
const fixtureName = (id) => [...L.FIXTURES, L.HEATER].find((f) => f.id === id).name;
const surfaceName = (s) => (s.id === 'floor' ? '바닥' : fixtureName(s.fixture));
const heating = (b) => lamp.lit && b.placedOn === L.HEATER.id;

function findContext() {
  const none = { label: null, targetId: null, enabled: false, name: '' };
  const hit = findHit();
  if (!hit) return none;
  const u = hit.object.userData, prop = u.prop;
  const make = (label, targetId, name, run, extra) => ({ label, targetId, name, enabled: !!run, run, ...extra });
  if (u.type === 'door') return make(door.open ? '문 닫기' : '문 열기', 'door', L.roomOf(player.x) === 'lab' ? '준비실' : '실험실', toggleDoor);

  if (!held) {
    if (u.id === L.HEATER.id) return make(lamp.lit ? '뚜껑 덮기' : '불 켜기', 'lamp', '알코올램프', () => { lamp.lit = !lamp.lit; });
    if (!prop) return u.type === 'fixture' ? { ...none, name: fixtureName(u.id) } : none;
    if (prop.kind === 'beaker' && prop.placedOn === 'sink' && !prop.empty) return make('씻기', prop.id, prop.name, () => wash(prop));
    return make('집기', prop.id, prop.call, () => pick(prop));
  }
  if (prop?.kind === 'beaker') {
    const full = BEAKER_ML - prop.volume < 0.01, ok = (label, run) => make(label, prop.id, prop.name, run);
    if (held.remaining !== undefined) {
      if (held.remaining <= 0) return ok('다 썼어요');
      if (held.kind === 'solid') return ok('넣기', () => drop(prop));
      if (full) return ok('가득 찼어요');
      return held.kind === 'bottle' ? ok('붓기', () => pour(prop)) : ok('떨어뜨리기', () => drip(prop));
    }
    if (held.kind === 'detector') {
      if (chem.absorbable(held.mix).mmol < 1e-3) return ok('이미 뿌예요');
      return chem.gasReady(prop.mix) > 0 ? ok('CO₂ 통과시키기', () => pass(prop)) : ok('CO₂가 없어요');
    }
    if (held.kind === 'litmus' && !held.result && prop.volume > 0) return ok('담그기', () => dip(prop));
    if (held.kind === 'beaker' && held.volume > 0) return full ? ok('가득 찼어요') : ok('붓기', () => pour(prop));
  }
  const dirty = held.kind === 'beaker' ? !held.empty : held.kind === 'detector' && held.turbidity > 0;
  if (dirty && (u.id === 'sink' || prop?.placedOn === 'sink')) return make('씻기', 'sink', '싱크대', () => wash(held));
  const surface = surfaceAt(hit);
  if (!surface) return none;
  if (surface.id === L.HEATER.id && held.kind !== 'beaker') return make('비커만 올려요', surface.id, surfaceName(surface));
  const others = props.filter((p) => p !== held && p.placedOn === surface.id).map((p) => ({ x: p.group.position.x, z: p.group.position.z, r: p.r }));
  if (surface.id === 'table-2') others.push({ x: L.HEATER.x, z: L.HEATER.z, r: L.HEATER.clear }); // 삼발이 자리
  const spot = L.freeSpot(surface, hit.point.x, hit.point.z, held.r, others);
  return spot ? make('놓기', surface.id, surfaceName(surface), () => place(surface, spot), { spot: { ...spot, y: surface.y } }) : make('자리가 없어요', surface.id, surfaceName(surface));
}

function interact() {
  // 닿기 전에 또 누르면 한 번만 기억했다가 닿은 뒤에 합니다
  if (anim && !anim.hit) { queued = true; return true; }
  const c = findContext();
  if (!c.enabled) return false;
  logContext(c.label, c.targetId);
  const b = beakers.find((p) => p.id === c.targetId) || (held?.kind === 'beaker' ? held : null);
  if (b) b.lastContextLabel = c.label;
  c.run();
  updateHud();
  return true;
}

// ── 동작 ────────────────────────────────────────────────
function toggleDoor() {
  door.open = !door.open;
  door.from = door.angle; door.t = 0;
  // 플레이어 반대쪽으로 열어 몸에 부딪히지 않게 합니다
  door.to = door.open ? L.DOOR.openAngle * (L.roomOf(player.x) === 'lab' ? 1 : -1) : 0;
}
function pick(p) {
  held = p; p.placedOn = null; anim = null;
  p.blob.visible = false;
  if (p.stand) p.stand.visible = false;
}
function place(surface, spot) {
  const p = held;
  held = null; anim = null; stream.hide();
  setPlaced(p, surface, spot.x, spot.z, facing(surface));
}
// 계산은 물줄기·방울이 닿는 순간(commit)에 합니다. 결과가 원인보다 먼저 보이지 않게 하려는 것입니다.
function act(type, b, color, commit) {
  const again = anim?.type === type && anim.b === b;
  anim = { type, b, color, commit, t: again ? resumeAt(type, anim.t) : 0, hit: false, tipY: null, nextWave: 0 };
  push.at.copy(b === held ? V(TAP.x, TAP.floor + 0.05, TAP.z) : centerOf(b));
  // 앞에 놓인 병이 화면을 가리게 되면 다가가지 않습니다
  const eye = V(player.x, L.PLAYER.eye, player.z), cam = eye.clone().lerp(push.at, pushRatio(eye));
  push.cancelled = viewBlocked(cam, push.at, props.filter((p) => p !== held && p !== b).map((p) => ({ ...centerOf(p), r: KIND[p.kind].hit[0] })));
}
function changed(b) {
  b.litmus = null; touch(b);
  b.revealAt = clock + CARD_DELAY_S;
}
function pour(b) {
  const from = held, want = dose.liquid;
  act('pour', b, from.kind === 'beaker' ? from.color : SOLUTIONS[from.id].tint, () => {
    const before = chem.fizzOf(b.mix);
    if (from.kind === 'beaker') {
      chem.transfer(from.mix, b.mix, chem.pourAmount(want, from.volume, b.volume));
      changed(from);
    } else {
      const ml = chem.pourAmount(want, from.remaining, b.volume);
      from.remaining -= ml;
      chem.addTo(b.mix, 'components', from.id, ml);
    }
    changed(b);
    if (chem.fizzOf(b.mix) > before) b.surge = 1;
  });
}
function drip(b) {
  const from = held, want = dose.drop * DOSES.drop.unit;
  act('drip', b, INDICATORS[from.id].tint, () => {
    const ml = chem.pourAmount(want, from.remaining, b.volume);
    from.remaining -= ml;
    chem.addTo(b.mix, 'indicators', from.id, ml);
    changed(b);
  });
}
function drop(b) {
  const from = held, want = dose.solid;
  act('add', b, SOLIDS[from.id].tint, () => {
    const count = Math.min(want, from.remaining);
    from.remaining -= count;
    chem.addTo(b.mix, 'solids', from.id, count * SOLIDS[from.id].unit);
    changed(b);
  });
}
function pass(b) {
  const tube = held;
  act('pass', b, null, () => { chem.passGas(b.mix, tube.mix); touch(tube); tube.bubbling = 1.4; });
}
function dip(b) {
  const paper = held;
  act('dip', b, null, () => { b.litmus = paper.result = chem.litmusResult(b.pH); b.revealAt = clock + CARD_DELAY_S; });
}
function wash(b) {
  act('wash', b, '#bfe3f0', () => { if (b.kind === 'detector') refill(b); else { b.mix = chem.emptyMix(); changed(b); } });
}

// ── 매 프레임 ────────────────────────────────────────────
function stepWorld(dt) {
  const mv = controls.move();
  if (mv.x || mv.y) {
    push.cancelled = true;
    const s = L.PLAYER.speed * dt, sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    player.x += (mv.x * cos - mv.y * sin) * s;
    player.z += (-mv.x * sin - mv.y * cos) * s;
  }
  if (door.t < 1) {
    const t = Math.min(1, door.t + dt / 0.9), angle = door.from + (door.to - door.from) * smooth(t);
    // 닫히는 길에 사람이 서 있으면 비킬 때까지 기다립니다
    if (!L.doorHits(player.x, player.z, angle)) { door.t = t; door.angle = angle; }
  }
  Object.assign(player, L.resolve(player.x, player.z, door.angle));
}

const base = V(), goal = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
const surfaceY = (b) => b.group.position.y + INNER.bottom + b.level;
// 연출 시간을 진행하고, 닿는 순간 계산을 반영합니다.
function updateAction(dt) {
  const show = anim && !push.cancelled && !calm.matches && anim.t < 0.9 && anim.b !== held;
  push.w = Math.max(0, Math.min(1, push.w + (show ? dt / 0.3 : -dt / (push.cancelled ? 0.1 : 0.32))));
  if (!anim) return;
  anim.t += dt;
  const a = anim, s = actionAt(a.type, a.t), at = a.b.group.position;
  stream.hide(); a.tipY = null;
  const washing = a.type === 'wash', x = washing ? TAP.x : at.x, z = washing ? TAP.z : at.z;
  const top = washing ? TAP.top : at.y + (a.type === 'pour' ? 0.16 : 0.15), bottom = washing ? TAP.floor : surfaceY(a.b);
  if (a.type !== 'dip' && a.type !== 'pass' && s.falling) {
    a.tipY = top - (top - bottom) * s.tip;
    if (a.type === 'drip' || a.type === 'add') stream.drip(x, a.tipY, z, a.color);
    else stream.pour(x, top, a.tipY, z, a.color, clock, washing ? 0.009 : 0.0045);
  }
  if (s.contact && !a.hit) {
    a.hit = true; a.commit();
    if (!washing && a.type !== 'pass') impact.hit(x, bottom, z, a.color || a.b.color, a.type === 'dip' ? 0.3 : a.type === 'drip' ? 0.75 : 1, a.b.volume > 0 ? a.b.color : null);
    a.nextWave = a.t + 0.2;
    if (queued) { queued = false; interact(); if (anim !== a) return; }
  } else if (a.type === 'pour' && s.falling && a.hit && a.t > a.nextWave) {
    impact.hit(x, bottom, z, a.color, 0.8); a.nextWave = a.t + 0.2;
  }
  if (s.done) anim = null;
}
let lift = 0; // 폰에서 용량 칩이 나오면 든 물건을 비켜 줍니다(세로는 위로, 가로는 왼쪽으로)
function updateHeld(dt) {
  lift += ((doseShown() ? 1 : 0) - lift) * Math.min(1, dt * 9);
  if (!held) return;
  // 평소 위치: 눈 가까이에 작게 두어 가구에 파묻히지 않게 합니다
  const D = 0.3, halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * D, halfW = halfH * camera.aspect;
  let side = Math.min(0.13, halfW * 0.55);
  // 낮은 화면에서는 칩이 버튼 왼쪽에 오므로, 칩 왼쪽 끝(오른쪽에서 296px)보다 안쪽으로 비킵니다
  if (innerHeight <= 520) side += (Math.min(side, (1 - 664 / innerWidth) * halfW) - side) * lift;
  base.set(side, -halfH * (camera.aspect < 1 ? 0.62 - 0.32 * lift : 0.84), -D);
  if (held.kind === 'litmus') base.y += 0.05;
  q1.setFromEuler(e1.set(held.kind === 'litmus' ? player.pitch + 1.0 : player.pitch * 0.6, player.yaw - Math.atan(base.x / D), 0));
  camera.localToWorld(base);
  let k = 0;
  if (anim) {
    k = actionAt(anim.type, anim.t).reach;
    const right = V(Math.cos(player.yaw), 0, -Math.sin(player.yaw)), at = anim.b.group.position;
    let tilt = 0;
    if (anim.type === 'pour') {
      const h = held.kind === 'beaker' ? 0.11 : 0.15, edge = held.kind === 'beaker' ? 0.041 : 0.016;
      tilt = 1.85;
      goal.copy(at).addScaledVector(right, h * Math.sin(tilt) + edge * Math.cos(tilt)); goal.y += 0.21;
    } else if (anim.type === 'drip') {
      goal.copy(at); goal.y += 0.15;
    } else if (anim.type === 'add') {
      tilt = 1.7;
      goal.copy(at).addScaledVector(right, 0.15); goal.y += 0.2;
    } else if (anim.type === 'pass') {
      goal.copy(at).addScaledVector(right, 0.062); goal.y -= 0.02;
    } else if (anim.type === 'dip') {
      goal.copy(at); goal.y += 0.085;
    } else if (anim.b === held) {
      goal.set(TAP.x, TAP.floor + 0.01, TAP.z);
    } else k = 0;
    q2.setFromEuler(e1.set(anim.type === 'dip' ? 1.45 : 0, player.yaw, tilt));
    base.lerp(goal, k); q1.slerp(q2, k);
  }
  if (held.kind === 'litmus') paintLitmus(held);
  held.group.position.copy(base); held.group.quaternion.copy(q1);
  held.group.scale.setScalar(0.62 + 0.38 * k);
}
const paintLitmus = (p) => { if (p.result) p.parts.paper?.material.color.set(LITMUS[p.result][1]); };

function updateBeakers(dt) {
  for (const b of beakers) {
    // 반응이 이어지는 동안 계산값만 새로 적습니다. 카드 지연(revealAt)과 리트머스 결과는 그대로 둡니다
    if (chem.advance(b.mix, dt, { power: heating(b) ? MATERIALS.ethanol.burnW : 0 })) touch(b);
    chem.releaseGas(b.mix, dt);
    const want = (b.volume / BEAKER_ML) * (INNER.top - INNER.bottom) + (b.volume > 0 ? 0.004 : 0);
    b.level += (want - b.level) * Math.min(1, dt * 6);
    b.liquid.visible = b.volume > 0;
    b.liquid.scale.y = Math.max(0.0005, b.level);
    b.shown ||= new THREE.Color(b.color);
    b.shown.lerp(new THREE.Color(b.color), b.level < 0.002 ? 1 : Math.min(1, dt * 5));
    b.liquid.material.color.copy(b.shown); b.liquid.material.emissive.copy(b.shown);
    b.surge = Math.max(0, b.surge - dt / 1.1, Math.min(1, b.mix.rate * 1.5)); // 반응이 빠르면 거품이 높이 솟습니다
    b.bubbles.update(clock, chem.fizzOf(b.mix), INNER.bottom, INNER.bottom + b.level, b.surge);
    for (const id of new Set([...Object.keys(b.solids), ...Object.keys(b.mix.solids)])) {
      const m = SOLIDS[id];
      if (!b.solids[id]) { b.solids[id] = createSolid(m.shape, m.tint, INNER.r); b.group.add(b.solids[id].mesh); }
      const left = b.mix.solids[id] || 0, had = b.mix.added[id] || 1;
      b.solids[id].update(clock, dt, had / m.unit, left / had, b.mix.rate > 0, INNER.bottom, INNER.bottom + b.level);
    }
  }
  for (const t of detectors) {
    t.shown ||= new THREE.Color(t.color);
    t.shown.lerp(new THREE.Color(t.color), Math.min(1, dt * 2.5));
    t.cloud = (t.cloud ?? 0) + (t.turbidity - (t.cloud ?? 0)) * Math.min(1, dt * 2.5);
    const m = t.parts.liquid.material;
    m.color.copy(t.shown); m.emissive.copy(t.shown); m.opacity = 0.34 + 0.62 * t.cloud;
    t.bubbling = Math.max(0, t.bubbling - dt);
    t.bubbles.update(clock, t.bubbling > 0 ? 0.5 : 0, 0.004, 0.07);
  }
}

const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1f7a63', transparent: true, opacity: 0.8, depthWrite: false }));
ring.visible = false; ring.renderOrder = 1;
scene.add(ring);
const RING = { place: new THREE.Color('#0f7a5c'), aim: new THREE.Color('#ffb21a') };
// 조준한 물건의 유리 윤곽·뚜껑을 노랗게 밝힙니다. 액체 색은 건드리지 않습니다.
let lit = null;
function highlight(p) {
  if (p === lit) return;
  for (const [q, on] of [[lit, 0], [p, 1]]) {
    if (!q) continue;
    if (q.parts.glass) q.parts.glass.material.userData.glow.value = on;
    for (const k of ['cap', 'rubber', 'paper']) q.parts[k]?.material.emissive.set(on ? '#5a3500' : '#000000');
  }
  lit = p;
}

// ── HUD ─────────────────────────────────────────────────
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const tenth = (v) => Math.round(v * 10) / 10;
const ml = (v) => `${tenth(v)} mL`;
const leftText = (p) => (p.kind === 'solid' ? `${p.remaining}${SOLIDS[p.id].count}` : ml(p.remaining));
const doseGroup = () => (held ? DOSE_OF[held.kind] : null);
const doseShown = () => ['붓기', '떨어뜨리기', '넣기'].includes($('act-label').textContent) && !$('act').disabled && !$('act').hidden && !!doseGroup();
function setDose(value) {
  const g = doseGroup() || 'liquid';
  if (!DOSES[g].options.includes(value)) return false;
  dose[g] = value; updateHud();
  return true;
}
let doseHtml = '';
function updateDose() {
  const g = doseGroup(), show = doseShown();
  // 숨길 때는 버튼도 없애 두어 키보드로 들어갈 수 없게 합니다
  const html = show ? DOSES[g].options.map((v) => `<button type="button" data-dose="${v}" aria-pressed="${v === dose[g]}">${v}${DOSES[g].suffix || SOLIDS[held.id].count}</button>`).join('') : '';
  $('dose').hidden = !show;
  if (html !== doseHtml) $('dose').innerHTML = doseHtml = html;
}
$('dose').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.dose; if (v) { hideHint(); setDose(Number(v)); } });
let cardHtml = '';
function cardBeaker(targetId) {
  const aimed = beakers.find((b) => b.id === targetId);
  if (aimed) return aimed;
  if (held?.kind === 'beaker') return held;
  return beakers.filter((b) => !b.empty && b !== held).map((b) => ({ b, d: Math.hypot(b.group.position.x - player.x, b.group.position.z - player.z) }))
    .filter((o) => o.d < 1.6).sort((a, b) => a.d - b.d)[0]?.b;
}
function updateHud() {
  const c = findContext();
  $('act').hidden = !c.label;
  $('act').disabled = !c.enabled;
  setText($('act-label'), c.label || '');
  setText($('act-name'), c.label ? c.name : '');
  updateDose();
  $('cross').className = c.enabled ? 'on' : '';
  const aimed = c.enabled ? props.find((p) => p.id === c.targetId && p !== held) : null, mark = c.spot || aimed?.group.position;
  highlight(aimed || null);
  ring.visible = !!mark;
  if (mark) {
    ring.position.set(mark.x, mark.y + 0.003, mark.z); ring.scale.setScalar(c.spot ? held.r : aimed.r * 1.25);
    ring.material.color.copy(c.spot ? RING.place : RING.aim);
  }

  $('held').hidden = !held;
  if (held) setText($('held'), `${held.call}${held.remaining !== undefined ? ` · ${leftText(held)} 남음` : held.kind === 'detector' ? ` · ${held.turbidity > 0.05 ? '뿌옇게 변함' : '맑음'}` : held.result ? ` · ${LITMUS[held.result][0]}` : ''}`);

  const b = cardBeaker(c.targetId);
  $('card').hidden = !b;
  if (!b) return;
  // 색이 번지는 동안에는 예전 카드를 두고, 답(pH)은 마지막에 보여 줍니다
  if (clock < b.revealAt && b.cardHtml) { if (cardHtml !== b.cardHtml) $('card').innerHTML = cardHtml = b.cardHtml; return; }
  const list = (o, table) => Object.entries(o).map(([id, v]) => `${table[id].short || table[id].name} ${ml(v)}`).join(', ');
  const solids = Object.entries(b.mix.solids).map(([id, n]) => `${SOLIDS[id].name} ${Math.max(0.1, tenth(n / SOLIDS[id].unit))}${SOLIDS[id].count}`).join(', ');
  const gases = Object.entries(b.mix.gases).filter(([, n]) => n > 0).map(([id]) => `${MATERIALS[id].name} ${MATERIALS[id].formula}`).join(', ');
  const html = b.volume <= 0 ? `<b>${b.name}</b><div class="muted">${solids || '비었음'}</div>` : `<b>${b.name} · ${ml(b.volume)} · ${b.mix.tempC.toFixed(1)}°C</b>${heating(b) ? '<div class="hot">가열 중 · 뜨거워요</div>' : ''}
    <div class="row"><span class="swatch" style="background:${b.color}"></span><span><span class="ph">pH ${b.pH.toFixed(1)}</span> ${chem.natureOf(b.pH)}</span></div>
    <div>${list(b.mix.components, SOLUTIONS) || '용액 없음'}</div>
    ${solids ? `<div>${solids} 남음</div>` : ''}    <div class="muted">${Object.keys(b.mix.indicators).length ? `지시약: ${list(b.mix.indicators, INDICATORS)}` : '지시약을 넣어 보세요'}</div>
    ${b.litmus ? `<div>리트머스: ${LITMUS[b.litmus][0]}</div>` : ''}${gases ? `<div>${gases} 거품이 나와요</div>` : ''}${b.turbidity > 0.05 ? '<div>뿌옇게 변함</div>' : ''}`;
  b.cardHtml = html;
  if (html !== cardHtml) $('card').innerHTML = cardHtml = html;
}
function setMode(next) {
  mode = next;
  $('tips').hidden = mode !== 'tips';
  $('mode-free').setAttribute('aria-pressed', mode === 'free');
  $('mode-tips').setAttribute('aria-pressed', mode === 'tips');
}
$('tips').innerHTML = `${TIPS.lines.map((t) => `<p>${t}</p>`).join('')}<b>추천 순서</b><ol>${TIPS.steps.map((t) => `<li>${t}</li>`).join('')}</ol>`;
let hintTimer = 0;
function hideHint() { if (!hintVisible) return; hintVisible = false; clearTimeout(hintTimer); $('hint').classList.remove('show'); }

// ── 시작 ────────────────────────────────────────────────
const controls = createControls({
  canvas, stick: $('stick'), knob: $('knob'), onAny: hideHint, onInteract: interact,
  onLook(dx, dy) { push.cancelled = true; player.yaw -= dx; player.pitch = Math.max(-1.35, Math.min(1.2, player.pitch - dy)); },
});
for (const [id, run] of [['act', interact], ['reset', () => reset()], ['mode-free', () => setMode('free')], ['mode-tips', () => setMode('tips')]]) {
  $(id).addEventListener('click', () => { hideHint(); run(); });
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 70 : 62;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
reset(false);

function update(dt) {
  clock += dt;
  for (let left = dt; left > 1e-6; left -= 0.03) stepWorld(Math.min(0.03, left));
  world.setDoor(door.angle);
  updateAction(dt);
  placeCamera();
  updateHeld(dt);
  updateBeakers(dt);
  world.lamp.update(clock, dt, lamp.lit);
  updateRemaining(dt);
  impact.update(dt, anim && anim.type !== 'wash' ? surfaceY(anim.b) : undefined);
  updateHud();
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  if (!paused) { update(dt); renderer.render(scene, camera); }
  requestAnimationFrame(frame);
}
update(0);
renderer.render(scene, camera);
$('loading').remove();
setText($('hint'), small ? '화면을 끌어 조준하고 초록 버튼을 누르세요' : '화면을 끌어 조준 · E 키로 집기·붓기 · WASD로 걷기');
$('hint').classList.add('show');
hintVisible = true;
hintTimer = setTimeout(hideHint, 4000);
requestAnimationFrame(frame);

// ── 검증용 손잡이 ─────────────────────────────────────────
const round = (v, n = 3) => Number(v.toFixed(n));
const mlList = (o) => Object.entries(o).map(([id, v]) => ({ id, ml: round(v) }));
const amounts = (o) => Object.fromEntries(Object.entries(o).map(([id, n]) => [id, round(n, 4)]));
const left = (p) => (p.remaining === undefined ? {} : { [p.kind === 'solid' ? 'remainingCount' : 'remainingMl']: round(p.remaining) });
const where = (p) => {
  const at = p === held ? player : p.group.position;
  return { room: L.roomOf(at.x), x: round(at.x), z: round(at.z), placedOn: p === held ? 'held' : p.placedOn };
};
window.__LAB__ = {
  ready: true, version: '0.3.0',
  getState() {
    const c = findContext();
    return {
      player: { x: round(player.x), z: round(player.z), yaw: round(player.yaw, 4), pitch: round(player.pitch, 4) },
      room: L.roomOf(player.x),
      door: { open: door.open, angle: round(door.angle) },
      held: held && { id: held.id, name: held.name, kind: held.kind, ...left(held), ...(held.result && { result: held.result }) },
      props: props.map((p) => ({ id: p.id, kind: p.kind, name: p.name, ...where(p), y: round(p.group.position.y), ...left(p), ...(p.kind === 'detector' && { turbidity: round(p.turbidity), colorHex: p.color }) })),
      beakers: beakers.map((b) => ({
        id: b.id, ...where(b), volumeMl: round(b.volume), pH: round(b.pH), colorHex: b.color,
        components: mlList(b.mix.components), indicators: mlList(b.mix.indicators),
        shown: { levelMl: round(Math.max(0, (b.level - 0.004) / (INNER.top - INNER.bottom)) * BEAKER_ML, 2), colorHex: `#${(b.shown || new THREE.Color(b.color)).getHexString()}` },
        litmus: b.litmus, fizz: round(chem.fizzOf(b.mix)), lastContextLabel: b.lastContextLabel,
        // mmol. gases: 지금 거품, gasPool: 비커 안에 고인 기체, gasMade: 지금까지 생긴 기체
        tempC: round(b.mix.tempC, 2), turbidity: round(b.turbidity), gases: amounts(b.mix.gases), gasPool: amounts(b.mix.pool), gasMade: amounts(b.mix.made),
        heating: heating(b), solids: amounts(b.mix.solids), precipitates: amounts(b.mix.precipitates),
      })),
      lamp: { lit: lamp.lit, x: L.HEATER.x, z: L.HEATER.z },
      dose: { selected: dose[doseGroup() || 'liquid'], options: DOSES[doseGroup() || 'liquid'].options, visible: !$('dose').hidden },
      context: { label: c.label, targetId: c.targetId, enabled: c.enabled },
      // 연출: hit이 false면 아직 닿기 전. tipY·surfaceY는 물줄기 끝과 수면의 높이
      action: anim && { type: anim.type, t: round(anim.t), hit: anim.hit, tipY: anim.tipY === null ? null : round(anim.tipY, 4), surfaceY: round(surfaceY(anim.b), 4) },
      cameraPush: round(push.w),
      contextLog: contextLog.map((e) => ({ ...e })),
      models: { ...models.status },
      hintVisible, tipsOpen: mode === 'tips', mode,
    };
  },
  teleport(x, z, yaw = player.yaw, pitch = player.pitch) {
    Object.assign(player, L.resolve(x, z, door.angle), { yaw, pitch });
    updateHud();
  },
  interact, reset: () => reset(), setDose,
  setPaused(v) { paused = !!v; },
  getStats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, outside: world.outside }),
  getLayout: () => JSON.parse(JSON.stringify({ rooms: L.ROOMS, door: L.DOOR, fixtures: L.FIXTURES, surfaces: L.SURFACES, reach: L.REACH, eye: L.PLAYER.eye, start: L.PLAYER.start, lookRadPerPx: LOOK, yawNote: 'yaw 0 = -z, +yaw = 왼쪽으로 회전. pitch < 0 = 아래' })),
};
