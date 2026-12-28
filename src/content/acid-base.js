// 초등 「산과 염기 · 지시약」 실험 세트. 새 실험은 이 파일과 같은 모양의 데이터를 더 만들면 됩니다.

// totals: 약산·탄산 등의 전체 농도(mol/L). refPH: 순수 용액의 기준 pH.
// 센 이온(Na⁺·K⁺·Ca²⁺)의 양은 refPH에 맞게 chem.js가 역산합니다.
export const SOLUTIONS = {
  vinegar: { name: '식초', trait: '약산성', refPH: 2.5, totals: { acetate: 0.6 }, tint: '#f5edc4', cap: '#c9523f' },
  lemon: { name: '레몬즙', trait: '산성', refPH: 2.2, totals: { citrate: 0.3 }, tint: '#f3ea98', cap: '#e0b321' },
  water: { name: '물', trait: '중성', refPH: 7.0, totals: {}, tint: '#d9ebf2', cap: '#5b9fc4' },
  baking_soda: { name: '베이킹소다수', trait: '약염기', refPH: 8.5, totals: { carbonate: 1.0 }, tint: '#eaf0f1', cap: '#4b74b8' },
  soap: { name: '비눗물', trait: '염기', refPH: 10.0, totals: { soapBase: 0.727 }, tint: '#e0ecdf', cap: '#4f9e74' },
  limewater: { name: '묽은 석회수', trait: '강염기', refPH: 11.5, totals: {}, tint: '#eef1ec', cap: '#7d6bb0' },
};

// 색표: [pH, 색]. 사이는 보간합니다.
export const INDICATORS = {
  cabbage: {
    name: '자주색 양배추 지시약', short: '양배추', call: '양배추 지시약', tint: '#7046b5',
    stops: [[1, '#d2122e'], [2.5, '#e0274f'], [3.5, '#d9468a'], [4.5, '#c2509f'], [6, '#8f4fb0'], [7, '#7046b5'],
      [8, '#3f62c8'], [9, '#2379c0'], [10, '#1f9a63'], [11, '#4aae45'], [11.5, '#93b92f'], [12, '#cfc22c'], [14, '#ecd31c']],
  },
  btb: {
    name: 'BTB 용액', short: 'BTB', tint: '#3fa34d',
    stops: [[5.8, '#f1d21b'], [6.7, '#3fa34d'], [7.1, '#3fa34d'], [7.8, '#1f62c4']],
  },
};

export const POUR_ML = 20;
export const DROP_ML = 2;
export const BOTTLE_ML = 120;
export const DROPPER_ML = 20;
export const BEAKER_ML = 250;

// 처음 배치: 바로 해 볼 수 있게 비커·식초·양배추는 실험대에, 나머지는 준비실 선반에 둡니다.
// 선반은 surface = 칸, u = 칸 가운데에서 좌우 거리(m)
const KIT = { beaker: { surface: 'table-1', x: 0, z: -0.95 }, vinegar: { surface: 'table-1', x: 0, z: -1.075 }, cabbage: { surface: 'table-1', x: 0, z: -0.825 } };
export const INITIAL_PROPS = [
  ...Object.keys(SOLUTIONS).map((id, i) => ({ id, kind: 'bottle', ...(KIT[id] || { surface: 'shelf-a-3', u: -0.75 + i * 0.3 }) })),
  ...[1, 2, 3].map((n, i) => ({ id: `beaker-${n}`, kind: 'beaker', name: `비커 ${n}`, ...(n === 1 ? KIT.beaker : { surface: 'shelf-b-2', u: -0.78 + i * 0.28 }) })),
  { id: 'cabbage', kind: 'dropper', ...KIT.cabbage },
  { id: 'btb', kind: 'dropper', surface: 'shelf-b-3', u: -0.1 },
  ...[1, 2, 3, 4].map((n, i) => ({ id: `litmus-${n}`, kind: 'litmus', name: `리트머스 시험지 ${n}`, surface: 'shelf-b-2', u: 0.16 + i * 0.2 })),
];

export const TIPS = {
  lines: [
    '양배추 지시약은 산성에서 빨강, 중성에서 보라, 염기에서 파랑·초록·노랑이 돼요.',
    'BTB 용액은 산성 노랑, 중성 초록, 염기 파랑이에요.',
    '식초와 베이킹소다가 만나면 이산화 탄소 거품이 나요.',
  ],
  steps: [
    '실험대의 식초를 비커에 2번 붓기',
    '양배추 지시약 떨어뜨리기 → 빨강',
    '준비실에서 베이킹소다수를 가져와 2번 붓기 → 거품, 보라',
    '싱크대에서 씻고 비눗물·석회수로 다시 해 보기',
  ],
};
