// 두 측정 사이의 변화가 측정 오차보다 큰지 판단한다. 근거·숫자: docs/decisions.md 「변화 판단 기준」
// 입력 값은 부호 있는 값(본인 왼쪽 = +). 비교하는 건 '좌우 차이의 크기' |v| 의 변화다.
import { TH, KEYS } from './measure.js';

// G1 기반 1장 기준 측정 흔들림(SD). G4 다른 날 데이터로 갱신 예정.
export const SD1 = { eye: 0.215, brow: 0.338, lip: 0.213, tilt: 0.324, nose: 0.129, chin: 0.329 };
export const Z = 1.96 * Math.SQRT2; // ≈ 2.77
export const SHOTS_PER_SESSION = 3;

// n장 평균끼리 비교할 때의 최소 감지 변화량
export const mdc = (k, nA = 1, nB = nA) => Z * SD1[k] * Math.sqrt((1 / nA + 1 / nB) / 2);

// 여러 장 → 항목별 평균 (부호 있는 값)
export function sessionMean(list) {
  return Object.fromEntries(KEYS.map(k => [k, list.reduce((a, x) => a + x[k], 0) / list.length]));
}

// ── 다른 날 기준 기간 (docs/decisions.md 「G3 기준 다시 정하기」, 12/9 고정)
// 근육 항목은 같은 날에도 회차 평균이 움직였다. 서로 다른 BASELINE_DAYS일의 측정(하루 첫 측정)이 모이기 전에는
// 변화를 판단하지 않고 'recording'으로 둔다. 모이면 아래 claimLimits로 판단한다(12/22에 바꿈). 전에는 MDC = Z × 회차 간 SD를 쓰되,
// G1 기반 MDC보다 작으면 G1 기반 값을 쓴다(더 보수적인 쪽).
export const MUSCLE = ['brow', 'lip', 'tilt']; // core/program.js KIND의 'muscle'과 같아야 한다(시험으로 확인)
export const BASELINE_DAYS = 3;

// 기준 기간에 쓰는 측정: 날짜별 첫 측정, 앞에서부터 BASELINE_DAYS일
export function baselineSessions(sessions) {
  const seen = new Set(), out = [];
  for (const s of sessions) { const d = String(s.date).slice(0, 10); if (seen.has(d)) continue; seen.add(d); out.push(s); if (out.length === BASELINE_DAYS) break; }
  return out;
}

// 회차 간 SD (기준 기간이 다 모였을 때만). 값 = 부호 있는 측정 평균의 표준편차
export function crossDaySD(sessions) {
  const b = baselineSessions(sessions);
  if (b.length < BASELINE_DAYS) return null;
  return Object.fromEntries(KEYS.map(k => {
    const v = b.map(s => s.values[k]), m = v.reduce((a, x) => a + x, 0) / v.length;
    return [k, Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length - 1))];
  }));
}

// ── "달라졌다"고 말하는 기준 (docs/decisions.md 2026-12-22 「오차 기준을 다시 정함」)
// RE1 = 자세를 매번 다시 잡고 찍은 37장의 1장 흔들림. 변화가 없는 사람에게 여섯 곳 중 하나라도 잘못 말할 확률이 5% 이하가 되게 CLAIM_K를 정했다
export const RE1 = { eye: 0.33, brow: 0.50, lip: 0.46, tilt: 0.64, nose: 0.21, chin: 0.52 };
export const CLAIM_K = 3.4;
const varOf = v => { const m = v.reduce((a, x) => a + x, 0) / v.length; return v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length - 1); };
// a, b: 측정 1회 또는 확인 1번(days = 그 확인의 날마다 측정). 본인의 날마다 흔들림이 RE1보다 크면 본인 값을 쓴다
export function claimLimits(a, b, raw = []) {
  const own = crossDaySD(raw), sets = [a, b].map(x => x.days || []).filter(d => d.length > 1), n = x => Math.max(1, x.days?.length || 1);
  return Object.fromEntries(KEYS.map(k => {
    const s = sets.length ? Math.sqrt(sets.reduce((x, d) => x + varOf(d.map(q => q.values[k])), 0) / sets.length) : own?.[k] || 0;
    return [k, CLAIM_K * Math.max(RE1[k], s) * Math.sqrt(1 / n(a) + 1 / n(b))];
  }));
}

// 측정 기록(시간순, 첫 번째 = 기준)으로 항목별 상태를 낸다.
// 규칙: 기준 대비 변화가 MDC를 넘고, 바로 앞 측정에서도 같은 방향으로 넘었으면 'confirmed', 이번만 넘으면 'pending'.
// 근육 항목은 다른 날 기준 기간이 모이기 전까지 'recording'.
// sessions: [{ values, n, date }]. raw = 흔들림을 구할 날마다의 기록(측정 주 평균끼리 비교할 때, core/schedule.js)
export function trend(sessions, raw = sessions) {
  if (sessions.length < 2) return null;
  const base = sessions[0], last = sessions[sessions.length - 1], prev = sessions.length > 2 ? sessions[sessions.length - 2] : null; // .at()은 iOS 15.4 이상이라 쓰지 않는다
  const sd = crossDaySD(raw), days = baselineSessions(raw).length;
  const now = compare(base, last, claimLimits(base, last, raw)), before = prev ? compare(base, prev, claimLimits(base, prev, raw)) : null;
  return now.map((r, i) => {
    if (MUSCLE.includes(r.key) && !sd) return { ...r, real: false, status: 'recording', since: base.date,
      word: `다른 날 측정을 모으는 중이에요 (${days}/${BASELINE_DAYS}일). 다 모이면 변화를 판단해요` };
    const p = before?.[i];
    const status = !r.real ? 'none' : p?.real && Math.sign(p.delta) === Math.sign(r.delta) ? 'confirmed' : 'pending';
    const word = status === 'none' ? '기준 측정과 비교해 측정 오차 범위 안이에요'
      : status === 'pending' ? `${r.delta < 0 ? '줄어든' : '커진'} 것 같아요. 다음 측정에서 한 번 더 확인할게요`
      : r.delta < 0 ? '기준 측정보다 좌우 차이가 줄었어요 (2회 연속 확인)' : '기준 측정보다 좌우 차이가 커졌어요 (2회 연속 확인)';
    return { ...r, status, word, since: base.date };
  });
}

// before/after: { values: 항목별 부호 있는 평균, n: 장 수 }, limits: 항목별 MDC 덮어쓰기(없으면 G1 기반)
export function compare(before, after, limits = null) {
  return KEYS.map(k => {
    const a = Math.abs(before.values[k]), b = Math.abs(after.values[k]);
    const flipped = Math.sign(before.values[k]) !== Math.sign(after.values[k]) && a > 0 && b > 0;
    const d = b - a, lim = limits?.[k] ?? mdc(k, before.n, after.n);
    const real = Math.abs(d) > lim;
    const word = !real ? '측정 오차 범위 안이에요 (변화 없음)' : d < 0 ? '좌우 차이가 줄었어요' : '좌우 차이가 커졌어요';
    return { key: k, name: TH[k].n, unit: TH[k].u, before: a, after: b, delta: d, mdc: lim, real, flipped, word };
  });
}
