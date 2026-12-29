// 방·가구 배치와 충돌 (순수 계산). x: 동쪽, z: 남쪽, 단위 m
export const ROOMS = {
  lab: { name: '과학 실험실', minX: -4, maxX: 4, minZ: -3, maxZ: 3 },
  prep: { name: '실험 준비실', minX: 4.15, maxX: 8.15, minZ: -2.2, maxZ: 2.2 },
};
export const WALL_H = 2.8;
export const WALL_X = 4.075; // 두 방 사이 벽 가운데
export const DOOR = { hingeX: WALL_X, hingeZ: -0.45, width: 0.9, height: 2.1, openAngle: 1.85 };
// 시작: 실험대 1의 동쪽 끝에서 식초를 조준하고, 그 너머로 칠판의 색깔표가 보입니다.
export const PLAYER = { radius: 0.24, eye: 1.5, speed: 2.3, start: { x: 1, z: -0.95, yaw: 1.4464, pitch: -0.471 } };
export const REACH = 2.2;
export const BOARD_Z = -1.2; // 칠판 가운데
export const SHELF_TIERS = [0.1, 0.55, 1.0, 1.4];

export const FIXTURES = [
  { id: 'table-1', slot: 'lab_table', name: '실험대 1', x: -0.5, z: -0.95, rot: 0 },
  { id: 'table-2', slot: 'lab_table', name: '실험대 2', x: -0.5, z: 1.35, rot: 0 },
  { id: 'sink', slot: 'sink_unit', name: '싱크대', x: 2.2, z: -2.64, rot: 0 },
  { id: 'shelf-a', slot: 'prep_shelf', name: '시약 선반', x: 7.92, z: -1.05, rot: -Math.PI / 2 },
  { id: 'shelf-b', slot: 'prep_shelf', name: '기구 선반', x: 7.92, z: 1.05, rot: -Math.PI / 2 },
];

// 실험대 2에 고정된 가열대(삼발이 + 세라믹판)와 그 아래 알코올램프. y: 비커를 놓는 높이
export const HEATER = { id: 'heater', name: '가열대', x: -0.5, z: 1.2, y: 1.05, size: 0.13, clear: 0.1 };
// 준비실의 준비 카트: 실험 바구니 자리
export const CART = { id: 'cart', name: '준비 카트', x: 5.7, z: 1.78, w: 0.8, d: 0.5, y: 0.78 };
// 여닫는 수납. 안의 물건 자리(inner)는 다 열렸을 때 기준이고, 서랍은 닫히면 slide만큼 들어갑니다.
//   fits: 넣을 수 있는 물건 종류
const SMALL = ['magnet', 'thermo', 'goggles', 'litmus'];
export const DRAWERS = [
  ...[-1.33, 0.33].map((x, i) => ({ id: `drawer-${i + 1}`, noun: '서랍', name: `실험대 서랍 ${i + 1}`, x, z: -0.53, slide: 0.32, fits: SMALL, y: 0.655, inner: { minX: x - 0.22, maxX: x + 0.22, minZ: -0.44, maxZ: -0.24 } })),
  { id: 'cabinet-1', noun: '캐비닛', name: '준비실 캐비닛', x: 6.9, z: 1.99, w: 0.8, h: 0.9, d: 0.42, slide: 0, fits: [...SMALL, 'beaker', 'bottle', 'solid', 'dropper', 'detector'], y: 0.42, inner: { minX: 6.55, maxX: 7.25, minZ: 1.83, maxZ: 2.13 } },
];
// 서쪽 벽의 바깥 출입문. 바깥(서쪽)으로 열리고, 걸어 나가지는 못합니다
export const OUTER = { hingeX: -4.075, hingeZ: 1.15, width: 0.9, height: 2.1, openAngle: -1.75 };
// 싱크대 물받이 구멍과 수도꼭지 아래 비커 자리. y는 .glb 싱크대 기준(폴백 모델이면 main.js가 고칩니다)
export const BASIN = { minX: 2.24, maxX: 2.92, minZ: -2.83, maxZ: -2.37 };
export const TAP_SPOT = { id: 'tap', name: '수도꼭지', x: 2.58, z: -2.67, y: 0.765, size: 0.13 };
export const SWITCH = { z: 0.62, y: 1.2 };
// 창: 북쪽 벽의 구멍
export const WINDOWS = { xs: [-2.4, -0.1, 2.2], half: 0.93, sill: 1.24, top: 2.39 };

