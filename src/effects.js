// 거품·물줄기·방울. 상태는 바꾸지 않고 보여 주기만 합니다.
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
    update(t, fizz, bottom, top) {
      mesh.visible = fizz > 0;
      if (!mesh.visible) return;
      const rise = top - bottom + 0.012 * fizz; // 수면 위로 조금 솟았다 터집니다
      seeds.forEach((b, i) => {
        const k = (b.p + t * b.v) % 1, on = i / COUNT < 0.25 + fizz * 0.75;
        const s = on ? b.s * (0.5 + k * 0.8) * (k > 0.93 ? (1 - k) / 0.07 : 1) : 0;
        M.makeScale(s, s, s).setPosition(Math.cos(b.a + k) * b.r, bottom + k * rise, Math.sin(b.a + k) * b.r);
        mesh.setMatrixAt(i, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createStream(scene) {
  const mat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.8, roughness: 0.15 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.7, 1, 10), mat);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 8), mat);
  stream.visible = drop.visible = false;
  scene.add(stream, drop);
  return {
    hide() { stream.visible = drop.visible = false; },
    pour(x, yTop, yBottom, z, color, r = 0.0045) {
      const h = Math.max(0.002, yTop - yBottom);
      mat.color.set(color); stream.visible = true;
      stream.scale.set(r, h, r); stream.position.set(x, yBottom + h / 2, z);
    },
    drip(x, y, z, color) { mat.color.set(color); drop.visible = true; drop.position.set(x, y, z); },
  };
}
