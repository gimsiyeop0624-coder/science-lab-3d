// 손맛에 관한 순수 계산: 연출 시간표, 스틱 곡선, 조준 보정. 화면과 무관해 Node에서도 검사합니다.
const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (t) => t * t * (3 - 2 * t);

// 단위 초. start: 물줄기·방울이 떨어지기 시작, hit: 수면에 닿음(여기서 계산을 반영), stop: 흐름 끝, end: 손이 돌아옴
export const REACH_S = 0.28;
export const ACTIONS = {
  pour: { start: 0.3, hit: 0.42, stop: 0.95, end: 1.25 },
  drip: { start: 0.3, hit: 0.5, stop: 0.5, end: 1.25 },
  dip: { start: 0.28, hit: 0.42, stop: 0.8, end: 1.25 },
  add: { start: 0.3, hit: 0.46, stop: 0.5, end: 1.25 }, // 고체 넣기
  pass: { start: 0.3, hit: 0.7, stop: 1.15, end: 1.45 }, // 검출관에 기체 통과
  magnet: { start: 0.28, hit: 0.55, stop: 0.95, end: 1.4 }, // 자석을 비커에 대기
  wash: { start: 0.3, hit: 0.4, stop: 1.05, end: 1.35 },
};
// 닿은 뒤 pH 카드가 바뀔 때까지. 색이 먼저 보이게 합니다.
export const CARD_DELAY_S = 0.3;

// t초일 때의 모습. reach: 손이 비커에 다가간 정도, tip: 물줄기 끝이 내려온 정도(1 = 수면)
export function actionAt(type, t) {
  const a = ACTIONS[type];
  return {
    reach: smooth(clamp01(Math.min(t, a.end - t) / REACH_S)),
    tip: clamp01((t - a.start) / (a.hit - a.start)) ** 2,
    falling: t >= a.start && t < Math.max(a.stop, a.hit),
    contact: t >= a.hit,
    done: t >= a.end,
  };
}
// 이어서 누르면 손이 있던 자리에서 다시 시작합니다.
export const resumeAt = (type, t) => Math.max(0, Math.min(REACH_S, ACTIONS[type].end - t));

// 방사형 데드존 + 곡선. 데드존 경계에서 0부터 부드럽게 커집니다.
export function stickCurve(x, y, dead = 0.1, expo = 1.5) {
  const d = Math.hypot(x, y);
  if (d <= dead) return { x: 0, y: 0 };
  const k = clamp01((d - dead) / (1 - dead)) ** expo / d;
  return { x: x * k, y: y * k };
}

// 조준 보정 원뿔(rad). 들고 있을 때 넓히면 「비커 옆에 놓기」가 「붓기」로 바뀌므로 좁게 둡니다.
export const ASSIST = { empty: 0.115, holding: 0.045 };
export const assistOrder = (list, holding, reach) =>
  list.filter((c) => c.dist < reach && c.angle < (holding ? ASSIST.holding : ASSIST.empty)).sort((a, b) => a.angle - b.angle);

// 이름표 줄 나누기: 띄어쓰기에서, 없으면 6자부터 반으로
export function labelLines(text) {
  if (text.length < 5) return [text];
  if (text.includes(' ')) return text.split(' ');
  const half = Math.ceil(text.length / 2);
  return text.length >= 6 ? [text.slice(0, half), text.slice(half)] : [text];
}

// 카메라가 다가갔을 때(cam) 비커(target) 앞을 다른 물건이 가리는지. others: [{x, y, z, r}] 조준 상자의 가운데와 크기
export function viewBlocked(cam, target, others) {
  const to = (p) => { const x = p.x - cam.x, y = p.y - cam.y, z = p.z - cam.z, d = Math.hypot(x, y, z); return { x: x / d, y: y / d, z: z / d, d }; };
  const t = to(target);
  return others.some((o) => {
    const q = to(o);
    if (q.d > t.d - 0.08) return false; // 비커 옆이나 뒤
    const angle = Math.acos(Math.max(-1, Math.min(1, q.x * t.x + q.y * t.y + q.z * t.z)));
    // 가까운 물건일수록 화면을 크게 차지합니다. 비커 둘레(약 0.2 rad)에 걸치면 가린 것으로 봅니다
    return angle - Math.atan(o.r / q.d) < 0.2;
  });
}
