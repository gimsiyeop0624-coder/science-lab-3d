// 캔버스로 그리는 표면 무늬. 모두 512px 이하이고 처음에 한 번만 그립니다.
import * as THREE from 'three';

export function textTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const tiled = (draw) => { const t = textTexture(512, 512, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
// 열 때마다 같은 무늬가 나오게 하는 난수
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// 나무결: 널 4장. 물결의 주기가 정수라 이어 붙여도 틈이 없습니다.
export const woodTexture = () => tiled((g, w, h) => {
  const rnd = random(11), tones = ['#d2ac7b', '#c9a170', '#d6b283', '#cda676'], board = h / 4;
  tones.forEach((tone, i) => {
    const top = i * board;
    g.save(); g.beginPath(); g.rect(0, top, w, board); g.clip();
    g.fillStyle = tone; g.fillRect(0, top, w, board);
    for (let n = 0; n < 34; n++) {
      const y = top + rnd() * board, a = 1 + rnd() * 4, f = 1 + Math.floor(rnd() * 2), p = rnd() * 6.3;
      g.strokeStyle = n % 4 ? `rgba(116,74,34,${0.07 + rnd() * 0.13})` : 'rgba(255,236,200,.2)';
      g.lineWidth = 0.7 + rnd() * 1.8;
      g.beginPath();
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * f + p) * a);
      g.stroke();
    }
    g.fillStyle = 'rgba(80,48,20,.4)'; g.fillRect(0, top, w, 1.5);
    g.restore();
  });
});

// 바닥 타일 2×2. 색은 재질에서 입혀 두 방이 한 장을 함께 씁니다.
export const floorTexture = () => tiled((g, w) => {
  const rnd = random(23), s = w / 2;
  ['#f4f4f4', '#dedede', '#d8d8d8', '#efefef'].forEach((tone, i) => {
    const x = (i % 2) * s, y = (i >> 1) * s;
    g.fillStyle = tone; g.fillRect(x, y, s, s);
    for (let n = 0; n < 260; n++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(70,70,70,.13)';
      g.fillRect(x + rnd() * s, y + rnd() * s, 1 + rnd() * 2.5, 1 + rnd() * 2.5);
    }
    g.strokeStyle = '#a2a2a2'; g.lineWidth = 5; g.strokeRect(x, y, s, s);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.strokeRect(x + 5, y + 5, s - 10, s - 10);
  });
});

// 벽 아래 타일 띠. 한 장이 띠의 높이 전체라, 바닥 쪽 그늘도 함께 그립니다.
export const wainscotTexture = () => tiled((g, w, h) => {
  const rnd = random(37), s = w / 4;
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * s, y = (i >> 2) * s, d = Math.round(rnd() * 12);
    g.fillStyle = `rgb(${158 - d},${200 - d},${186 - d})`; g.fillRect(x, y, s, s);
    g.fillStyle = 'rgba(255,255,255,.24)'; g.fillRect(x + 4, y + 4, s - 8, 3); g.fillRect(x + 4, y + 4, 3, s - 8);
    g.strokeStyle = '#d7e4dc'; g.lineWidth = 4; g.strokeRect(x, y, s, s);
  }
  const ao = g.createLinearGradient(0, 0, 0, h);
  ao.addColorStop(0, 'rgba(24,46,44,0)'); ao.addColorStop(0.45, 'rgba(24,46,44,.05)'); ao.addColorStop(1, 'rgba(24,46,44,.42)');
  g.fillStyle = ao; g.fillRect(0, 0, w, h);
});

// 결을 낸 스테인리스
export const steelTexture = () => tiled((g, w, h) => {
  const rnd = random(53);
  g.fillStyle = '#b4bcc0'; g.fillRect(0, 0, w, h);
  for (let n = 0; n < 900; n++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(50,62,70,.1)';
    g.fillRect(0, rnd() * h, w, 0.6 + rnd() * 1.6);
  }
});

// 창밖: 하늘·구름·산·나무·운동장
export const skyTexture = () => textTexture(512, 320, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h * 0.7);
  s.addColorStop(0, '#7fbde6'); s.addColorStop(1, '#d3e9f0');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.8)';
  for (const [x, y, r] of [[92, 74, 22], [120, 62, 30], [152, 76, 21], [342, 106, 17], [366, 96, 24], [394, 108, 16]]) { g.beginPath(); g.ellipse(x, y, r * 1.35, r * 0.8, 0, 0, 7); g.fill(); }
  const hill = (color, y, a, f) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y - Math.sin((x / w) * f + 1) * a); g.lineTo(w, h); g.fill(); };
  hill('#8fb5b0', 196, 26, 7); hill('#79a578', 214, 14, 11);
  const rnd = random(71);
  for (let i = 0; i < 15; i++) {
    const x = i * 36 + rnd() * 16, r = 13 + rnd() * 9;
    g.fillStyle = '#7b5d41'; g.fillRect(x - 2, 226, 4, 16);
    g.fillStyle = ['#4f8655', '#5d9560', '#47794f'][i % 3]; g.beginPath(); g.arc(x, 226 - r * 0.4, r, 0, 7); g.fill();
  }
  g.fillStyle = '#c9b488'; g.fillRect(0, 240, w, h);
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, 292, 190, 28, 0, 0, 7); g.stroke();
});

// 위치에서 무늬 좌표를 만듭니다. GLB에 UV가 없어도 무늬 크기가 실제 길이(m)로 맞습니다.
export function planarUV(geo, size, sizeV = size, offset = { x: 0, y: 0, z: 0 }) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + offset.x, y = p.getY(i) + offset.y, z = p.getZ(i) + offset.z;
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [x, z] : ax > az ? [z, y] : [x, y];
    uv[i * 2] = u / size; uv[i * 2 + 1] = v / sizeV;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
