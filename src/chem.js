// 용액 계산 (화면과 무관한 순수 함수)
//
// 전하 균형식:  SID + [H⁺] = [OH⁻] + Σ Cᵢ·zᵢ(pH)
//   SID  : 반응에 끼지 않는 센 이온(Na⁺·K⁺·Ca²⁺)의 전하 농도 = 염기 당량
//   Cᵢ   : 약산 계열의 전체 농도,  zᵢ : 그 pH에서 약산 1몰이 띠는 평균 음전하
// pH가 오르면 오른쪽이 항상 커지므로 이분법으로 해를 하나 찾습니다. 용액 짝에 따른 분기는 없습니다.
//
// 탄산은 물에 녹을 수 있는 CO₂(약 0.033 mol/L, 25℃·1기압)를 넘은 만큼 기체로 나갑니다.
// 표시 pH는 넘친 CO₂가 모두 빠져나간 뒤의 값이고, 거품은 그 기체(gas)가 남은 동안만 보입니다.
//
// 고체·앙금·온도는 시간에 따라 변하므로 advance()가 조금씩 진행합니다. 어떤 물질이 반응하는지는
// id가 아니라 materials.js의 태그(metal, carbonate, hydroxide)와 이온으로 정합니다.
//
// 한 걸음(0.05초)의 순서는 고정입니다: 가열·냉각 → 얼음 녹기 → 끓음 → 용해·재결정 → 산 반응.
// 끓어서 날아간 물은 components에서 깎지 않고 steamMl에 따로 적습니다. 산·염기·지시약의 양이 그대로 남아 진해집니다.
import { BEAKER_ML } from './content/acid-base.js';
import { MATERIALS } from './content/materials.js';

export const PKA = { acetate: [4.76], citrate: [3.13, 4.76, 6.4], carbonate: [6.35, 10.33], soapBase: [9.3] };
export const CO2_SAT = 0.033;
const KW = 1e-14;

// 단계별 몫: fractions[k] = 양성자를 k개 잃은 것의 비율
function fractions(pKas, h) {
  const terms = [1];
  for (const pk of pKas) terms.push((terms.at(-1) * 10 ** -pk) / h);
  const sum = terms.reduce((a, b) => a + b, 0);
  return terms.map((t) => t / sum);
}
const meanCharge = (acid, h) => fractions(PKA[acid], h).reduce((s, f, k) => s + f * k, 0);

function negativeCharge(conc, h) {
  let sum = KW / h - h;
  for (const [acid, c] of Object.entries(conc)) if (c > 0) sum += c * meanCharge(acid, h);
  return sum;
}

// 센 이온의 알짜 전하(mol/L). 염산처럼 센 산은 음수가 됩니다.
const sidCache = new Map();
function sidOf(id) {
  if (!sidCache.has(id)) sidCache.set(id, negativeCharge(MATERIALS[id].totals, 10 ** -MATERIALS[id].refPH));
  return sidCache.get(id);
}

