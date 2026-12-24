// D-day 표시와 "지난번과 비교" 그림 (숫자 대신 균형 막대).
// 원칙: 측정 오차(MDC) 안의 차이는 "비슷해요"로만 보여준다 — 매일 흔들리는 값을 좋아짐·나빠짐으로 보이지 않게.
// 근육 항목(눈썹·입꼬리·입 기울기)은 다른 날 기준 기간이 모이기 전엔 "기록 중".
import { TH, KEYS } from './measure.js';
import { compare, crossDaySD, baselineSessions, claimLimits, MUSCLE, BASELINE_DAYS } from './change.js';

const DAY = 86400000;
const dateOf = s => new Date(String(s).slice(0, 10) + 'T00:00:00');

// 첫 측정일이 D1. today: 'YYYY-MM-DD' 또는 Date
export function dayNumber(sessions, today = new Date()) {
  if (!sessions.length) return 0;
  const t = typeof today === 'string' ? dateOf(today) : new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(1, Math.round((t - dateOf(sessions[0].date)) / DAY) + 1);
}
// 어떤 측정이 D 며칠째였는지
export const dayOf = (sessions, s) => dayNumber(sessions, String(s.date).slice(0, 10));

// 막대 위치: -1(본인 오른쪽 끝) ~ +1(본인 왼쪽 끝). 끝 = 앱 기준 '눈에 띔' 값의 2배, 작은 눈금(±0.5) = '눈에 띔' 기준.
export const BAR_MAX = 2;
export const barPos = (k, v) => Math.max(-1, Math.min(1, v / TH[k].t / BAR_MAX));

// 마지막 측정과 바로 앞 측정 비교 → 항목별 상태
// state: 'same'(오차 안) | 'closer'(좌우 차이 줄어듦) | 'farther'(커짐) | 'recording'(근육 항목 기준 기간 중)
export function vsPrevious(sessions, raw = sessions) { // raw: 흔들림을 구할 날마다의 기록
  if (sessions.length < 2) return null;
  const prev = sessions[sessions.length - 2], last = sessions[sessions.length - 1];
  const sd = crossDaySD(raw), days = baselineSessions(raw).length;
  return compare(prev, last, claimLimits(prev, last, raw)).map(r => {
    const state = MUSCLE.includes(r.key) && !sd ? 'recording' : !r.real ? 'same' : r.delta < 0 ? 'closer' : 'farther';
    return { key: r.key, name: r.name, state, prev: prev.values[r.key], now: last.values[r.key],
      flipped: state !== 'recording' && r.flipped && Math.abs(last.values[r.key] - prev.values[r.key]) > r.mdc, // 치우친 쪽이 오차보다 크게 바뀜(운동 고르기에만 쓴다)
      word: WORD[state].replace('{d}', `${days}/${BASELINE_DAYS}`) };
  });
}
// 측정 오차(MDC95)를 사람 시험으로 아직 확정하지 않아 변화는 '~보여요'로 약하게 말한다(재평가 12/18)
export const WORD = { same: '비슷해요', closer: '차이가 줄어 보여요', farther: '차이가 커 보여요', recording: '기록 중 ({d}일)' };

// 한 줄 요약: "6개 중 5개 비슷해요 · 1개 차이가 줄어 보여요"
export function summaryLine(rows) {
  const c = s => rows.filter(r => r.state === s).length;
  const parts = [];
  if (c('same')) parts.push(`${c('same')}개 비슷해요`);
  if (c('closer')) parts.push(`${c('closer')}개 차이가 줄어 보여요`);
  if (c('farther')) parts.push(`${c('farther')}개 차이가 커 보여요`);
  if (c('recording')) parts.push(`${c('recording')}개 기록 중`);
  return parts.join(' · ');
}

// 얼마나 차이 나는지: 좌우 차이 크기(절댓값). 지난번이 있으면 "1.5 → 1.2mm", 없으면 "1.2mm"
export function amountText(k, now, prev = null) {
  const u = TH[k].u, f = v => Math.abs(v).toFixed(1);
  return prev == null ? `${f(now)}${u}` : `${f(prev)} → ${f(now)}${u}`;
}

// 균형 막대 SVG 한 줄. now/prev: 부호 있는 값(본인 왼쪽 +). 화면은 거울처럼 본인 왼쪽을 왼쪽에 둔다.
// colors: { track, center, now, prev }
export function balanceBar(k, now, prev = null, colors = {}) {
  const W = 240, H = 26, cx = W / 2, half = W / 2 - 12;
  const x = v => cx - barPos(k, v) * half; // + (본인 왼쪽) → 화면 왼쪽
  const c = { track: 'var(--grid)', center: 'var(--sub)', now: 'var(--series)', prev: 'var(--band)', ...colors };
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${TH[k].n} 균형 막대">`
    + `<rect x="12" y="11" width="${W - 24}" height="4" rx="2" fill="${c.track}"/>`
    + [-1, 1].map(s => `<line class="limit" x1="${cx + s * half / BAR_MAX}" y1="7" x2="${cx + s * half / BAR_MAX}" y2="19" stroke="${c.center}" stroke-width="1.5" opacity=".6"/>`).join('')
    + `<line x1="${cx}" y1="4" x2="${cx}" y2="22" stroke="${c.center}" stroke-width="2"/>`;
  // 방향을 알 수 없는 항목(평가 12/18 "막대 없음"): 점 없이 점선 트랙만 그려 '이번에는 못 잼'을 보여 준다
  if (colors.unknown) return s + `<rect x="12" y="11" width="${W - 24}" height="4" rx="2" fill="var(--card)" stroke="${c.center}" stroke-dasharray="3 3" opacity=".8"/></svg>`;
  // 지난번 링은 이번 점보다 크게, 점 위에 그린다(같은 자리여도 보이게 — 평가 12/18)
  s += `<circle cx="${x(now).toFixed(1)}" cy="13" r="7" fill="${c.now}" stroke="var(--card)" stroke-width="2"/>`;
  if (prev != null) s += `<circle class="prev" cx="${x(prev).toFixed(1)}" cy="13" r="10.5" fill="none" stroke="${c.prev}" stroke-width="2"/>`;
  return s + '</svg>';
}

export { KEYS };
