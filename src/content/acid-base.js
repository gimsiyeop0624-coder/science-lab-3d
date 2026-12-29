// 초등 「산과 염기 · 지시약」 실험 세트. 새 실험은 이 파일과 같은 모양의 데이터를 더 만들면 됩니다.

// 물질의 성질은 materials.js 한 곳에 있고, 여기서는 종류별로 나눠 씁니다.
import { byKind } from './materials.js';
import { HEATER, CART } from '../layout.js';

export const SOLUTIONS = byKind('solution');
export const INDICATORS = byKind('indicator');
export const SOLIDS = byKind('solid');
export const LIQUIDS = byKind('liquid'); // 물이 아닌 액체(식용유). 병 모양과 붓는 법은 용액과 같습니다

export const POUR_ML = 20;
export const DROP_ML = 2; // 1방울
export const BOTTLE_ML = 120;
export const DROPPER_ML = 20;
export const BEAKER_ML = 250;
export const JAR_COUNT = 12; // 고체 병에 든 조각·스푼 수
export const TUBE_ML = 15; // 검출관에 든 석회수

// 한 번에 넣는 양. unit을 곱하면 mL가 됩니다. 고체는 조각·스푼 수 그대로입니다.
export const DOSES = {
  liquid: { options: [5, 10, 20, 40], start: 20, unit: 1, suffix: ' mL' },
  drop: { options: [1, 2, 3, 5], start: 1, unit: DROP_ML, suffix: '방울' },
  solid: { options: [1, 2, 3], start: 1, unit: 1, suffix: '' },
};

// 처음 배치: 비커·식초·양배추는 걷지 않고 쓰는 첫 실험, 그 뒤의 다섯 병은 새 실험 재료입니다.
// 다섯 병은 시선과 겹치지 않게 옆으로 펼치고, 통로 쪽에서도 서로 가리지 않게 세 줄로 엇갈려 둡니다.
// 비커 2는 물을 담아 가열대에 올려 두어 불만 켜면 끓습니다. 나머지는 준비실 선반에 있습니다.
// 선반은 surface = 칸, u = 칸 가운데에서 좌우 거리(m)
const NEW = ['oil', 'salt', 'mg', 'hcl', 'water'];
const KIT = {
  beaker: { surface: 'table-1', x: 0, z: -0.95 }, vinegar: { surface: 'table-1', x: 0, z: -1.075 }, cabbage: { surface: 'table-1', x: 0, z: -0.825 },
  ...Object.fromEntries(NEW.map((id, i) => [id, { surface: 'table-1', x: -0.54 - (i % 3) * 0.12, z: -1.33 + i * 0.14 }])),
};
export const INITIAL_PROPS = [
  ...Object.entries({ ...SOLUTIONS, ...LIQUIDS }).map(([id, m]) => ({ id, kind: 'bottle', ...(KIT[id] || { surface: 'shelf-a-3', u: m.u }) })),
  ...Object.entries(SOLIDS).map(([id, m]) => ({ id, kind: 'solid', ...(KIT[id] || { surface: 'shelf-a-2', u: m.u }) })),
  { id: 'detector-1', kind: 'detector', name: '석회수 검출관', solution: 'limewater', surface: 'shelf-a-2', u: 0 },
  { id: 'beaker-1', kind: 'beaker', name: '비커 1', ...KIT.beaker },
  { id: 'beaker-2', kind: 'beaker', name: '비커 2', surface: 'heater', x: HEATER.x, z: HEATER.z, start: { water: 40 } },
  { id: 'beaker-3', kind: 'beaker', name: '비커 3', surface: 'shelf-b-2', u: -0.22 },
  { id: 'cabbage', kind: 'dropper', ...KIT.cabbage },
  { id: 'btb', kind: 'dropper', surface: 'shelf-b-3', u: -0.1 },
  ...[1, 2, 3, 4].map((n, i) => ({ id: `litmus-${n}`, kind: 'litmus', name: `리트머스 시험지 ${n}`, surface: 'shelf-b-2', u: 0.16 + i * 0.2 })),
  // 바구니는 준비 카트에, 도구는 서랍과 캐비닛 안에 있습니다
  { id: 'basket', kind: 'basket', name: '실험 바구니', surface: 'cart', x: CART.x, z: CART.z },
  { id: 'magnet', kind: 'magnet', name: '자석', surface: 'drawer-1', x: -1.44, z: -0.34 },
  { id: 'litmus-5', kind: 'litmus', name: '리트머스 시험지 5', surface: 'drawer-1', x: -1.24, z: -0.34 },
  { id: 'thermo', kind: 'thermo', name: '온도계', surface: 'drawer-2', x: 0.22, z: -0.34 },
  { id: 'goggles', kind: 'goggles', name: '안전안경', surface: 'drawer-2', x: 0.45, z: -0.34 },
  { id: 'beaker-4', kind: 'beaker', name: '비커 4', surface: 'cabinet-1', x: 6.9, z: 1.96 },
];

export const TIPS = {
  lines: [
    '양배추 지시약: 산성 빨강 · 중성 보라 · 염기 파랑~노랑',
    'BTB 용액: 산성 노랑 · 중성 초록 · 염기 파랑',
    '산 + 베이킹소다·탄산 칼슘 → 이산화 탄소, 산 + 마그네슘 → 수소',
    '이산화 탄소만 석회수 검출관을 뿌옇게 해요.',
    '가열대는 뜨거우니 조심! 램프는 뚜껑을 덮어 꺼요.',
  ],
  steps: [
    '실험대의 식초를 비커에 2번 붓기',
    '양배추 지시약 떨어뜨리기 → 빨강',
    '준비실에서 베이킹소다수를 가져와 2번 붓기 → 거품, 보라',
    '싱크대에서 씻고 비눗물·석회수로 다시 해 보기',
  ],
};
