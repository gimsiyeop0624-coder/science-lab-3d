// 용액 계산 (화면과 무관한 순수 함수)
//
// 전하 균형식:  SID + [H⁺] = [OH⁻] + Σ Cᵢ·zᵢ(pH)
//   SID  : 반응에 끼지 않는 센 이온(Na⁺·K⁺·Ca²⁺)의 전하 농도 = 염기 당량
//   Cᵢ   : 약산 계열의 전체 농도,  zᵢ : 그 pH에서 약산 1몰이 띠는 평균 음전하
// pH가 오르면 오른쪽이 항상 커지므로 이분법으로 해를 하나 찾습니다. 용액 짝에 따른 분기는 없습니다.
//
// 탄산은 물에 녹을 수 있는 CO₂(약 0.033 mol/L, 25℃·1기압)를 넘은 만큼 기체로 나갑니다.
// 표시 pH는 넘친 CO₂가 모두 빠져나간 뒤의 값이고, 거품은 그 기체(gas)가 남은 동안만 보입니다.
import { SOLUTIONS, INDICATORS, BEAKER_ML } from './content/acid-base.js';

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

const SID = Object.fromEntries(Object.entries(SOLUTIONS).map(([id, s]) => [id, negativeCharge(s.totals, 10 ** -s.refPH)]));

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

// 비커 내용물. components·indicators: mL, lostCO2·gas: mmol
export const emptyMix = () => ({ components: {}, indicators: {}, lostCO2: 0, gas: 0 });
const sumOf = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export const volumeOf = (mix) => sumOf(mix.components) + sumOf(mix.indicators);

function solveMix(mix) {
  const v = volumeOf(mix);
  if (v <= 0) return { pH: 7, carbonateMmol: 0, totalMmol: 0 };
  const mmol = {};
  let sid = 0;
  for (const [id, ml] of Object.entries(mix.components)) {
    sid += SID[id] * ml;
    for (const [acid, c] of Object.entries(SOLUTIONS[id].totals)) mmol[acid] = (mmol[acid] || 0) + c * ml;
  }
  const totalMmol = Math.max(0, (mmol.carbonate || 0) - mix.lostCO2);
  if (mmol.carbonate) mmol.carbonate = totalMmol;
  const conc = Object.fromEntries(Object.entries(mmol).map(([k, n]) => [k, n / v]));
  const r = solve(conc, sid / v);
  return { pH: r.pH, carbonateMmol: r.carbonate * v, totalMmol };
}

export const pHOf = (mix) => solveMix(mix).pH;

// 넘친 CO₂를 기체로 옮깁니다. 내용물이 바뀔 때마다 부릅니다.
export function settle(mix) {
  const r = solveMix(mix);
  const out = r.totalMmol - r.carbonateMmol;
  if (out > 1e-6) { mix.lostCO2 += out; mix.gas += out; }
  return mix;
}

// 한 번에 붓는 양: 남은 양과 비커의 빈 공간을 넘지 않습니다.
export const pourAmount = (want, remaining, volume, capacity = BEAKER_ML) =>
  Math.max(0, Math.min(want, remaining, capacity - volume));

export function addTo(mix, group, id, ml) {
  if (ml > 0) mix[group][id] = (mix[group][id] || 0) + ml;
  return settle(mix);
}

// 비커에서 비커로: 모든 내용물이 같은 비율로 옮겨 갑니다.
export function transfer(from, to, ml) {
  const v = volumeOf(from);
  if (v <= 0 || ml <= 0) return;
  const k = Math.min(1, ml / v);
  for (const group of ['components', 'indicators']) {
    for (const [id, amount] of Object.entries(from[group])) {
      to[group][id] = (to[group][id] || 0) + amount * k;
      if (k === 1) delete from[group][id]; else from[group][id] = amount * (1 - k);
    }
  }
  for (const key of ['lostCO2', 'gas']) { to[key] += from[key] * k; from[key] *= 1 - k; }
  settle(to);
}

// 거품 세기 0..1. 기체가 남아 있을 때만 0보다 큽니다.
export function fizzOf(mix) {
  const v = volumeOf(mix);
  return v > 0 && mix.gas > 0 ? Math.min(1, Math.sqrt(mix.gas / v / 0.12)) : 0;
}
export function releaseGas(mix, dt) {
  if (mix.gas <= 0) return;
  mix.gas *= Math.exp(-dt / 1.8);
  if (mix.gas < 0.002 * volumeOf(mix)) mix.gas = 0;
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function indicatorColor(id, pH) {
  const stops = INDICATORS[id].stops;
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

// 지시약이 묽어질수록 색이 옅어집니다(흡광: 1 − e^(−k·농도)).
export function mixColor(mix, pH = pHOf(mix)) {
  const comps = Object.entries(mix.components).filter(([, ml]) => ml > 0);
  const base = comps.length ? blend(comps.map(([id, ml]) => [rgb(SOLUTIONS[id].tint), ml])) : rgb('#e4eef2');
  const inds = Object.entries(mix.indicators).filter(([, ml]) => ml > 0);
  if (!inds.length) return hex(base);
  const color = blend(inds.map(([id, ml]) => [rgb(indicatorColor(id, pH)), ml]));
  return hex(lerp(base, color, 1 - Math.exp((-60 * sumOf(mix.indicators)) / volumeOf(mix))));
}

export const litmusResult = (pH) => (pH < 6 ? 'red' : pH > 8 ? 'blue' : 'purple');
export const natureOf = (pH) => (pH < 6 ? '산성' : pH > 8 ? '염기성' : '중성에 가까움');
