// 슬롯별 겉모습: 켜진 GLB가 있으면 그것을, 아니면 절차적 메시를 씁니다.
// 모든 모델은 바닥 중심이 원점, 정면이 +Z입니다(문만 경첩이 원점이고 +X로 뻗음).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SLOTS, enabledSlots, sizeOk } from './manifest.js';
import { SHELF_TIERS } from './layout.js';
import { textTexture, planarUV, woodTexture, steelTexture } from './textures.js';
import { labelLines } from './feel.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
export const MAT = {
  wood: std('#c79a66'), woodDark: std('#a87d4f'), laminate: std('#efe6d3', { roughness: 0.5, name: 'plastic' }), white: std('#f4f1ea'),
  mint: std('#9ccdbd'), metal: std('#b9c0c4', { roughness: 0.35, metalness: 0.6 }), plastic: std('#4d5a63'),
  ceramic: std('#f7f8f6', { roughness: 0.3, name: 'ceramic' }), rubber: std('#c2533f', { name: 'rubber' }), dark: std('#5d6b70'), paper: std('#a78bc4'),
  glass: std('#d8eff5', { name: 'glass' }), // create()가 glassMaterial로 바꿉니다
  mark: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }),
};

// 유리: 비스듬히 보이는 가장자리를 진하게 해 윤곽을 만들고, 창이 비친 듯한 흰 줄을 넣습니다.
// uGlow가 1이면 윤곽이 노란색으로 빛납니다(조준 표시).
function glassMaterial() {
  const m = std('#d8eff5', { name: 'glass', transparent: true, opacity: 0.13, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide });
  m.userData.glow = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = m.userData.glow;
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uGlow;\nvoid main() {').replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.5);
      float shine = smoothstep(0.1, 0.02, abs(normal.x + 0.52)) + 0.5 * smoothstep(0.05, 0.01, abs(normal.x - 0.7));
      vec3 edge = mix(vec3(0.03, 0.10, 0.14), vec3(1.0, 0.56, 0.04), uGlow);
      gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, vec3(1.0), shine * 0.8), edge, rim);
      gl_FragColor.a = clamp(gl_FragColor.a + shine * 0.3 + rim * (0.72 + 0.25 * uGlow), 0.0, 1.0);`);
  };
  return m;
}

const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
// 바닥 높이 y를 기준으로 놓는 상자
export const box = (w, h, d, mat, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z);
export const cyl = (r1, r2, h, mat, x = 0, y = 0, z = 0, seg = 20) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y + h / 2, z);
const lathe = (pts, mat, seg = 28) => mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
const group = (...items) => new THREE.Group().add(...items);

const FALLBACK = {
  beaker_250ml() {
    const body = lathe([[0, 0], [0.037, 0], [0.039, 0.003], [0.039, 0.104], [0.0425, 0.11], [0.0405, 0.11], [0.0365, 0.104], [0.0365, 0.006], [0, 0.006]], MAT.glass);
    body.renderOrder = 3;
    const marks = [0.03, 0.045, 0.06, 0.075].map((y, i) => {
      const m = mesh(new THREE.CylinderGeometry(0.0393, 0.0393, 0.0012, 8, 1, true, -0.28, i % 2 ? 0.56 : 0.36), MAT.mark, 0, y);
      m.renderOrder = 4;
      return m;
    });
    return group(body, ...marks);
  },
  reagent_bottle() {
    const body = lathe([[0, 0], [0.032, 0], [0.035, 0.004], [0.035, 0.098], [0.016, 0.118], [0.016, 0.13]], MAT.glass, 24);
    body.renderOrder = 3;
    const liquid = cyl(0.0325, 0.0325, 0.088, std('#ffffff', { name: 'liquid' }), 0, 0, 0);
    liquid.geometry.translate(0, 0.044, 0); liquid.position.y = 0.004;
    return group(body, liquid, cyl(0.0185, 0.0185, 0.024, std('#ffffff', { name: 'cap' }), 0, 0.126));
  },
  dropper() {
    const tube = lathe([[0, 0], [0.002, 0], [0.006, 0.025], [0.006, 0.11]], MAT.glass, 12);
    tube.renderOrder = 3;
    const liquid = cyl(0.0048, 0.0048, 0.08, std('#ffffff', { name: 'liquid' }), 0, 0, 0, 10);
    liquid.geometry.translate(0, 0.04, 0); liquid.position.y = 0.022;
    return group(tube, liquid, lathe([[0.0075, 0.108], [0.0095, 0.116], [0.0095, 0.145], [0.006, 0.157], [0, 0.16]], MAT.rubber, 12));
  },
  litmus_paper: () => group(box(0.03, 0.002, 0.12, std('#a78bc4', { name: 'paper' }), 0, 0.002)),
  lab_table() {
    const g = group(box(2.4, 0.05, 1, MAT.laminate, 0, 0.85), box(2.36, 0.03, 0.96, MAT.woodDark, 0, 0.82));
    for (const x of [-0.72, 0.72]) {
      g.add(box(0.8, 0.74, 0.78, MAT.wood, x, 0.08), box(0.74, 0.08, 0.72, MAT.dark, x));
      for (const s of [-1, 1]) for (const dx of [-0.2, 0.2]) {
        g.add(box(0.37, 0.66, 0.02, MAT.white, x + dx, 0.12, s * 0.395), box(0.02, 0.12, 0.02, MAT.metal, x + dx * 0.25, 0.48, s * 0.41));
      }
    }
    return g;
  },
  prep_shelf() {
    const g = group(box(2, 2, 0.02, MAT.white, 0, 0, -0.215));
    for (const x of [-0.98, 0.98]) g.add(box(0.04, 2, 0.45, MAT.wood, x));
    for (const y of SHELF_TIERS) g.add(box(1.92, 0.03, 0.42, MAT.wood, 0, y - 0.03));
    return g.add(box(2, 0.04, 0.45, MAT.woodDark, 0, 1.96));
  },
  sink_unit() {
    const g = group(box(1.56, 0.8, 0.62, MAT.mint, 0, 0.06, -0.02), box(1.5, 0.06, 0.56, MAT.dark));
    // 오른쪽에 물받이 구멍을 남기고 상판을 네 조각으로
    g.add(box(0.84, 0.04, 0.7, MAT.laminate, -0.38, 0.86), box(0.08, 0.04, 0.7, MAT.laminate, 0.76, 0.86));
    g.add(box(0.68, 0.04, 0.16, MAT.laminate, 0.38, 0.86, -0.27), box(0.68, 0.04, 0.08, MAT.laminate, 0.38, 0.86, 0.31));
    g.add(box(0.7, 0.005, 0.48, MAT.ceramic, 0.38, 0.862, 0.04), cyl(0.03, 0.03, 0.004, MAT.metal, 0.38, 0.867, 0.04));
    g.add(cyl(0.022, 0.028, 0.2, MAT.metal, 0.38, 0.9, -0.27));
    const arc = mesh(new THREE.TorusGeometry(0.12, 0.014, 8, 20, Math.PI), MAT.metal, 0.38, 1.1, -0.15);
    arc.rotation.y = Math.PI / 2;
    g.add(arc, cyl(0.016, 0.016, 0.05, MAT.metal, 0.38, 1.05, -0.03), box(0.09, 0.016, 0.02, MAT.rubber, 0.38, 1.02, -0.235));
    for (const x of [-0.5, 0, 0.5]) g.add(box(0.46, 0.68, 0.02, MAT.white, x, 0.12, 0.3), box(0.12, 0.02, 0.02, MAT.metal, x, 0.7, 0.32));
    return g;
  },
  lab_door() {
    const g = group(box(0.88, 2.1, 0.045, MAT.wood, 0.45));
    for (const s of [-1, 1]) {
      g.add(box(0.36, 0.7, 0.008, std('#cfe6ee', { roughness: 0.15 }), 0.45, 1.15, s * 0.0235), box(0.6, 0.55, 0.008, MAT.woodDark, 0.45, 0.25, s * 0.0235));
      const knob = mesh(new THREE.SphereGeometry(0.032, 16, 12), MAT.metal, 0.8, 1.0, s * 0.065);
      g.add(knob, mesh(new THREE.BoxGeometry(0.02, 0.02, 0.06), MAT.metal, 0.8, 1.0, s * 0.045));
    }
    for (const y of [0.25, 1.05, 1.85]) g.add(cyl(0.016, 0.016, 0.1, MAT.metal, 0, y));
    return g;
  },
};

// 슬롯의 재질 이름별로 무늬를 입힙니다. 새 메시는 만들지 않습니다.
const PARTS = ['liquid', 'cap', 'paper', 'rubber'];
let skins = null;
function skin(slot, root) {
  skins ||= {
    lab_table: { plastic: [std('#ffffff', { map: woodTexture(), roughness: 0.62 }), 1.1] },
    sink_unit: { ceramic: [std('#ffffff', { map: steelTexture(), roughness: 0.4, metalness: 0.12 }), 0.5], plastic: [std('#c4cbc6', { roughness: 0.55 }), 1] },
  };
  root.traverse((o) => {
    const hit = o.isMesh && skins[slot]?.[(o.material.name || '').split('.')[0]];
    if (!hit) return;
    o.material = hit[0];
    planarUV(o.geometry, hit[1], hit[1], o.position);
  });
  return root;
}

export async function loadModels(base) {
  const templates = {}, status = Object.fromEntries(Object.keys(SLOTS).map((s) => [s, 'fallback']));
  let list = [];
  try {
    const res = await fetch(`${base}manifest.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    list = enabledSlots(await res.json());
  } catch (e) { console.warn('모델 매니페스트를 읽지 못해 기본 모양을 씁니다:', e.message); }
  const loader = new GLTFLoader();
  await Promise.all(list.map(async ({ slot, file }) => {
    try {
      const { scene } = await loader.loadAsync(base + file);
      scene.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()).toArray();
      if (!sizeOk(slot, size)) throw new Error(`크기가 계약과 다름 (${size.map((v) => v.toFixed(3)).join(' × ')} m)`);
      scene.traverse((o) => {
        if (!o.isMesh) return;
        if (/^glass/.test(o.material.name)) o.renderOrder = 3;
      });
      templates[slot] = skin(slot, scene);
      status[slot] = 'glb';
    } catch (e) { console.warn(`${file}을 쓰지 못해 기본 모양으로 돌아갑니다:`, e.message); }
  }));
  return {
    status,
    // 재질 이름이 PARTS에 있는 부분은 물건마다 색이나 조준 표시가 달라 재질을 따로 둡니다.
    create(slot, colors = {}) {
      const root = templates[slot] ? templates[slot].clone(true) : skin(slot, FALLBACK[slot]());
      const parts = {};
      root.traverse((o) => {
        if (!o.isMesh) return;
        const key = (o.material.name || '').split('.')[0];
        if (key === 'glass') { parts.glass = o; o.material = glassMaterial(); }
        else if (PARTS.includes(key)) {
          parts[key] = o;
          o.material = o.material.clone();
          if (colors[key]) o.material.color.set(colors[key]);
        }
      });
      return { root, parts };
    },
  };
}

