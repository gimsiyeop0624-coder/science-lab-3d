// 창밖 운동장. 모든 조각의 색과 명암을 꼭짓점에 구워 한 메시로 합칩니다(그리기 1번, 그림자·움직임 없음).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const G = -2.2; // 운동장 높이. 실험실이 조금 높아 창에서 내려다보입니다
const SUN = new THREE.Vector3(-0.35, 0.8, 0.5).normalize(); // 앞면이 밝도록 해가 실험실 쪽에서 비춘 것으로 굽습니다
const FAR = 150;

export function buildOutside() {
  const parts = [], n = new THREE.Vector3(), c = new THREE.Color(), c2 = new THREE.Color();
  // paint: 색 하나, 또는 (x, y, z) → 색
  const put = (geo, paint, shade = true) => {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      if (typeof paint === 'function') c.copy(paint(p.getX(i), p.getY(i), p.getZ(i))); else c.set(paint);
      if (shade) c.multiplyScalar(0.62 + 0.46 * Math.max(0, n.fromBufferAttribute(g.attributes.normal, i).dot(SUN)));
      c.toArray(col, i * 3);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', p); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(out);
  };
  const box = (w, h, d, x, y, z, color, turn = 0) => put(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, G + y + h / 2, z), color);
  const flat = (geo, x, z, layer) => geo.rotateX(-Math.PI / 2).translate(x, G + layer * 0.04, z);

  // 하늘: 위는 파랗고 지평선은 밝게
  const high = new THREE.Color('#5fa9de'), low = new THREE.Color('#dceef3');
  put(new THREE.SphereGeometry(FAR, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), (x, y) => c2.copy(low).lerp(high, Math.min(1, Math.max(0, y / FAR) * 1.7) ** 0.7).clone(), false);
  const sunAt = new THREE.Vector3(-46, 58, -118);
  for (const [r, color, d] of [[11, '#cfe6ee', 0], [6, '#fff6d2', 0.6]]) put(new THREE.CircleGeometry(r, 24).lookAt(new THREE.Vector3().copy(sunAt).negate()).translate(sunAt.x, sunAt.y, sunAt.z + d), color, false);
  for (const [x, y, z, s] of [[-75, 46, -100, 1], [28, 40, -118, 1.25], [84, 50, -88, 0.9]]) {
    for (const [dx, dy, r] of [[-9, 0, 6], [0, 2, 8.5], [10, 0, 6.5]]) put(new THREE.IcosahedronGeometry(r * s, 1).scale(1.5, 0.55, 0.8).translate(x + dx * s, y + dy * s, z), '#ffffff');
  }

  // 먼 산: 겹친 능선 두 줄
  for (const [r, base, amp, color] of [[132, 17, 8, '#93b6bd'], [112, 9, 5, '#7fa384']]) {
    const pos = [], N = 44, top = (i) => base + amp * Math.sin(i * 0.55 + r) + amp * 0.45 * Math.sin(i * 1.27 + 2);
    const at = (i) => { const a = Math.PI * (1.12 - (1.24 * i) / N); return [Math.cos(a) * r, -Math.sin(a) * r]; };
    for (let i = -10; i < N; i++) { // i < 0: 바깥 문에서 보이는 서남쪽
      const [x0, z0] = at(i), [x1, z1] = at(i + 1), y0 = G + top(i), y1 = G + top(i + 1);
      pos.push(x0, G, z0, x1, G, z1, x1, y1, z1, x0, G, z0, x1, y1, z1, x0, y0, z0);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const foot = new THREE.Color('#c3d8d2');
    put(g, (x, y) => c2.set(color).lerp(foot, 0.55 * (1 - Math.min(1, (y - G) / base))).clone(), false);
  }

  // 바닥: 잔디 → 흙 운동장 → 트랙 → 안쪽 잔디밭, 흰 선
  put(flat(new THREE.CircleGeometry(FAR - 4, 40), 0, 0, 0), '#86ad62');
  const CZ = -40, HALF = 17, SEG = 14;
  const track = (r) => { // 반원 둘과 직선 둘로 된 트랙 모양
    const out = [];
    for (const [side, from] of [[1, -Math.PI / 2], [-1, Math.PI / 2]]) for (let i = 0; i <= SEG; i++) { const a = from + (Math.PI * i) / SEG; out.push([side * HALF + Math.cos(a) * r, CZ - Math.sin(a) * r]); }
    return out;
  };
  const band = (r0, r1, layer, color) => {
    const a = track(r0), b = track(r1), pos = [], y = G + layer * 0.04;
    a.forEach((_, i) => { const j = (i + 1) % a.length; for (const [x, z] of [a[i], b[i], b[j], a[i], b[j], a[j]]) pos.push(x, y, z); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); put(g, color, false);
  };
  put(flat(new THREE.PlaneGeometry(92, 56), 0, CZ - 1, 1), '#d9c08d');
  band(0.01, 11.5, 2, '#79b257'); band(11.5, 18, 2, '#bf5b41');
  for (const r of [11.5, 13.1, 14.7, 16.3, 17.9]) band(r - 0.09, r + 0.09, 3, '#fbf7ec');
  put(flat(new THREE.RingGeometry(4.3, 4.5, 28), 0, CZ, 3), '#f4f6e8'); put(flat(new THREE.PlaneGeometry(0.2, 22), 0, CZ, 3), '#f4f6e8');

  // 바깥 문 앞: 실내 바닥 높이의 발코니와 난간, 운동장으로 가는 오솔길, 골대
  const wood = '#c79a66', rail = '#7f8f93', DZ = 1.6;
  box(1.6, 0.16, 2.6, -4.95, -G - 0.17, DZ, wood);
  for (const z of [DZ - 1.2, DZ + 1.2]) box(0.12, -G - 0.17, 0.12, -5.6, 0, z, '#a87d4f');
  box(0.07, 0.07, 2.6, -5.7, -G + 0.95, DZ, rail);
  for (const s of [-1, 1]) box(1.5, 0.07, 0.07, -4.95, -G + 0.95, DZ + s * 1.27, rail);
  for (let i = 0; i <= 8; i++) box(0.035, 0.96, 0.035, -5.7, -G, DZ - 1.27 + i * 0.3175, rail);
  for (const s of [-1, 1]) for (const x of [-4.45, -4.85, -5.25]) box(0.035, 0.96, 0.035, x, -G, DZ + s * 1.27, rail);
  {
    const pos = [], y = G + 0.06, line = (i) => { const t = i / 12, x = -7 - t * 36; return [x, DZ - 1 + 5 * Math.sin(t * 4), 0.8 + t * 0.5]; };
    for (let i = 0; i < 12; i++) { const [a, b, w] = line(i), [c1, d, v] = line(i + 1); pos.push(a, y, b - w, a, y, b + w, c1, y, d + v, a, y, b - w, c1, y, d + v, c1, y, d - v); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); put(g, '#dcc797', false);
  }
  for (const z of [-3.2, 1.8]) { box(0.14, 2.2, 0.14, -25, 0, z, '#fdfdf8'); box(0.08, 0.08, 1.6, -25.8, 0, z, '#e8ebe6', Math.PI / 2); }
  box(0.14, 0.14, 5.14, -25, 2.2, -0.7, '#fdfdf8');
  for (let i = 1; i < 8; i++) box(0.03, 2.2, 0.03, -26.4, 0, -3.2 + i * 0.625, '#e8ebe6');
  for (const y of [0.5, 1.1, 1.7]) box(0.03, 0.03, 5, -26.4, y, -0.7, '#e8ebe6');

  // 담장과 기둥
  for (const [w, x, z, turn] of [[96, 0, -70, 0], [130, -48, -5, Math.PI / 2], [62, 48, -39, Math.PI / 2]]) {
    box(w, 1.3, 0.35, x, 0, z, '#d8c3a5', turn); box(w, 0.18, 0.55, x, 1.3, z, '#a8765a', turn);
  }
  for (let x = -48; x <= 48; x += 12) box(0.7, 1.8, 0.7, x, 0, -70, '#b98a6b');

  // 나무
  [[-10.5, -13, 1], [10, -15, 1.1], [-27, -21, 1.15], [29, -23, 1.05], [-33, -66, 1.5], [-9, -67, 1.35], [15, -66.5, 1.55], [37, -65, 1.4], [-13.5, 7.5, 1.05], [-19, -9, 1.2], [-36, 13, 1.45]].forEach(([x, z, s], i) => {
    const leaf = ['#5b9a4f', '#6aa855', '#4f8c4d'];
    put(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 2.4 * s, 6, 1, true).translate(x, G + 1.2 * s, z), '#7d5a3e');
    for (const [dx, dy, dz, r, k] of [[0, 3.6, 0, 1.55, 0], [-0.95, 2.9, 0.3, 1.1, 1], [0.95, 2.95, 0.2, 1.15, 2]]) put(new THREE.IcosahedronGeometry(r * s, 1).rotateY(i + k).translate(x + dx * s, G + dy * s, z + dz * s), leaf[(i + k) % 3]);
  });
  // 벤치
  box(0.5, 0.08, 2, -14, 0.45, 3.6, '#b67a45'); box(0.07, 0.4, 2, -14.25, 0.62, 3.6, '#c58a52');
  for (const s of [-0.8, 0.8]) box(0.45, 0.45, 0.1, -14, 0, 3.6 + s, '#5c656b');
  for (const x of [-4.6, 4.2]) {
    box(2, 0.08, 0.5, x, 0.45, -14.5, '#b67a45'); box(2, 0.4, 0.07, x, 0.62, -14.8, '#c58a52');
    for (const dx of [-0.8, 0.8]) box(0.1, 0.45, 0.45, x + dx, 0, -14.5, '#5c656b');
  }

  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.matrixAutoUpdate = false;
  return mesh;
}
