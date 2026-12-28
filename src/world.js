// 두 방의 벽·창·칠판·가구·문. 조준용 상자(aim)도 함께 만듭니다.
import * as THREE from 'three';
import { ROOMS, WALLS, WALL_H, DOOR, FIXTURES, FLOORS, SHELF_TIERS } from './layout.js';
import { MAT, box, textTexture, FONT } from './models.js';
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

function floorTexture(room) {
  const tex = textTexture(256, 256, (g) => {
    const tones = room === 'lab' ? ['#dcc39c', '#d6bb92', '#e0c9a4', '#d9bf97'] : ['#d5ddd8', '#cfd8d3', '#d9e0dc', '#d2dad6'];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = tones[i]; g.fillRect((i % 2) * 128, (i >> 1) * 128, 128, 128);
      g.strokeStyle = 'rgba(90,70,40,.16)'; g.strokeRect((i % 2) * 128, (i >> 1) * 128, 128, 128);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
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

const boardTexture = () => textTexture(1024, 420, (g, w, h) => {
  g.fillStyle = '#2d5a4c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f3f3e6'; g.textAlign = 'center';
  g.font = `700 66px ${FONT}`; g.fillText('산과 염기 · 지시약', w / 2, 110);
  g.font = `400 38px ${FONT}`; g.fillText('섞기 전에 색을 먼저 예상해 보세요', w / 2, 190);
  g.font = `700 30px ${FONT}`; g.fillText('양배추 지시약', 160, 306);
  for (let pH = 1; pH <= 13; pH++) {
    g.fillStyle = indicatorColor('cabbage', pH); g.fillRect(230 + pH * 54, 262, 50, 64);
    g.fillStyle = '#f3f3e6'; g.fillText(pH, 255 + pH * 54, 368);
  }
});

const posterTexture = () => textTexture(512, 700, (g, w, h) => {
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0a13a'; g.fillRect(0, 0, w, 120);
  g.fillStyle = '#fff'; g.font = `700 58px ${FONT}`; g.textAlign = 'center'; g.fillText('실험실 약속', w / 2, 80);
  g.fillStyle = '#39474d'; g.font = `600 36px ${FONT}`; g.textAlign = 'left';
  ['맛보거나 냄새 맡지 않기', '보안경과 장갑 쓰기', '뛰지 않고 걷기', '쓴 비커는 바로 씻기', '끝나면 손 씻기'].forEach((t, i) => g.fillText(`${i + 1}. ${t}`, 40, 215 + i * 98));
});

const skyTexture = () => textTexture(64, 256, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, '#a9d8f2'); s.addColorStop(0.65, '#e9f7fb'); s.addColorStop(0.66, '#a8cf96'); s.addColorStop(1, '#86b677');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
});

export function buildWorld(scene, models, { shadows }) {
  const aim = []; // 레이캐스트 대상
  const addAim = (mesh, data) => { solidAim(mesh); mesh.visible = false; mesh.userData = data; scene.add(mesh); mesh.updateMatrixWorld(true); aim.push(mesh); return mesh; };

  for (const f of FLOORS) {
    const w = f.maxX - f.minX + 0.15, d = f.maxZ - f.minZ, cx = (f.minX + f.maxX) / 2, cz = (f.minZ + f.maxZ) / 2;
    const map = floorTexture(f.room);
    map.repeat.set(w / 1.2, d / 1.2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, cz); floor.receiveShadow = true;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: '#f6f3ea' }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, WALL_H, cz);
    scene.add(floor, ceil);
    addAim(box(w, 0.1, d, MAT.white, cx, -0.1, cz), { type: 'floor', room: f.room });
    for (const x of [cx - w / 4, cx + w / 4]) {
      const lamp = box(1.2, 0.04, 0.24, new THREE.MeshBasicMaterial({ color: '#fffef6' }), x, WALL_H - 0.05, cz);
      scene.add(lamp);
    }
  }

  const ivory = flat('#f3efe0'), mint = flat('#b5d9cc');
  WALLS.forEach((b) => {
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ, x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2;
    const upper = box(w, WALL_H, d, ivory, x, 0, z);
    upper.receiveShadow = true;
    scene.add(upper, box(w + 0.012, 0.95, d + 0.012, mint, x, 0, z), box(w + 0.03, 0.09, d + 0.03, MAT.woodDark, x, 0, z));
    addAim(box(w, WALL_H, d, MAT.white, x, 0, z), { type: 'wall' });
  });
  // 문틀과 문 위 벽
  const doorZ = DOOR.hingeZ + DOOR.width / 2;
  scene.add(box(0.15, WALL_H - DOOR.height - 0.02, DOOR.width + 0.02, ivory, DOOR.hingeX, DOOR.height + 0.02, doorZ));
  scene.add(box(0.2, 0.06, DOOR.width + 0.16, MAT.woodDark, DOOR.hingeX, DOOR.height + 0.01, doorZ));
  for (const s of [-1, 1]) scene.add(box(0.2, DOOR.height + 0.06, 0.07, MAT.woodDark, DOOR.hingeX, 0, doorZ + s * (DOOR.width / 2 + 0.035)));
  scene.add(panel(0.72, 0.225, signTexture('준비실'), ROOMS.lab.maxX - 0.012, 1.72, doorZ + 0.98, -Math.PI / 2));
  scene.add(panel(0.72, 0.225, signTexture('실험실'), ROOMS.prep.minX + 0.012, 1.72, doorZ + 0.98, Math.PI / 2));

  // 창: 북쪽 벽
  const sky = new THREE.MeshBasicMaterial({ map: skyTexture() });
  for (const x of [-2.4, -0.1, 2.2]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.15), sky);
    pane.position.set(x, 1.82, ROOMS.lab.minZ + 0.012);
    scene.add(pane, box(1.92, 0.06, 0.1, MAT.white, x, 1.2, -2.96), box(1.92, 0.06, 0.06, MAT.white, x, 2.37, -2.97));
    for (const dx of [-0.93, 0, 0.93]) scene.add(box(0.05, 1.15, 0.06, MAT.white, x + dx, 1.24, -2.97));
  }
  scene.add(box(0.05, 1.42, 3.2, MAT.wood, -3.99, 0.93, 0.2), panel(3.1, 1.27, boardTexture(), -3.95, 1.645, 0.2, Math.PI / 2), box(0.1, 0.03, 3.1, MAT.woodDark, -3.93, 0.96, 0.2));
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

  const door = new THREE.Group();
  door.position.set(DOOR.hingeX, 0, DOOR.hingeZ);
  door.add(models.create('lab_door').root);
  scene.add(door);
  const doorAim = box(0.9, 2.1, 0.07, MAT.white, 0.45, 0, 0);
  doorAim.visible = false; doorAim.userData = { type: 'door' };
  solidAim(doorAim); door.add(doorAim); aim.push(doorAim);
  const setDoor = (angle) => { door.rotation.y = -Math.PI / 2 + angle; door.updateMatrixWorld(true); };
  setDoor(0);

  scene.add(new THREE.HemisphereLight('#ffffff', '#f6ecd9', 2.4));
  const sun = new THREE.DirectionalLight('#fff3da', 1.25);
  sun.position.set(-1.5, 6, -5.5); sun.target.position.set(0.8, 0, 0.4);
  if (shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 14 });
    sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  }
  const fill = new THREE.DirectionalLight('#eaf4ff', 0.5);
  fill.position.set(3, 3, 6);
  scene.add(sun, sun.target, fill);
  return { aim, setDoor };
}