const box = (x, z, w, d) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
const T = 0.15;
const { lab, prep } = ROOMS;
const doorEnd = DOOR.hingeZ + DOOR.width;
export const WALLS = [
  { minX: lab.minX - T, maxX: lab.maxX + T, minZ: lab.minZ - T, maxZ: lab.minZ },
  { minX: lab.minX - T, maxX: lab.maxX + T, minZ: lab.maxZ, maxZ: lab.maxZ + T },
  { minX: lab.minX - T, maxX: lab.minX, minZ: lab.minZ, maxZ: lab.maxZ },
  { minX: lab.maxX, maxX: prep.minX, minZ: lab.minZ, maxZ: DOOR.hingeZ },
  { minX: lab.maxX, maxX: prep.minX, minZ: doorEnd, maxZ: lab.maxZ },
  { minX: prep.minX, maxX: prep.maxX + T, minZ: prep.minZ - T, maxZ: prep.minZ },
  { minX: prep.minX, maxX: prep.maxX + T, minZ: prep.maxZ, maxZ: prep.maxZ + T },
  { minX: prep.maxX, maxX: prep.maxX + T, minZ: prep.minZ, maxZ: prep.maxZ },
];
export const FURNITURE = FIXTURES.map((f) => (f.slot === 'lab_table' ? box(f.x, f.z, 2.4, 1) : f.slot === 'sink_unit' ? box(f.x, f.z, 1.6, 0.7) : box(f.x, f.z, 0.45, 2)))
  .concat([box(CART.x, CART.z, CART.w, CART.d), box(DRAWERS[2].x, DRAWERS[2].z, DRAWERS[2].w, DRAWERS[2].d)]);
export const COLLIDERS = [...WALLS, ...FURNITURE];

// 물건을 놓을 수 있는 면
export const SURFACES = FIXTURES.flatMap((f) => {
  if (f.slot === 'lab_table') return [{ id: f.id, fixture: f.id, y: 0.9, ...box(f.x, f.z, 2.4, 1) }];
  if (f.slot === 'sink_unit') return [{ id: f.id, fixture: f.id, y: 0.9, ...box(f.x - 0.42, f.z, 0.76, 0.7) }];
  return SHELF_TIERS.map((y, i) => ({ id: `${f.id}-${i}`, fixture: f.id, y, ...box(f.x, f.z, 0.4, 1.92) })).slice(1); // 맨 아래 칸은 장식 상자 자리
}).concat({ id: HEATER.id, fixture: HEATER.id, y: HEATER.y, ...box(HEATER.x, HEATER.z, HEATER.size, HEATER.size) })
  .concat({ id: TAP_SPOT.id, fixture: TAP_SPOT.id, y: TAP_SPOT.y, ...box(TAP_SPOT.x, TAP_SPOT.z, TAP_SPOT.size, TAP_SPOT.size) })
  .concat({ id: CART.id, fixture: CART.id, y: CART.y, ...box(CART.x, CART.z, CART.w, CART.d) })
  .concat(DRAWERS.map((d) => ({ id: d.id, fixture: d.id, container: true, y: d.y, ...d.inner })));
export const FLOORS = Object.entries(ROOMS).map(([id, r]) => ({ id: 'floor', room: id, y: 0, minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ }));

export const roomOf = (x) => (x < WALL_X ? 'lab' : 'prep');

// 문 끝점. angle > 0이면 준비실 쪽, < 0이면 실험실 쪽으로 열림
export const doorTip = (angle) => ({ x: DOOR.hingeX + Math.sin(angle) * DOOR.width, z: DOOR.hingeZ + Math.cos(angle) * DOOR.width });