// 석회수 검출관: 시험관 + 고무마개 + 비커 쪽(−X)으로 굽은 유리관
export function createTube(color) {
  const glass = lathe([[0, 0], [0.007, 0.0015], [0.0125, 0.008], [0.0125, 0.125], [0.0138, 0.128]], glassMaterial(), 18);
  glass.renderOrder = 3;
  const liquid = mesh(new THREE.CylinderGeometry(0.0112, 0.0095, 1, 16).translate(0, 0.5, 0), std(color, { transparent: true, roughness: 0.2, emissiveIntensity: 0.22 }), 0, 0.004);
  liquid.scale.y = 0.066; liquid.renderOrder = 1; liquid.material.depthWrite = false;
  const bend = new THREE.CatmullRomCurve3([[0, 0.12], [0, 0.165], [-0.012, 0.176], [-0.05, 0.176], [-0.062, 0.165], [-0.062, 0.118]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return { root: group(glass, liquid, cyl(0.0125, 0.0105, 0.016, MAT.rubber.clone(), 0, 0.118), mesh(new THREE.TubeGeometry(bend, 18, 0.0026, 6), std('#a9c6cf', { roughness: 0.2 }))), parts: { glass, liquid } };
}

export const FONT = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Noto Sans CJK KR",sans-serif';

// 병·스포이트 받침에 감는 이름표. 종이는 옆면까지 감고(206°), 글자는 앞에서 보이는 폭 안에만 씁니다.
export function labelMesh(text, color, { r, h, y, arc = 3.6, w = 512 }) {
  const ph = Math.round((w * h) / (r * arc)), lines = labelLines(text), room = (w * 1.4) / arc;
  const map = textTexture(w, ph, (g) => {
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, ph);
    g.fillStyle = color; g.fillRect(0, 0, w, ph * 0.1); g.fillRect(0, ph * 0.9, w, ph * 0.1);
    g.fillStyle = '#17252b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = ph * (lines.length > 1 ? 0.4 : 0.56);
    const fits = () => { g.font = `800 ${size}px ${FONT}`; return lines.every((t) => g.measureText(t).width <= room); };
    while (!fits()) size *= 0.95;
    lines.forEach((t, i) => g.fillText(t, w / 2, ph * 0.52 + (i - (lines.length - 1) / 2) * size * 0.98));
  });
  const m = mesh(new THREE.CylinderGeometry(r, r, h, 28, 1, true, -arc / 2, arc), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }), 0, y);
  m.renderOrder = 4;
  return m;
}
