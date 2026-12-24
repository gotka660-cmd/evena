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

// 처음 3일 + 4주차 3일 측정 (core/schedule.js 일정과 같음). 값은 고정 — 매번 같은 화면이 나오게.
const BASE = { eye: 0.9, brow: 1.6, lip: 0.8, tilt: 1.1, nose: -0.2, chin: 0.5 };
const WOBBLE = [
  { eye: 0.05, brow: -0.10, lip: 0.06, tilt: -0.10, nose: 0.03, chin: -0.05 },
  { eye: -0.04, brow: 0.08, lip: -0.05, tilt: 0.12, nose: -0.02, chin: 0.06 },
  { eye: 0.02, brow: 0.02, lip: 0.03, tilt: -0.04, nose: 0.01, chin: -0.02 },
  { eye: -0.03, brow: -0.12, lip: -0.04, tilt: -0.08, nose: 0.02, chin: 0.04 },
  { eye: 0.04, brow: -0.18, lip: -0.06, tilt: -0.15, nose: -0.03, chin: -0.03 },
  { eye: 0.01, brow: -0.22, lip: -0.08, tilt: -0.20, nose: 0.01, chin: 0.02 },
];
const DAY_OFFSETS = [-32, -31, -30, -4, -3, -2];
// 운동 기록 예시: 일주일에 5일씩 32일 → 오늘은 버티기 단계 (core/progress.js)
export function demoLog(now = new Date()) {
  const p = n => String(n).padStart(2, '0'), out = [];
  for (let i = 0; i < 32; i++) if (i % 7 < 5) { const d = new Date(now); d.setDate(d.getDate() - 32 + i); out.push({ d: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, r: { tongueRest: 1, smileSteps: 1, oe: 1, browBalance: 1 }, done: true }); }
  return out;
}

// 서로 다른 예시 사람(?demo=p1, p2, p3): 같은 앱이 사람마다 다른 운동을 고르는 모습을 보여 준다. 모두 지어낸 값이다
export const PEOPLE = {
  p1: { name: '예시 1', who: '고른 편, 볼이 신경 쓰이고 화면을 오래 봐요', base: { eye: 0.5, brow: 0.9, lip: 0.7, tilt: 0.6, nose: 0.8, chin: 1.4 }, ask: { short: false, care: ['cheek'], habit: ['phone'], sched: { days: [1, 3, 5], time: '20:00' } } },
  p2: { name: '예시 2', who: '오른쪽 눈썹이 낮고 이마에 힘을 줘요', base: { eye: 0.7, brow: 4.6, lip: 0.6, tilt: 0.8, nose: -0.6, chin: 0.9 }, ask: { short: false, care: ['brow'], habit: ['frown'], sched: { days: [2, 4, 6], time: '07:30' } } },
  p3: { name: '예시 3', who: '턱끝이 왼쪽으로 치우치고 이를 꽉 물어요', base: { eye: 0.4, brow: 0.8, lip: -0.9, tilt: -1.0, nose: 0.9, chin: 7.4 }, ask: { short: false, care: ['jaw'], habit: ['clench'], clench: true, sched: { days: [1, 2, 3, 4, 5], time: '12:30' } } },
};
// 처음 3일을 재고 운동을 두 번 한 사람
export function personStore(id, now = new Date()) {
  const p = n => String(n).padStart(2, '0'), day = off => { const d = new Date(now); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  return {
    sessions: [-5, -3, -1].map((off, i) => ({ date: day(off), n: 3, values: Object.fromEntries(Object.entries(PEOPLE[id].base).map(([k, v]) => [k, Math.round((v + WOBBLE[i][k]) * 100) / 100])) })),
    log: [-4, -2].map(off => ({ d: day(off), r: { tongueRest: 1 }, done: true })),
    ask: { ...PEOPLE[id].ask, fitAt: day(-5), safeAt: day(-5) },
  };
}

// 코칭 화면 예시(?demo=coach): 입꼬리·눈썹·턱끝에 차이가 보이는 가상의 기록 — 맞춤 코칭 카드를 보여 주려는 용도
const COACH_BASE = { eye: 0.6, brow: -2.1, lip: 1.9, tilt: 1.3, nose: -0.3, chin: 3.4 };
export function demoSessions(now = new Date(), variant = '') {
  const base = variant === 'coach' ? COACH_BASE : BASE;
  const p = n => String(n).padStart(2, '0');
  return DAY_OFFSETS.map((off, i) => {
    const d = new Date(now); d.setDate(d.getDate() + off);
    const values = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, Math.round((v + WOBBLE[i][k]) * 100) / 100]));
    return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, n: 3, values };
  });
}