function nearestOnDoor(x, z, angle) {
  const e = doorTip(angle), dx = e.x - DOOR.hingeX, dz = e.z - DOOR.hingeZ;
  const t = Math.max(0, Math.min(1, ((x - DOOR.hingeX) * dx + (z - DOOR.hingeZ) * dz) / (DOOR.width ** 2)));
  return { x: DOOR.hingeX + dx * t, z: DOOR.hingeZ + dz * t };
}
// 문에 닿은 채 서 있는 사람(거리 = 반지름)도 막힌 것으로 봅니다.
export function doorHits(x, z, angle, r = PLAYER.radius + 0.025) {
  const p = nearestOnDoor(x, z, angle);
  return Math.hypot(x - p.x, z - p.z) < r;
}

// 원(플레이어)을 상자와 문 밖으로 밀어냅니다.
export function resolve(x, z, doorAngle, r = PLAYER.radius) {
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const b of COLLIDERS) {
      const cx = Math.max(b.minX, Math.min(b.maxX, x)), cz = Math.max(b.minZ, Math.min(b.maxZ, z));
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d >= r - 1e-9) continue;
      moved = true;
      if (d > 1e-9) { x = cx + (dx / d) * r; z = cz + (dz / d) * r; continue; }
      const out = [[x - b.minX, -1, 0], [b.maxX - x, 1, 0], [z - b.minZ, 0, -1], [b.maxZ - z, 0, 1]].sort((a, c) => a[0] - c[0])[0];
      x += out[1] * (out[0] + r); z += out[2] * (out[0] + r);
    }
    const p = nearestOnDoor(x, z, doorAngle), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), dr = r + 0.025;
    if (d < dr - 1e-9) {
      moved = true;
      if (d > 1e-9) { x = p.x + (dx / d) * dr; z = p.z + (dz / d) * dr; } else x -= dr;
    }
    if (!moved) break;
  }
  return { x, z };
}

// 처음 놓이는 자리. 실험대는 x·z를 직접, 선반은 칸 가운데에서의 좌우 거리(u)로 적습니다.
export function startSpot(def) {
  const s = SURFACES.find((q) => q.id === def.surface);
  if (def.x !== undefined) return { surface: s, x: def.x, z: def.z, rot: Math.PI / 2 };
  return { surface: s, x: s.minX + (def.kind === 'beaker' || def.kind === 'litmus' ? 0.15 : 0.17), z: (s.minZ + s.maxZ) / 2 + def.u, rot: -Math.PI / 2 };
}

// 바구니와 안의 물건을 한 번에 놓을 자리. 하나라도 자리가 없으면 null(아무것도 옮기지 않음). radii[0]이 바구니입니다.
// away: 사람에게서 멀어지는 방향(단위 벡터). 바구니는 먼 쪽에, 물건은 바구니에 가리지 않게 사람 쪽에 한 줄로 놓습니다.
export function unloadSpots(surface, wantX, wantZ, radii, others, away = { x: 0, z: 0 }) {
  const taken = [...others], spots = [], n = radii.length - 1;
  for (const [i, r] of radii.entries()) {
    const back = n ? (i ? -0.15 : 0.12) : 0, side = i ? (i - (n + 1) / 2) * 0.14 : 0;
    const spot = freeSpot(surface, wantX + away.x * back - away.z * side, wantZ + away.z * back + away.x * side, r, taken);
    if (!spot) return null;
    spots.push(spot); taken.push({ ...spot, r });
  }
  return spots;
}

// 원하는 점에서 가장 가까운 빈자리. others: [{x, z, r}]
export function freeSpot(surface, wantX, wantZ, r, others) {
  const clamp = (v, lo, hi) => Math.max(lo + r, Math.min(hi - r, v));
  for (let ring = 0; ring <= 16; ring++) {
    const steps = ring ? ring * 6 : 1;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2, d = ring * 0.035;
      const x = clamp(wantX + Math.cos(a) * d, surface.minX, surface.maxX);
      const z = clamp(wantZ + Math.sin(a) * d, surface.minZ, surface.maxZ);
      const blocked = others.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r)
        || (surface.y === 0 && COLLIDERS.some((b) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r));
      if (!blocked) return { x, z };
    }
  }
  return null;
}