function bisect(charge, sid) {
  let lo = -1, hi = 15;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (charge(10 ** -mid) > sid) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

// 농도로 pH 구하기. CO₂가 녹는 한도를 넘으면 한도에 묶고, 남은 탄산 농도도 돌려줍니다.
export function solve(conc, sid) {
  const pH = bisect((h) => negativeCharge(conc, h), sid);
  const carbonate = conc.carbonate || 0;
  if (carbonate * fractions(PKA.carbonate, 10 ** -pH)[0] <= CO2_SAT * (1 + 1e-9)) return { pH, carbonate };
  const rest = { ...conc, carbonate: 0 };
  const total = (h) => CO2_SAT / fractions(PKA.carbonate, h)[0];
  const open = bisect((h) => negativeCharge(rest, h) + total(h) * meanCharge('carbonate', h), sid);
  return { pH: open, carbonate: Math.min(carbonate, total(10 ** -open)) };
}

export const ROOM_C = 25, MAX_C = 100;
export const BOIL_ACCEL = 8; // 교실용: 실제보다 8배 빨리 수증기가 됩니다
const STEAM_J = 2257 / BOIL_ACCEL; // 물 1 mL를 수증기로 만드는 열 J
const WATER_J = 4.18; // 물 1 mL의 열용량 J/K
const ICE_AIR_W = 40; // 0°C에서 얼음이 공기에서 받는 열 W(교실용)
const DRY_ML = 0.05; // 이보다 적게 남으면 다 끓은 것으로 봅니다
const GLASS_J = 25; // 비커 유리의 열용량 J/K
const COOL_S = 90; // 실온으로 식는 시간 상수
const AIR = 28.97; // 공기의 평균 분자량. 이보다 무거운 기체는 비커 안에 고입니다.

// 비커 내용물. components·indicators: 넣은 mL, 나머지 양은 mmol
//   lostCO2: 용액에서 빠져나간 탄산, dissolvedCO2: 고체가 녹으며 용액에 더해진 탄산
//   ions: 고체가 녹아 생긴 양이온(앙금이 되면 음수), added: 처음 넣은 고체의 양(겉넓이 계산)
//   layers: 물과 섞이지 않고 위에 뜬 액체 mL, dissolved: 물에 녹아 있는 고체, steamMl: 수증기로 날아간 물 mL
//   gases: 지금 거품인 기체, pool: 비커 안 빈 공간에 고인 무거운 기체, made: 지금까지 생긴 기체
export const emptyMix = () => ({
  components: {}, indicators: {}, lostCO2: 0, dissolvedCO2: 0,
  solids: {}, added: {}, precipitates: {}, ions: {},
  gases: { co2: 0, h2: 0 }, pool: { co2: 0, h2: 0 }, made: { co2: 0, h2: 0 },
  layers: {}, dissolved: {}, steamMl: 0, boiling: false,
  tempC: ROOM_C, rate: 0, fresh: false,
  get gas() { return this.gases.co2; }, set gas(v) { this.gases.co2 = v; },
});
const sumOf = (o) => Object.values(o).reduce((a, b) => a + b, 0);
// volumeOf: 물층(농도의 기준), layersOf: 위에 뜬 층, totalOf: 둘을 합친 용량과 수위
export const volumeOf = (mix) => sumOf(mix.components) + sumOf(mix.indicators) - mix.steamMl;
export const layersOf = (mix) => sumOf(mix.layers);
export const totalOf = (mix) => volumeOf(mix) + layersOf(mix);
const poured = (mix) => sumOf(mix.components) + sumOf(mix.indicators) + layersOf(mix);
export const isEmpty = (mix) => poured(mix) <= 0 && sumOf(mix.solids) <= 0 && sumOf(mix.dissolved) <= 0;
export const isDry = (mix) => mix.steamMl > 0 && volumeOf(mix) <= 0; // 물이 다 끓어 날아감
const liquidJ = (mix) => [mix.components, mix.indicators, mix.layers].flatMap(Object.entries)
  .reduce((j, [id, ml]) => j + ml * MATERIALS[id].density * MATERIALS[id].cp, 0) - mix.steamMl * WATER_J;
const heatCapacity = (mix) => GLASS_J + Math.max(0, liquidJ(mix));
// 고체가 다 녹으면 되는 액체 mL. 비커가 넘치지 않게 미리 셉니다.
export const meltMl = (id, mmol) => (MATERIALS[id].melt ? (mmol * MATERIALS[id].molarMass) / 1000 / MATERIALS[MATERIALS[id].melt.into].density : 0);
export const pendingMl = (mix) => Object.entries(mix.solids).reduce((v, [id, n]) => v + meltMl(id, n), 0);
export const roomLeft = (mix, capacity = BEAKER_ML) => Math.max(0, capacity - totalOf(mix) - pendingMl(mix));
const chargeOf = (ion) => Object.values(MATERIALS).find((m) => m.cation?.id === ion).cation.charge;

// 약산별 mmol과 센 이온의 전하(mmol)
function inventory(mix) {
  const mmol = {};
  let sid = 0;
  for (const [id, ml] of Object.entries(mix.components)) {
    sid += sidOf(id) * ml;
    for (const [acid, c] of Object.entries(MATERIALS[id].totals)) mmol[acid] = (mmol[acid] || 0) + c * ml;
  }
  for (const [ion, n] of Object.entries(mix.ions)) sid += n * chargeOf(ion);
  const carbonate = Math.max(0, (mmol.carbonate || 0) + mix.dissolvedCO2 - mix.lostCO2);
  if (mmol.carbonate || carbonate) mmol.carbonate = carbonate;
  return { mmol, sid };
}
function solveMix(mix) {
  const v = volumeOf(mix);
  if (v <= 0) return { pH: 7, carbonateMmol: 0, totalMmol: 0 };
  const { mmol, sid } = inventory(mix);
  const r = solve(Object.fromEntries(Object.entries(mmol).map(([k, n]) => [k, n / v])), sid / v);
  return { pH: r.pH, carbonateMmol: r.carbonate * v, totalMmol: mmol.carbonate || 0 };
}

export const pHOf = (mix) => solveMix(mix).pH;

// 넘친 CO₂를 기체로 옮깁니다. 내용물이 바뀔 때마다 부릅니다.
export function settle(mix) {
  const r = solveMix(mix);
  const out = r.totalMmol - r.carbonateMmol;
  if (out > 1e-6) { mix.lostCO2 += out; mix.gas += out; mix.made.co2 += out; }
  return mix;
}

// 한 번에 붓는 양: 남은 양과 비커의 빈 공간을 넘지 않습니다.
export const pourAmount = (want, remaining, volume, capacity = BEAKER_ML) =>
  Math.max(0, Math.min(want, remaining, capacity - volume));

// 액체는 실온으로 들어와 온도를 낮추고, 고체(mmol)는 바닥에 쌓입니다.
export function addTo(mix, group, id, amount) {
  if (amount > 0) {
    const before = heatCapacity(mix);
    if (group === 'components' && MATERIALS[id].miscible === false) group = 'layers';
    mix[group][id] = (mix[group][id] || 0) + amount;
    if (group === 'solids') mix.added[id] = (mix.added[id] || 0) + amount;
    else mix.tempC = ROOM_C + ((mix.tempC - ROOM_C) * before) / heatCapacity(mix);
    mix.fresh = true;
  }
  return settle(mix);
}

// 비커에서 비커로: 위에 뜬 층이 먼저 나가고, 물층의 내용물은 모두 같은 비율로 옮겨 갑니다.
const POURED = ['components', 'indicators', 'solids', 'added', 'dissolved', 'precipitates', 'ions', 'gases'];
export function transfer(from, to, ml) {
  const v = volumeOf(from), top = layersOf(from);
  if (v + top <= 0 || ml <= 0) return;
  const before = heatCapacity(to), warm = from.tempC, skim = top > 0 ? Math.min(1, ml / top) : 0;
  for (const [id, amount] of Object.entries(from.layers)) {
    if (skim > 0) to.layers[id] = (to.layers[id] || 0) + amount * skim;
    if (skim === 1) delete from.layers[id]; else from.layers[id] = amount * (1 - skim);
  }
  const k = v > 0 ? Math.min(1, (ml - top * skim) / v) : 0;
  if (k > 0) for (const group of POURED) {
    for (const [id, amount] of Object.entries(from[group])) {
      to[group][id] = (to[group][id] || 0) + amount * k;
      if (k === 1 && group !== 'gases') delete from[group][id]; else from[group][id] = amount * (1 - k);
    }
  }
  for (const key of ['lostCO2', 'dissolvedCO2', 'steamMl']) { to[key] += from[key] * k; from[key] *= 1 - k; }
  to.tempC = warm + ((to.tempC - warm) * before) / heatCapacity(to);
  to.fresh = true;
  settle(to);
}

// ── 시간에 따른 변화 ─────────────────────────────────────
// 반응 가족. 새 물질은 태그와 수치만 맞으면 여기에 걸리고, 새로운 종류의 반응은 여기에 줄을 더해야 합니다.
//   acid: 고체 1몰이 쓰는 H⁺, gas: 생기는 기체, gasPer: 고체 1몰당 기체, atOnce: 녹기 전에 바로 거품이 되는 몫
const FAMILIES = [
  { fits: (m) => m.tags.includes('metal') && m.activity > 0, acid: (m) => m.cation.charge, gas: 'h2', gasPer: (m) => m.cation.charge / 2, atOnce: 1, ions: () => 1 },
  { fits: (m) => m.tags.includes('carbonate'), acid: () => 2, gas: 'co2', gasPer: () => 1, atOnce: 0.6, ions: (m) => 2 / m.cation.charge },
];
const ACID_END = 0.05, SOLID_END = 0.02; // mmol. 이보다 적게 남으면 끝까지 반응시킵니다(완결 규칙)
export const speedAt = (tempC) => 2 ** ((tempC - ROOM_C) / 10); // Q10 = 2

// 중성(pH 7)까지 내놓을 수 있는 H⁺(mmol). 약산이 아직 쥐고 있는 몫도 셉니다. 녹은 CO₂는 산으로 치지 않습니다.
export function acidLeft(mix) {
  const { mmol, sid } = inventory(mix);
  let need = 0;
  for (const [acid, n] of Object.entries(mmol)) if (acid !== 'carbonate') need += n * meanCharge(acid, 1e-7);
  return Math.max(0, need - sid);
}

function dissolve(mix, dt) {
  let changed = false;
  for (const pool of ['solids', 'precipitates']) {
    for (const [id, n] of Object.entries(mix[pool])) {
      const m = MATERIALS[id], f = FAMILIES.find((q) => q.fits(m)), acid = f && volumeOf(mix) > 0 ? acidLeft(mix) : 0;
      if (acid <= 1e-9 || n <= 0) continue;
      const most = Math.min(n, acid / f.acid(m)), full = Math.max(n, mix.added[id] || 0), thin = m.thin ?? 1 / 3;
      const area = full ** thin * n ** (1 - thin); // 리본은 닳아도 넓이가 남고, 가루는 함께 줄어듭니다
      const step = m.rate * (10 ** -pHOf(mix) / 0.1) * area * speedAt(mix.tempC) * dt;
      // 앙금은 알갱이가 아주 고와서 산이 있으면 바로 녹습니다
      const used = pool === 'precipitates' || acid < ACID_END || n < SOLID_END ? most : Math.min(most, step);
      mix[pool][id] = n - used;
      if (mix[pool][id] < 1e-9) { delete mix[pool][id]; if (pool === 'solids') delete mix.added[id]; }
      mix.ions[m.cation.id] = (mix.ions[m.cation.id] || 0) + used * f.ions(m);
      const gas = used * f.gasPer(m);
      mix.gases[f.gas] += gas * f.atOnce; mix.made[f.gas] += gas * f.atOnce;
      if (f.gas === 'co2') mix.dissolvedCO2 += gas * (1 - f.atOnce);
      mix.tempC += (-(m.dH || 0) * used) / heatCapacity(mix);
      settle(mix);
      changed = true;
    }
  }
  return changed;
}

// 녹아 있는 양이온(mmol): 용액이 갖고 온 것 + 고체가 녹은 것 − 앙금이 된 것
const cationMmol = (mix, ion) => Object.entries(mix.components)
  .reduce((n, [id, ml]) => (MATERIALS[id].cation?.id === ion ? n + (sidOf(id) / MATERIALS[id].cation.charge) * ml : n), mix.ions[ion] || 0);
const precipitants = () => Object.entries(MATERIALS).filter(([, m]) => m.ksp && m.tags.includes('carbonate'));
function precipitate(mix, id, n) {
  const m = MATERIALS[id];
  mix.precipitates[id] = (mix.precipitates[id] || 0) + n;
  mix.ions[m.cation.id] = (mix.ions[m.cation.id] || 0) - (n * 2) / m.cation.charge;
}
// 섞인 용액 속 탄산 이온과 양이온이 용해도곱을 넘으면 앙금이 됩니다.
function precipitateFromSolution(mix) {
  const v = volumeOf(mix);
  let changed = false;
  for (const [id, m] of precipitants()) {
    const cat = cationMmol(mix, m.cation.id), { pH, carbonateMmol } = solveMix(mix);
    if (cat <= 1e-6 || carbonateMmol <= 1e-6) continue;
    const co3 = (carbonateMmol / v) * fractions(PKA.carbonate, 10 ** -pH)[2];
    if ((cat / v) * co3 <= m.ksp) continue;
    // 양이온이 적은 쪽인 교실 농도에서는 탄산 이온 농도가 거의 그대로라 한 번에 풉니다.
    const n = Math.min(cat - (m.ksp / co3) * v, carbonateMmol * 0.99);
    if (n <= 1e-6) continue;
    precipitate(mix, id, n); mix.lostCO2 += n;
    changed = true;
  }
  if (changed) settle(mix);
  return changed;
}

// 검출관에 비커의 기체를 통과시킵니다. 수산화 이온과 앙금을 만들 양이온이 있는 만큼만 흡수하고, 절반은 지나쳐 나갑니다.
export const gasReady = (mix, id = 'co2') => mix.gases[id] + mix.pool[id];
export function absorbable(tube) {
  const oh = 10 ** (pHOf(tube) - 14) * volumeOf(tube);
  const [id, m] = precipitants().find(([, q]) => cationMmol(tube, q.cation.id) > 0) || [];
  return id ? { id, mmol: Math.max(0, Math.min((cationMmol(tube, m.cation.id) * m.cation.charge) / 2, oh / 2)) } : { id: null, mmol: 0 };
}
export function passGas(from, tube) {
  const { id, mmol } = absorbable(tube), moved = Math.min(gasReady(from), mmol * 2);
  if (moved <= 0) return 0;
  const bubbling = Math.min(from.gases.co2, moved);
  from.gases.co2 -= bubbling; from.pool.co2 = Math.max(0, from.pool.co2 - (moved - bubbling));
  precipitate(tube, id, moved / 2);
  return moved / 2;
}

// 물 1 mL에 녹을 수 있는 mmol. 온도표 사이는 곧게 잇습니다.
export function solubilityAt(id, tempC) {
  const t = MATERIALS[id].saturation, i = Math.max(1, Math.min(t.length - 1, t.findIndex(([c]) => c >= tempC)));
  if (tempC >= t.at(-1)[0]) return t.at(-1)[1];
  const [c0, s0] = t[i - 1], [c1, s1] = t[i];
  return s0 + ((s1 - s0) * Math.max(0, tempC - c0)) / (c1 - c0);
}
// 물에 녹기와 재결정: 포화까지 녹고, 물이 줄거나 식어 넘친 만큼은 다시 고체가 됩니다.
function dissolveInWater(mix, dt) {
  let changed = false;
  const v = Math.max(0, volumeOf(mix));
  for (const id of new Set([...Object.keys(mix.dissolved), ...Object.keys(mix.solids)])) {
    const m = MATERIALS[id];
    if (!m.saturation) continue;
    const cap = solubilityAt(id, mix.tempC) * v, had = mix.dissolved[id] || 0, n = mix.solids[id] || 0;
    let move; // + 녹음, − 다시 고체
    if (had > cap) move = cap - had;
    else {
      const most = Math.min(n, cap - had), full = Math.max(n, mix.added[id] || 0);
      const step = cap > 0 ? m.dissolveRate * Math.cbrt(full * n * n) * Math.sqrt(1 - had / cap) * 2 ** ((mix.tempC - ROOM_C) / 25) * dt : 0;
      move = n < SOLID_END ? most : Math.min(most, step);
    }
    if (Math.abs(move) < 1e-9) continue;
    mix.dissolved[id] = had + move; mix.solids[id] = n - move;
    if (mix.dissolved[id] < 1e-9) delete mix.dissolved[id];
    if (mix.solids[id] < 1e-9) { delete mix.solids[id]; delete mix.added[id]; } else mix.added[id] = Math.max(mix.added[id] || 0, mix.solids[id]);
    changed = true;
  }
  return changed;
}
// 얼음처럼 녹는 고체. 녹는 열은 액체에서 빼앗고, 0°C까지 식으면 공기의 열로 천천히 녹습니다.
function meltSolids(mix, dt) {
  let changed = false;
  for (const [id, n] of Object.entries(mix.solids)) {
    const { melt } = MATERIALS[id];
    if (!melt || n <= 0) continue;
    const water = liquidJ(mix), store = water > 0 ? water : GLASS_J, warm = Math.max(0, mix.tempC - melt.at);
    const want = Math.min(n, melt.rate * Math.max(1, warm / 25) * dt), drawn = Math.min(want, (warm * store) / melt.heat);
    let used = drawn < want ? Math.min(n, drawn + (ICE_AIR_W * dt) / melt.heat) : drawn;
    if (n - used < SOLID_END) used = n;
    const ml = meltMl(id, used), cool = mix.tempC - (drawn * melt.heat) / store;
    mix.tempC = Math.max(melt.at, melt.at + ((cool - melt.at) * store) / (store + ml * WATER_J));
    mix.components[melt.into] = (mix.components[melt.into] || 0) + ml;
    mix.solids[id] = n - used;
    if (mix.solids[id] <= 0) { delete mix.solids[id]; delete mix.added[id]; }
    settle(mix);
    changed = true;
  }
  return changed;
}
const melting = (mix) => Object.entries(mix.solids).some(([id, n]) => n > 0 && MATERIALS[id].melt);
// 100°C를 넘는 열은 온도 대신 물을 수증기로 바꿉니다.
function boil(mix) {
  if (mix.tempC < MAX_C) return;
  const v = volumeOf(mix), ml = ((mix.tempC - MAX_C) * heatCapacity(mix)) / STEAM_J;
  mix.tempC = MAX_C;
  if (v <= 0 || ml <= 0) return;
  mix.steamMl = v - ml < DRY_ML ? sumOf(mix.components) + sumOf(mix.indicators) : mix.steamMl + ml;
  mix.boiling = true;
  settle(mix);
}
// 램프가 켜져 있으면 가열만, 꺼져 있으면 실온으로 식거나 데워지기만 합니다.
function heat(mix, dt, power, room) {
  if (power > 0) mix.tempC += (power * dt) / heatCapacity(mix);
  else if (Math.abs(mix.tempC - room) > 0.01) { if (!melting(mix)) mix.tempC -= ((mix.tempC - room) * dt) / COOL_S; }
  else return false;
  return true;
}

// 자석에 붙는 고체를 모두 꺼내 { id: mmol }로 돌려줍니다.
export const magneticIn = (mix) => Object.entries(mix.solids).filter(([id, n]) => n > 0 && MATERIALS[id].magnetic);
export function attract(mix) {
  const out = Object.fromEntries(magneticIn(mix));
  for (const id of Object.keys(out)) { delete mix.solids[id]; delete mix.added[id]; }
  return out;
}

// dt초를 진행합니다. env.power: 가열 전력 W, env.room: 실온. 내용물이나 온도가 바뀌면 true
export function advance(mix, dt, { power = 0, room = ROOM_C } = {}) {
  const made = sumOf(mix.made);
  let changed = mix.boiling;
  mix.boiling = false;
  if (totalOf(mix) > 0 || melting(mix)) {
    if (mix.fresh && volumeOf(mix) > 0) { mix.fresh = false; changed = precipitateFromSolution(mix) || changed; }
    for (let left = dt; left > 1e-9; left -= 0.05) {
      const h = Math.min(0.05, left);
      changed = heat(mix, h, power, room) || changed;
      changed = meltSolids(mix, h) || changed;
      boil(mix);
      changed = dissolveInWater(mix, h) || changed;
      if (volumeOf(mix) > 0 && sumOf(mix.solids) + sumOf(mix.precipitates) > 0) changed = dissolve(mix, h) || changed;
    }
  } else if (mix.tempC !== room && !(isDry(mix) && power > 0)) {
    mix.tempC = isDry(mix) && Math.abs(mix.tempC - room) > 0.1 ? room + (mix.tempC - room) * Math.exp(-dt / COOL_S) : room;
    changed = true;
  }
  mix.rate = dt > 0 ? (sumOf(mix.made) - made) / dt : 0;
  return changed;
}

// 거품 세기 0..1. 기체가 남아 있을 때만 0보다 큽니다.
export function fizzOf(mix) {
  const v = volumeOf(mix), gas = sumOf(mix.gases);
  if (v <= 0 || gas <= 0) return 0;
  return Math.max(mix.rate > 0 ? 0.15 : 0, Math.min(1, Math.sqrt(gas / v / 0.12)));
}
// 거품이 빠져나갑니다. 공기보다 무거운 기체는 비커의 빈 공간에 한동안 고입니다(1몰 = 24.5 L).
export function releaseGas(mix, dt) {
  const v = volumeOf(mix), room = Math.max(0, BEAKER_ML - totalOf(mix)) / 24.5;
  for (const id of Object.keys(mix.gases)) {
    const out = mix.gases[id] * (1 - Math.exp(-dt / 1.8));
    mix.gases[id] -= out;
    if (mix.rate <= 0 && mix.gases[id] < 0.002 * v) mix.gases[id] = 0;
    mix.pool[id] = MATERIALS[id].molarMass > AIR ? Math.min(room, mix.pool[id] * Math.exp(-dt / 60) + out) : 0;
    if (mix.rate <= 0 && mix.pool[id] < 1e-3) mix.pool[id] = 0;
  }
}

// 뿌연 정도 0..1
export const turbidityOf = (mix) => { const v = volumeOf(mix); return v > 0 ? 1 - Math.exp((-1200 * sumOf(mix.precipitates)) / v) : 0; };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function indicatorColor(id, pH) {
  const stops = MATERIALS[id].stops;
  if (pH <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i], [p0, c0] = stops[i - 1];
    if (pH <= p1) return hex(lerp(rgb(c0), rgb(c1), (pH - p0) / (p1 - p0)));
  }
  return stops.at(-1)[1];
}

