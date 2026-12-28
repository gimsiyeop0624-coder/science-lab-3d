// 슬롯 계약: 크기는 가로×높이×깊이(m)
export const SLOTS = {
  beaker_250ml: { size: [0.085, 0.11, 0.085] },
  reagent_bottle: { size: [0.07, 0.15, 0.07] },
  dropper: { size: [0.02, 0.16, 0.02] },
  lab_table: { size: [2.4, 0.9, 1.0] },
  prep_shelf: { size: [2.0, 2.0, 0.45] },
  sink_unit: { size: [1.6, 0.9, 0.7] },
  lab_door: { size: [0.9, 2.1, 0.05] },
  litmus_paper: { size: [0.05, 0.01, 0.12] },
};

// 켜진 슬롯만 { slot, file } 목록으로. enabled가 정확히 true가 아니면 요청하지 않습니다.
export function enabledSlots(json) {
  const slots = json && typeof json === 'object' ? json.slots : null;
  if (!slots || typeof slots !== 'object') return [];
  return Object.keys(SLOTS)
    .filter((slot) => slots[slot]?.enabled === true)
    .map((slot) => ({ slot, file: `${slot}.glb` }))
    .filter(({ slot, file }) => (slots[slot].file ?? file) === file);
}

// cm 단위 등으로 잘못 내보낸 모델을 거릅니다. 절차적 부속이 튀어나올 수 있어 0.5~2배를 허용합니다.
export function sizeOk(slot, size) {
  return SLOTS[slot].size.every((want, i) => {
    const slack = want < 0.03 ? 0.03 : 0; // 아주 얇은 쪽은 절대 여유를 줍니다
    return size[i] <= want * 2 + slack && size[i] >= want * 0.5 - slack;
  });
}
