// 키보드·마우스 드래그·터치·조이스틱 입력을 한곳에 모읍니다.
// 시선은 받은 만큼 바로 돌립니다(부드럽게 늦추지 않음).
import { stickCurve } from './feel.js';
export const LOOK = { mouse: 0.0042, touch: 0.0062 };
const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

export function createControls({ canvas, stick, knob, onLook, onInteract, onAny }) {
  const pressed = new Set();
  const joy = { x: 0, y: 0, id: null };
  let look = null;

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    onAny();
    if (KEYS[e.code]) { pressed.add(e.code); e.preventDefault(); }
    if (e.code === 'KeyE' && !e.repeat) onInteract();
  });
  addEventListener('keyup', (e) => pressed.delete(e.code));

  canvas.addEventListener('pointerdown', (e) => {
    onAny();
    if (look) return;
    look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    document.activeElement?.blur?.();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (look?.id !== e.pointerId) return;
    const k = e.pointerType === 'mouse' ? LOOK.mouse : LOOK.touch;
    onLook((e.clientX - look.x) * k, (e.clientY - look.y) * k);
    look.x = e.clientX; look.y = e.clientY;
  });
  const endLook = (e) => { if (look?.id === e.pointerId) look = null; };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, endLook);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const moveStick = (e) => {
    const r = stick.getBoundingClientRect(), max = r.width * 0.34;
    let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(x, y);
    if (d > max) { x *= max / d; y *= max / d; }
    joy.x = x / max; joy.y = -y / max;
    knob.style.transform = `translate(${x}px, ${y}px)`;
  };
  const endStick = (e) => {
    if (e && joy.id !== e.pointerId) return;
    joy.id = null; joy.x = joy.y = 0; knob.style.transform = '';
  };
  stick.addEventListener('pointerdown', (e) => {
    onAny();
    if (joy.id !== null) return;
    joy.id = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => { if (joy.id === e.pointerId) moveStick(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(t, endStick);

  addEventListener('blur', () => { pressed.clear(); look = null; endStick(); });

  return {
    // 오른쪽(x)·앞(y) 방향 -1..1
    move() {
      let { x, y } = stickCurve(joy.x, joy.y);
      for (const c of pressed) { x += KEYS[c][0]; y += KEYS[c][1]; }
      const d = Math.hypot(x, y);
      return d > 1 ? { x: x / d, y: y / d } : { x, y };
    },
  };
}
