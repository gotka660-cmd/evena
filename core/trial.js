// 나에게 통하는 운동 찾기 (시험판, lab 전용) — 한 사람 비교 시험.
// 이틀을 한 묶음으로 하고, 묶음마다 '운동한 날'과 '쉬기만 한 날'의 순서를 무작위로 정한다.
// 날마다 하기 전과 뒤를 재고, 묶음 안에서 두 날의 변화를 뺀다. 저절로 빠지는 붓기는 이 뺄셈에서 없어진다.

// 0~1 난수 (씨앗이 같으면 순서가 같다 → 시작할 때 정한 순서를 나중에 바꿀 수 없다)
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 날짜 순서: ['on','off','off','on', ...]
export function planDays(pairs, seed) {
  const r = rng(seed), out = [];
  for (let i = 0; i < pairs; i++) out.push(...(r() < 0.5 ? ['on', 'off'] : ['off', 'on']));
  return out;
}

// 짝을 뒤바꿔 보는 계산(부호 바꾸기 순열 검정, 양쪽). 묶음 14개까지는 모든 경우를 센다.
export function flipP(diffs) {
  const n = diffs.length, obs = Math.abs(diffs.reduce((a, b) => a + b, 0)), total = 2 ** n;
  let hit = 0;
  for (let m = 0; m < total; m++) { let s = 0; for (let i = 0; i < n; i++) s += (m >> i) & 1 ? diffs[i] : -diffs[i]; if (Math.abs(s) >= obs - 1e-9) hit++; }
  return hit / total;
}

const T975 = { 1: 12.71, 2: 4.30, 3: 3.18, 4: 2.78, 5: 2.57, 6: 2.45, 7: 2.36, 8: 2.31, 9: 2.26, 10: 2.23, 11: 2.20, 12: 2.18, 13: 2.16 };
export const MIN_PAIRS = 6; // 5묶음 이하는 어떤 결과가 나와도 우연 5% 아래로 내려갈 수 없다
export const ALPHA = 0.04; // 가짜 데이터 채점에서 0.05는 오답이 최대 5.7% 나와 더 엄격하게 낮췄다 (docs/decisions.md 2026-12-21)

// days: planDays 결과, change: 날마다의 변화(%) — 못 잰 날은 null. 계획한 날이 끝나기 전에는 답하지 않는다(중간에 보고 멈추면 우연이 늘어남).
export function judge(days, change) {
  const pairs = days.length / 2, diffs = [];
  for (let i = 0; i < pairs; i++) {
    const a = 2 * i, b = a + 1;
    if (change[a] == null || change[b] == null) continue;
    diffs.push(days[a] === 'on' ? change[a] - change[b] : change[b] - change[a]);
  }
  const n = diffs.length, ended = change.length >= days.length;
  if (!ended || n < MIN_PAIRS) return { answer: 'wait', pairs: n, need: Math.max(0, MIN_PAIRS - n), ended };
  const m = diffs.reduce((a, b) => a + b, 0) / n;
  const s = Math.sqrt(diffs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1));
  const half = (T975[n - 1] ?? 2.16) * s / Math.sqrt(n), p = flipP(diffs);
  return { answer: p < ALPHA ? (m < 0 ? 'less' : 'more') : 'none', pairs: n, mean: m, lo: m - half, hi: m + half, p, ended };
}

// 가짜 사람 만들기: 실제 효과(%), 사진 1장 흔들림(%), 하루에 하기 전·뒤 각각 찍는 장수, 날마다 저절로 달라지는 기울기(%)
export function simulate({ pairs, effect = 0, shotSd, shots = 3, drift = 0, runs = 2000, seed = 1 }) {
  const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const noise = shotSd * Math.sqrt(2 / shots); let less = 0, more = 0;
  for (let k = 0; k < runs; k++) {
    const days = planDays(pairs, Math.floor(r() * 2 ** 31));
    const a = judge(days, days.map((d, i) => (d === 'on' ? effect : 0) + drift * i + g() * noise)).answer;
    if (a === 'less') less++; else if (a === 'more') more++;
  }
  return { less: less / runs, more: more / runs, any: (less + more) / runs };
}

// 이 사람의 흔들림(%)으로 effect만큼의 변화를 80% 이상 찾아내는 가장 짧은 묶음 수. 하루 빠져도 답할 수 있게 최소 7묶음(14일). 12묶음(24일)으로도 안 되면 null
export function pairsFor(shotSd, { effect = -2, shots = 2, max = 12, runs = 800 } = {}) {
  for (let pairs = MIN_PAIRS + 1; pairs <= max; pairs++) if (simulate({ pairs, effect, shotSd, shots, runs, seed: 7 }).less >= 0.8) return pairs;
  return null;
}