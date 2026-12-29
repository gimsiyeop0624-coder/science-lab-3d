// 거품·물줄기·방울·튀김. 상태는 바꾸지 않고 보여 주기만 합니다.
import * as THREE from 'three';
import { textTexture } from './textures.js';

const COUNT = 26;
const bubbleGeo = new THREE.SphereGeometry(1, 8, 6);
const bubbleMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, transparent: true, opacity: 0.85 });
const M = new THREE.Matrix4();

export function createBubbles(radius) {
  const mesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, COUNT);
  mesh.renderOrder = 2; mesh.visible = false; mesh.frustumCulled = false;
  const seeds = Array.from({ length: COUNT }, (_, i) => ({ a: i * 2.4, r: Math.sqrt((i + 0.5) / COUNT) * radius * 0.86, s: 0.0022 + ((i * 7) % 5) * 0.0006, v: 0.7 + ((i * 13) % 7) * 0.12, p: (i * 0.37) % 1 }));
  return {
    mesh,
    // surge 1 → 0: 막 닿았을 때 거품이 높이 솟습니다
    update(t, fizz, bottom, top, surge = 0) {
      mesh.visible = fizz > 0;
      if (!mesh.visible) return;
      const rise = top - bottom + 0.012 * fizz + 0.026 * surge * fizz;
      seeds.forEach((b, i) => {
        const k = (b.p + t * b.v) % 1, on = i / COUNT < 0.25 + fizz * 0.75;
        const s = on ? b.s * (1 + surge * 0.8) * (0.5 + k * 0.8) * (k > 0.93 ? (1 - k) / 0.07 : 1) : 0;
        M.makeScale(s, s, s).setPosition(Math.cos(b.a + k) * b.r, bottom + k * rise, Math.sin(b.a + k) * b.r);
        mesh.setMatrixAt(i, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// 비커 속 고체. ribbon은 반응하는 동안 거품에 떠오르고, powder·chunk는 바닥에 쌓이고, cube(얼음)는 물에 뜹니다.
// count: 넣은 조각·스푼, left: 남은 몫 0..1
const SOLID_GEO = {
  ribbon: () => new THREE.BoxGeometry(0.024, 0.0012, 0.005), powder: () => new THREE.OctahedronGeometry(0.0034),
  chunk: () => new THREE.DodecahedronGeometry(0.0056).scale(1.25, 0.75, 1), cube: () => new THREE.BoxGeometry(0.02, 0.017, 0.02),
};
export function createSolid(shape, color, radius) {
  const ribbon = shape === 'ribbon', cube = shape === 'cube', PER = shape === 'powder' ? 16 : 1, N = PER * (shape === 'powder' ? 4 : 12);
  const geo = SOLID_GEO[shape]();
  // 액체 뒤에 그려야 비커 옆에서도 보입니다
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: cube ? 0.15 : 0.55, transparent: true, opacity: cube ? 0.72 : 1, emissive: cube ? '#3a6f8a' : '#000000', emissiveIntensity: 0.35 }), N);
  mesh.renderOrder = 2; mesh.visible = false; mesh.frustumCulled = false;
  const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  let lift = 0;
  return {
    mesh,
    update(t, dt, count, left, lively, bottom, top) {
      mesh.visible = count > 0 && left > 0;
      if (!mesh.visible) { lift = 0; return; }
      lift += ((ribbon && lively ? 1 : 0) - lift) * Math.min(1, dt * 4);
      const shown = Math.min(N, Math.ceil(count * PER));
      for (let i = 0; i < N; i++) {
        const a = i * 2.4 + (lively && ribbon ? t * 0.7 : 0), k = i < shown ? Math.sqrt(left) : 0;
        if (ribbon) {
          const r = Math.sqrt((i + 0.3) / 12) * (radius - 0.013), wob = lively ? Math.sin(t * 17 + i * 2) : 0;
          P.set(Math.cos(a) * r, bottom + 0.002 + i * 0.0013 + lift * Math.max(0, top - bottom - 0.003) + wob * 0.0012, Math.sin(a) * r);
          Q.setFromEuler(E.set(wob * 0.2, a * 1.7, 0.12 * Math.sin(i * 3) + wob * 0.15)); S.set(k, k > 0 ? 1 : 0, 0.5 * k + 0.5 * Math.min(1, k * 9));
        } else if (cube) {
          // 세 조각씩 겹치고, 물이 있으면 수면에 떠서 조금씩 흔들립니다
          const row = Math.floor(i / 3), s = i < shown ? Math.cbrt(left) : 0, c = (i % 3) * 2.094 + row * 1.05, float = Math.max(bottom + 0.0085, top - 0.006 - row * 0.016);
          P.set(Math.cos(c) * radius * 0.5, float + (top > bottom + 0.012 ? Math.sin(t * 1.7 + i) * 0.0012 : row * 0.017), Math.sin(c) * radius * 0.5);
          Q.setFromEuler(E.set(0.12 * Math.sin(t * 1.3 + i * 2), c + i, 0.12 * Math.cos(t * 1.1 + i))); S.setScalar(s);
        } else if (shape === 'chunk') {
          const r = i ? Math.sqrt(((i % 6) + 0.5) / 6) * radius * 0.72 : 0;
          P.set(Math.cos(a) * r, bottom + 0.005 + Math.floor(i / 6) * 0.008, Math.sin(a) * r); Q.setFromEuler(E.set(i, i * 2.1, 0)); S.setScalar(k);
        } else {
          const r = Math.sqrt((i + 0.5) / N) * radius * 0.85;
          P.set(Math.cos(a) * r, bottom + 0.001 + ((i * 7) % 3) * 0.0012 * k, Math.sin(a) * r); Q.identity(); S.setScalar(k);
        }
        mesh.setMatrixAt(i, M.compose(P, Q, S));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// 끓을 때 피어오르는 흰 수증기. 점 28개를 한 번에 그립니다.
export function createSteam(scene) {
  const N = 28, pos = new Float32Array(N * 3), col = new Float32Array(N * 4).fill(1), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const puff = textTexture(64, 64, (g) => {
    const s = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    s.addColorStop(0, 'rgba(255,255,255,.9)'); s.addColorStop(0.5, 'rgba(255,255,255,.4)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  });
  const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ map: puff, size: 0.1, vertexColors: true, transparent: true, depthWrite: false }));
  cloud.frustumCulled = false; cloud.visible = false; cloud.renderOrder = 5; scene.add(cloud);
  let power = 0;
  return {
    get power() { return power; },
    hide() { power = 0; cloud.visible = false; },
    update(t, dt, want, x, y, z) {
      power += Math.sign(want - power) * Math.min(Math.abs(want - power), dt / 0.8);
      cloud.visible = power > 0.01;
      if (!cloud.visible) return;
      for (let i = 0; i < N; i++) {
        const k = (t * (0.34 + (i % 5) * 0.03) + i * 0.618) % 1, spread = 0.02 + 0.07 * k;
        pos[i * 3] = x + Math.cos(i * 2.4 + k * 2) * spread; pos[i * 3 + 1] = y + 0.02 + k * 0.42; pos[i * 3 + 2] = z + Math.sin(i * 2.4 + k * 2) * spread;
        col[i * 4 + 3] = power * 0.75 * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.05)) * (i / N < power ? 1 : 0);
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
  };
}

export function createStream(scene) {
  const mat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.85, roughness: 0.15 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.7, 1, 10), mat);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 8), mat);
  stream.visible = drop.visible = false;
  scene.add(stream, drop);
  return {
    hide() { stream.visible = drop.visible = false; },
    pour(x, yTop, yBottom, z, color, t, r = 0.0045) {
      const h = Math.max(0.002, yTop - yBottom), w = r * (1 + 0.18 * Math.sin(t * 31));
      mat.color.set(color); stream.visible = true;
      stream.scale.set(w, h, r * (1 + 0.18 * Math.cos(t * 27)));
      stream.position.set(x + Math.sin(t * 23) * r * 0.25, yBottom + h / 2, z);
    },
    drip(x, y, z, color) { mat.color.set(color); drop.visible = true; drop.position.set(x, y, z); },
  };
}

// 수면에 닿는 순간: 튀는 방울, 파문 고리, 닿은 곳에서 번지는 색
export function createImpact(scene, radius) {
  const N = 9, LIFE = 0.55;
  const see = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o })); m.visible = false; m.renderOrder = 2; scene.add(m); return m; };
  const wave = see(new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2), { color: '#ffffff' });
  const bloom = see(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), {});
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshStandardMaterial({ roughness: 0.2 }), N);
  drops.visible = drops.frustumCulled = false; scene.add(drops);
  let age = LIFE, size = 1, spread = false;
  const at = new THREE.Vector3();
  return {
    // big: 튀는 정도, color를 주면 색이 번집니다
    hit(x, y, z, dropColor, big, color) {
      age = 0; size = big; at.set(x, y, z); spread = !!color;
      drops.material.color.set(dropColor);
      if (color) bloom.material.color.set(color);
    },
    hide() { age = LIFE; wave.visible = bloom.visible = drops.visible = false; },
    update(dt, surfaceY) {
      if (age >= LIFE) return;
      age += dt;
      const k = Math.min(1, age / LIFE), y = surfaceY ?? at.y;
      wave.visible = k < 1; bloom.visible = k < 1 && spread; drops.visible = k < 0.75;
      wave.position.set(at.x, y + 0.0012, at.z); wave.scale.setScalar(radius * (0.15 + 0.83 * Math.sqrt(k))); wave.material.opacity = 0.75 * (1 - k);
      bloom.position.set(at.x, y + 0.0008, at.z); bloom.scale.setScalar(radius * Math.min(0.99, 0.12 + k * 1.3)); bloom.material.opacity = 0.9 * (1 - k * k);
      for (let i = 0; i < N; i++) {
        const a = i * 2.4, v = 0.05 + ((i * 5) % 4) * 0.016, up = (0.42 + ((i * 3) % 5) * 0.07) * size;
        const h = up * age - 3 * age * age, s = h > 0 ? 0.0016 * (0.7 + (i % 3) * 0.3) : 0;
        M.makeScale(s, s, s).setPosition(at.x + Math.cos(a) * v * age * 2, y + h, at.z + Math.sin(a) * v * age * 2);
        drops.setMatrixAt(i, M);
      }
      drops.instanceMatrix.needsUpdate = true;
    },
  };
}
