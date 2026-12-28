// 초등 「산과 염기 · 지시약」 실험 세트. 새 실험은 이 파일과 같은 모양의 데이터를 더 만들면 됩니다.

// 물질의 성질은 materials.js 한 곳에 있고, 여기서는 종류별로 나눠 씁니다.
import { byKind } from './materials.js';

export const SOLUTIONS = byKind('solution');
export const INDICATORS = byKind('indicator');
export const SOLIDS = byKind('solid');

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

// 처음 배치: 바로 해 볼 수 있게 비커·식초·양배추는 실험대에, 나머지는 준비실 선반에 둡니다.
// 선반은 surface = 칸, u = 칸 가운데에서 좌우 거리(m)
const KIT = { beaker: { surface: 'table-1', x: 0, z: -0.95 }, vinegar: { surface: 'table-1', x: 0, z: -1.075 }, cabbage: { surface: 'table-1', x: 0, z: -0.825 } };
export const INITIAL_PROPS = [
  ...Object.entries(SOLUTIONS).map(([id, m]) => ({ id, kind: 'bottle', ...(KIT[id] || { surface: 'shelf-a-3', u: m.u }) })),
  ...Object.entries(SOLIDS).map(([id, m]) => ({ id, kind: 'solid', surface: 'shelf-a-2', u: m.u })),
  { id: 'detector-1', kind: 'detector', name: '석회수 검출관', solution: 'limewater', surface: 'shelf-a-2', u: 0 },
  ...[1, 2, 3].map((n, i) => ({ id: `beaker-${n}`, kind: 'beaker', name: `비커 ${n}`, ...(n === 1 ? KIT.beaker : { surface: 'shelf-b-2', u: -0.78 + i * 0.28 }) })),
  { id: 'cabbage', kind: 'dropper', ...KIT.cabbage },
  { id: 'btb', kind: 'dropper', surface: 'shelf-b-3', u: -0.1 },
  ...[1, 2, 3, 4].map((n, i) => ({ id: `litmus-${n}`, kind: 'litmus', name: `리트머스 시험지 ${n}`, surface: 'shelf-b-2', u: 0.16 + i * 0.2 })),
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
