// 시연 모드 (/camera/?demo=1) — 스토어 화면·시연 영상용 예시 기록. 실제 얼굴·사진 없음.
// 기기 저장소(localStorage)는 건드리지 않고 메모리에만 둔다. 새로 고치면 사라진다.
// 예시 값은 효과를 약속하지 않도록 대부분 오차 범위 안에서 오르내리게 만든다(문구 원칙: 변화 약속 금지).

// localStorage와 같은 모양의 메모리 저장소
export function memoryStore(initial = {}) {
  const m = new Map(Object.entries(initial).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    get length() { return m.size; },
    key: i => [...m.keys()][i] ?? null,
  };
}

// 4주 동안 6회 측정 (첫 3회는 서로 다른 날 = 기준 기간). 값은 고정 — 매번 같은 화면이 나오게.
const BASE = { eye: 0.9, brow: 1.6, lip: 0.8, tilt: 1.1, nose: -0.2, chin: 0.5 };
const WOBBLE = [
  { eye: 0.05, brow: -0.10, lip: 0.06, tilt: -0.10, nose: 0.03, chin: -0.05 },
  { eye: -0.04, brow: 0.08, lip: -0.05, tilt: 0.12, nose: -0.02, chin: 0.06 },
  { eye: 0.02, brow: 0.02, lip: 0.03, tilt: -0.04, nose: 0.01, chin: -0.02 },
  { eye: -0.03, brow: -0.12, lip: -0.04, tilt: -0.08, nose: 0.02, chin: 0.04 },
  { eye: 0.04, brow: -0.18, lip: -0.06, tilt: -0.15, nose: -0.03, chin: -0.03 },
  { eye: 0.01, brow: -0.22, lip: -0.08, tilt: -0.20, nose: 0.01, chin: 0.02 },
];
const DAY_OFFSETS = [-27, -26, -25, -18, -10, -2];

export function demoSessions(now = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return DAY_OFFSETS.map((off, i) => {
    const d = new Date(now); d.setDate(d.getDate() + off);
    const values = Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, Math.round((v + WOBBLE[i][k]) * 100) / 100]));
    return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, n: 3, values };
  });
}
