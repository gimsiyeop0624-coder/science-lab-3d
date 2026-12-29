// 물질 등록표. 물질마다 성질만 적고, 반응은 chem.js가 태그·이온·수치를 보고 계산합니다.
//
// kind   solution(시약병) · liquid(물이 아닌 액체 병) · indicator(스포이트) · solid(고체 병) · gas
// 물성   density g/cm³, molarMass g/mol, cp J/(g·K), solubility 물에 녹는 정도 mol/L
// 산염기 refPH 순수 용액의 기준 pH, totals 약산·탄산의 전체 농도 mol/L. 센 이온의 양은 chem.js가 역산합니다.
// cation 녹으면 나오는(또는 용액의 센 염기를 이루는) 양이온과 전하
// 고체   unit 1조각·1스푼의 mmol, rate 0.1 M 산에서 1 mmol이 녹는 처음 속도 mmol/s(교실용 값),
//        thin 1에 가까울수록 닳아도 겉넓이가 유지됨(얇은 리본), activity 수소보다 얼마나 잘 녹는지(−E°, V)
// dH     산과의 반응열 kJ/mol(고체 1몰), ksp 용해도곱(있으면 앙금이 될 수 있음)
// 물과   miscible false면 물과 섞이지 않고 층이 됨, saturation 물 1 mL에 녹는 mmol의 [°C, 값] 표,
//        dissolveRate 처음 녹는 빠르기 1/s(교실용)
// melt   녹는점 at °C, 녹아서 되는 물질 into, 녹는 열 heat J/mmol, 빠르기 rate mmol/s(교실용)
// magnetic 자석에 붙음
// u      준비실 시약 선반에서 좌우 자리(m)
export const MATERIALS = {
  vinegar: { kind: 'solution', name: '식초', formula: 'CH₃COOH', state: 'aq', tags: ['acid'], trait: '약산성', refPH: 2.5, totals: { acetate: 0.6 }, tint: '#f5edc4', cap: '#c9523f', density: 1.01, molarMass: 60.05, cp: 4.18 },
  lemon: { kind: 'solution', name: '레몬즙', formula: 'C₆H₈O₇', state: 'aq', tags: ['acid'], trait: '산성', refPH: 2.2, totals: { citrate: 0.3 }, tint: '#f3ea98', cap: '#e0b321', density: 1.03, molarMass: 192.12, cp: 4.18, u: -0.45 },
  water: { kind: 'solution', name: '물', formula: 'H₂O', state: 'l', tags: [], trait: '중성', refPH: 7.0, totals: {}, tint: '#d9ebf2', cap: '#5b9fc4', density: 1.0, molarMass: 18.02, cp: 4.18, u: -0.15 },
  baking_soda: { kind: 'solution', name: '베이킹소다수', formula: 'NaHCO₃', state: 'aq', tags: ['base'], trait: '약염기', refPH: 8.5, totals: { carbonate: 1.0 }, tint: '#eaf0f1', cap: '#4b74b8', density: 1.06, molarMass: 84.01, cp: 4.18, u: 0.15 },
  soap: { kind: 'solution', name: '비눗물', formula: '', state: 'aq', tags: ['base'], trait: '염기', refPH: 10.0, totals: { soapBase: 0.727 }, tint: '#e0ecdf', cap: '#4f9e74', density: 1.0, cp: 4.18, u: 0.45 },
  limewater: { kind: 'solution', name: '묽은 석회수', formula: 'Ca(OH)₂', state: 'aq', tags: ['base', 'hydroxide'], trait: '강염기', refPH: 11.5, totals: {}, cation: { id: 'Ca', charge: 2 }, tint: '#eef1ec', cap: '#7d6bb0', density: 1.0, molarMass: 74.09, solubility: 0.02, cp: 4.18, u: 0.75 },
  hcl: { kind: 'solution', name: '묽은 염산', formula: 'HCl', state: 'aq', tags: ['acid', 'strong'], trait: '강산', refPH: 1.0, totals: {}, tint: '#e3ecee', cap: '#d9772e', density: 1.0, molarMass: 36.46, cp: 4.18, u: -0.75 },

  cabbage: {
    kind: 'indicator', name: '자주색 양배추 지시약', short: '양배추', call: '양배추 지시약', state: 'aq', tags: ['indicator'], tint: '#7046b5', density: 1.0, cp: 4.18,
    stops: [[1, '#d2122e'], [2.5, '#e0274f'], [3.5, '#d9468a'], [4.5, '#c2509f'], [6, '#8f4fb0'], [7, '#7046b5'],
      [8, '#3f62c8'], [9, '#2379c0'], [10, '#1f9a63'], [11, '#4aae45'], [11.5, '#93b92f'], [12, '#cfc22c'], [14, '#ecd31c']],
  },
  btb: {
    kind: 'indicator', name: 'BTB 용액', short: 'BTB', state: 'aq', tags: ['indicator'], tint: '#3fa34d', density: 1.0, cp: 4.18,
    stops: [[5.8, '#f1d21b'], [6.7, '#3fa34d'], [7.1, '#3fa34d'], [7.8, '#1f62c4']],
  },

  mg: { kind: 'solid', name: '마그네슘', formula: 'Mg', state: 's', tags: ['metal'], shape: 'ribbon', count: '조각', unit: 1.0, activity: 2.37, cation: { id: 'Mg', charge: 2 }, rate: 0.75, thin: 2 / 3, dH: -462, tint: '#b4babf', cap: '#6d7880', density: 1.74, molarMass: 24.31, cp: 1.02, solubility: 0, u: -0.3 },
  caco3: { kind: 'solid', name: '탄산 칼슘', formula: 'CaCO₃', state: 's', tags: ['carbonate', 'precipitate'], shape: 'powder', count: '스푼', unit: 0.5, cation: { id: 'Ca', charge: 2 }, rate: 1.4, thin: 1 / 3, dH: -15.3, ksp: 3.3e-9, tint: '#f6f4ec', cap: '#8a6f55', density: 2.71, molarMass: 100.09, cp: 0.82, solubility: 1.3e-4, u: 0.3 },

  iron: { kind: 'solid', name: '철가루', formula: 'Fe', state: 's', tags: ['metal'], magnetic: true, shape: 'powder', count: '스푼', unit: 1.0, activity: 0.44, cation: { id: 'Fe', charge: 2, tint: '#a9cf9a' }, rate: 0.12, thin: 1 / 3, dH: -89, tint: '#4a4d52', cap: '#3f454b', density: 7.87, molarMass: 55.85, cp: 0.45, solubility: 0, u: 0.5 },
  zinc: { kind: 'solid', name: '아연', formula: 'Zn', state: 's', tags: ['metal'], shape: 'chunk', count: '조각', unit: 1.0, activity: 0.76, cation: { id: 'Zn', charge: 2 }, rate: 0.35, thin: 1 / 2, dH: -154, tint: '#8f9aa6', cap: '#7f8fa3', density: 7.14, molarMass: 65.38, cp: 0.39, solubility: 0, u: 0.68 },
  copper: { kind: 'solid', name: '구리', formula: 'Cu', state: 's', tags: ['metal'], shape: 'chunk', count: '조각', unit: 1.0, activity: -0.34, rate: 0, tint: '#c4713f', cap: '#b8623a', density: 8.96, molarMass: 63.55, cp: 0.39, solubility: 0, u: 0.86 },

  salt: { kind: 'solid', name: '소금', formula: 'NaCl', state: 's', tags: [], shape: 'powder', count: '스푼', unit: 85, saturation: [[0, 6.1], [20, 6.14], [40, 6.28], [60, 6.41], [80, 6.58], [100, 6.67]], dissolveRate: 0.4, tint: '#ffffff', cap: '#4d86b8', density: 2.16, molarMass: 58.44, u: -0.13 },
  sugar: { kind: 'solid', name: '설탕', formula: 'C₁₂H₂₂O₁₁', state: 's', tags: [], shape: 'powder', count: '스푼', unit: 45, saturation: [[0, 5.25], [20, 6.1], [40, 7.2], [60, 8.4], [80, 10.3], [100, 13.9]], dissolveRate: 0.3, tint: '#fbf3df', cap: '#d98aa5', density: 1.59, molarMass: 342.3, u: -0.75 },
  sand: { kind: 'solid', name: '모래', formula: 'SiO₂', state: 's', tags: [], shape: 'powder', count: '스푼', unit: 1.0, tint: '#c9a66b', cap: '#a8854c', density: 2.65, molarMass: 60.08, solubility: 0, u: -0.5 },
  ice: { kind: 'solid', name: '얼음', formula: 'H₂O', state: 's', tags: [], shape: 'cube', count: '조각', unit: 555, melt: { at: 0, into: 'water', heat: 6.01, rate: 40 }, tint: '#d5eefa', cap: '#8fd0ee', density: 0.917, molarMass: 18.02, u: -0.25 },

  oil: { kind: 'liquid', name: '식용유', formula: '', state: 'l', tags: [], trait: '물과 안 섞임', miscible: false, tint: '#e8c84a', cap: '#d9a916', density: 0.92, cp: 1.9, u: -0.45 },

  // 알코올램프 연료. burnW: 비커에 전해지는 열(W). 실제 램프는 15~25 W쯤이라 교실용으로 약 25배 빠르게 했습니다
  ethanol: { kind: 'fuel', name: '에탄올', formula: 'C₂H₅OH', state: 'l', tags: ['fuel'], dH: -1367, burnW: 520, density: 0.789, molarMass: 46.07, cp: 2.44 },

  co2: { kind: 'gas', name: '이산화 탄소', formula: 'CO₂', state: 'g', tags: ['gas', 'acid'], molarMass: 44.01, density: 0.00184, solubility: 0.033 },
  h2: { kind: 'gas', name: '수소', formula: 'H₂', state: 'g', tags: ['gas', 'fuel'], molarMass: 2.016, density: 0.0000838, solubility: 0.0008 },
};

export const byKind = (kind) => Object.fromEntries(Object.entries(MATERIALS).filter(([, m]) => m.kind === kind));
