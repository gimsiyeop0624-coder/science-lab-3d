// 거품·물줄기·방울·튀김. 상태는 바꾸지 않고 보여 주기만 합니다.
import * as THREE from 'three';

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
        const s = on ? b.s * (1 + surge * 0.5) * (0.5 + k * 0.8) * (k > 0.93 ? (1 - k) / 0.07 : 1) : 0;
        M.makeScale(s, s, s).setPosition(Math.cos(b.a + k) * b.r, bottom + k * rise, Math.sin(b.a + k) * b.r);
        mesh.setMatrixAt(i, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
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
