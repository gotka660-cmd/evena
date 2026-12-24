// 운동하면서 생긴 변화를 다음 운동에 잇는다 (2026-12-22 사장님: 같은 팀 안에서도 변화의 모든 경우를 고려, 규칙은 docs/decisions.md)
// 새로 판정하지 않는다. 오차를 넘은 변화인지는 daycard.js vsPrevious가 정한다. 단계(횟수·초)는 바꾸지 않고 운동 종류만 바꾼다.
//   차이가 줄어 보임 / 커 보임 → 그 항목만 새 값으로 바꿔 순서를 다시 정한다. 오차 안이면 처음 값을 그대로 쓴다(흔들림으로 바뀌지 않게)
//   치우친 쪽이 바뀌어 보임(flipped) → 새 값으로 바꾸고 다음 확인까지 양쪽을 똑같이
//   2주차부터(12/22 사장님 결정): 달라진 곳이 없고 그동안 운동을 했음 → stuck +1: 핵심 1가지를 다음 후보로 바꾼다
//   달라진 곳이 없는데 운동을 거의 안 했음 → 그대로 이어 간다
import { roundsOf } from './schedule.js';
import { vsPrevious } from './daycard.js';
import { KEYS } from './measure.js';

export const TRAINED = 6; // 두 확인 사이에 운동한 날이 이보다 적으면 바꾸지 않는다(앱 설계값: 2주 권장 10일의 절반 남짓)

// 한쪽 운동을 해도 되는 곳: 그 확인의 날마다 잰 값이 모두 같은 쪽일 때만
const sureOf = (days, values) => Object.fromEntries(KEYS.map(k => [k, days.every(d => d.values[k] * values[k] > 0)]));

// 운동을 고르는 처음 값: 서로 다른 날 3번을 다 재면 평균, 그 전에는 첫 측정(한쪽 운동은 아직 없음)
export function startOf(sessions) {
  const b = roundsOf(sessions)[0]; if (!b) return null;
  return b.full ? { values: b.values, sure: sureOf(b.days, b.values) } : { values: sessions[0].values, sure: {} };
}

// sessions: 다시 시작한 뒤의 측정(시간순), log: 운동 기록. 3일을 다 잰 확인이 처음 말고도 있어야 값이 나온다
// → null | { week, values, sure, state:{항목: same|closer|farther|flipped|recording}, stuck, trained, changed }
export function adaptOf(sessions, log = []) {
  const full = roundsOf(sessions).filter(r => r.full); if (full.length < 2 || full[0].week !== 0) return null;
  const values = { ...full[0].values }, ref = { ...full[0].values }; let out = null, stuck = 0, prev = full[0];
  for (const r of full.slice(1)) {
    const a = String(prev.date).slice(0, 10), b = String(r.date).slice(0, 10), trained = new Set(log.filter(x => x.done && x.d > a && x.d <= b).map(x => x.d)).size;
    const rows = vsPrevious([{ ...prev, values: { ...ref } }, r], sessions), state = Object.fromEntries(rows.map(x => [x.key, x.flipped ? 'flipped' : x.state]));
    const moved = Object.keys(state).filter(k => ['closer', 'farther', 'flipped'].includes(state[k]));
    for (const k of moved) values[k] = ref[k] = r.values[k];
    stuck = moved.length ? 0 : stuck + (trained >= TRAINED ? 1 : 0);
    out = { week: r.week, values: { ...values }, sure: sureOf(r.days, values), state, stuck, trained, changed: moved }; prev = r;
  }
  return out;
}
