// 바구니와 작은 도구의 절차적 모양. 도구마다 꼭짓점 색으로 칠한 한 메시라 그리기가 1번입니다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SLOTS_N = 6; // 바구니 칸 수
// parts: [[도형, 색], …]을 한 메시로. 재질을 따로 가져 조준 표시(emissive)를 하나씩 켤 수 있습니다.
export function painted(parts, options = {}) {
  const c = new THREE.Color(), geos = parts.map(([geo, color]) => {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  return new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, ...options }));
}
// 바닥 높이 y를 기준으로 놓는 상자·원기둥 도형
export const slab = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
export const rod = (r, h, x = 0, y = 0, z = 0, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg).translate(x, y + h / 2, z);

function basket() {
  const straw = '#c99a5b', dark = '#a97a42', W = 0.32, D = 0.22, H = 0.085, parts = [[slab(W, 0.008, D), dark]];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) parts.push([slab(W, 0.022, 0.01, 0, 0.006 + k * 0.027, (s * (D - 0.01)) / 2), k % 2 ? dark : straw], [slab(0.01, 0.022, D, (s * (W - 0.01)) / 2, 0.006 + k * 0.027, 0), k % 2 ? straw : dark]);
    parts.push([slab(0.008, H - 0.02, D - 0.02, s * 0.053, 0, 0), straw]);
  }
  parts.push([slab(W - 0.02, H - 0.02, 0.008), straw], [new THREE.TorusGeometry(0.15, 0.007, 6, 20, Math.PI).translate(0, H - 0.01, 0), dark]);
  const body = painted(parts), root = new THREE.Group().add(body);
  // 담긴 물건은 뚜껑 색 마개로만 보여 줍니다(6개를 한 번에 그림)
  const pegs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.024, 0.085, 14).translate(0, 0.0505, 0), new THREE.MeshStandardMaterial({ roughness: 0.5 }), SLOTS_N);
  const m = new THREE.Matrix4();
  for (let i = 0; i < SLOTS_N; i++) { pegs.setMatrixAt(i, m.makeTranslation(((i % 3) - 1) * 0.105, 0, i < 3 ? 0.052 : -0.052)); pegs.setColorAt(i, new THREE.Color('#fff')); }
  pegs.count = 0; pegs.visible = false; pegs.frustumCulled = false; root.add(pegs);
  return { root, parts: { paper: body }, setItems(colors) { pegs.count = colors.length; pegs.visible = colors.length > 0; colors.forEach((c, i) => pegs.setColorAt(i, new THREE.Color(c))); pegs.instanceColor.needsUpdate = true; } };
}
// 말굽자석: 눕혀 두면 두 극이 +Z를 봅니다
function magnet() {
  const y = 0.011, body = painted([
    [new THREE.TorusGeometry(0.026, 0.009, 8, 18, Math.PI).rotateX(-Math.PI / 2).translate(0, y, -0.012), '#d23b34'],
    ...[-1, 1].flatMap((s) => [[new THREE.CylinderGeometry(0.009, 0.009, 0.032, 10).rotateX(Math.PI / 2).translate(s * 0.026, y, 0.004), s < 0 ? '#d23b34' : '#d23b34'], [new THREE.CylinderGeometry(0.0095, 0.0095, 0.016, 10).rotateX(Math.PI / 2).translate(s * 0.026, y, 0.028), '#dfe5e8']]),
  ]);
  const N = 48, dust = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.003).scale(0.6, 0.6, 1.9), new THREE.MeshStandardMaterial({ color: '#3b3e43', roughness: 0.6 }), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    const s = i % 2 ? 1 : -1, a = i * 2.4, r = 0.011 * Math.sqrt(((i * 7) % 24) / 24);
    dust.setMatrixAt(i, m.compose(new THREE.Vector3(s * 0.026 + Math.cos(a) * r, y + Math.sin(a) * r, 0.039 + ((i * 5) % 7) * 0.0008), q.setFromEuler(e.set(-Math.sin(a) * r * 60, Math.cos(a) * r * 60, 0)), new THREE.Vector3(1, 1, 1)));
  }
  dust.count = 0; dust.visible = false; dust.frustumCulled = false;
  return { root: new THREE.Group().add(body, dust), parts: { paper: body }, setDust(k) { dust.count = Math.round(N * Math.min(1, k)); dust.visible = dust.count > 0; } };
}
function thermo() {
  const lay = (g) => g.rotateX(Math.PI / 2);
  const body = painted([[lay(rod(0.0055, 0.15, 0, -0.07, -0.007)), '#e9f3f5'], [lay(rod(0.0062, 0.09, 0, -0.045, -0.0072)), '#d8434a'], [new THREE.SphereGeometry(0.0085, 12, 8).translate(0, 0.0085, 0.083), '#d8434a'], ...[0, 1, 2, 3, 4].map((i) => [slab(0.012, 0.0008, 0.0012, 0, 0.0135, -0.055 + i * 0.022), '#22343a'])], { roughness: 0.3 });
  return { root: new THREE.Group().add(body), parts: { paper: body } };
}
function goggles() {
  const parts = [[slab(0.018, 0.006, 0.006, 0, 0.02, 0.01), '#2f6f9f'], [new THREE.TorusGeometry(0.066, 0.004, 6, 16, Math.PI).rotateX(-Math.PI / 2).translate(0, 0.02, 0), '#26333a']];
  for (const s of [-1, 1]) parts.push([new THREE.TorusGeometry(0.026, 0.006, 8, 18).translate(s * 0.036, 0.03, 0.01), '#2f6f9f'], [new THREE.CircleGeometry(0.025, 18).translate(s * 0.036, 0.03, 0.011), '#bfe6f2']);
  const body = painted(parts, { side: THREE.DoubleSide, roughness: 0.35 });
  return { root: new THREE.Group().add(body), parts: { paper: body } };
}
const TOOLS = { basket, magnet, thermo, goggles };
export const createTool = (kind) => TOOLS[kind]();