const blend = (entries) => {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  return entries.reduce((acc, [c, w]) => acc.map((v, i) => v + (c[i] * w) / total), [0, 0, 0]);
};

// 지시약이 묽어질수록 색이 옅어지고(흡광: 1 − e^(−k·농도)), 앙금이 있으면 흰빛으로 흐려집니다.
export function mixColor(mix, pH = pHOf(mix)) {
  const comps = Object.entries(mix.components).filter(([, ml]) => ml > 0);
  let base = comps.length ? blend(comps.map(([id, ml]) => [rgb(MATERIALS[id].tint), ml])) : rgb('#e4eef2');
  // 색이 있는 이온(철)은 진할수록 용액을 옅게 물들입니다
  for (const [ion, n] of Object.entries(mix.ions)) {
    const hue = Object.values(MATERIALS).find((m) => m.cation?.id === ion).cation.tint;
    if (hue && n > 0 && volumeOf(mix) > 0) base = lerp(base, rgb(hue), Math.min(0.7, (8 * n) / volumeOf(mix)));
  }
  const inds = Object.entries(mix.indicators).filter(([, ml]) => ml > 0);
  const cloud = (c) => hex(lerp(c, [252, 252, 248], 0.75 * turbidityOf(mix)));
  if (!inds.length) return cloud(base);
  const color = blend(inds.map(([id, ml]) => [rgb(indicatorColor(id, pH)), ml]));
  return cloud(lerp(base, color, 1 - Math.exp((-60 * sumOf(mix.indicators)) / volumeOf(mix))));
}

export const litmusResult = (pH) => (pH < 6 ? 'red' : pH > 8 ? 'blue' : 'purple');
export const natureOf = (pH) => (pH < 6 ? '산성' : pH > 8 ? '염기성' : '중성에 가까움');
