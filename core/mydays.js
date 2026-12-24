// 내 일정: 사람마다 다른 운동 요일과 시간 (2026-12-22 사장님: "사람들마다 스케줄이 다를거같은데")
// 안내와 알림에만 쓴다. 단계·쉬는 날(core/progress.js)과 측정 주(core/schedule.js) 규칙은 바꾸지 않는다 — 정한 날이 아닌 날에 해도 횟수에 들어간다.
import { addDays } from './progress.js';

export const MAX_DAYS = 5, CAL_WEEKS = 4; // 일주일에 5일이 운동 규칙의 최대, 캘린더에는 4주 치씩
export const WEEK = [1, 2, 3, 4, 5, 6, 0], DAY_NAMES = '일월화수목금토'; // 월요일부터 보여 준다
const dow = d => new Date(d + 'T00:00:00').getDay();

// 저장 값 확인: { days:[0~6], time:'HH:MM', cal:캘린더에 넣은 날 } 또는 null
export function schedOf(v) {
  const days = Array.isArray(v?.days) ? WEEK.filter(d => v.days.includes(d)).slice(0, MAX_DAYS) : [];
  return days.length && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time || '') ? { days, time: v.time, cal: v.cal || '' } : null;
}
export const timeText = t => { const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`; };
export const schedText = s => `${s.days.map(d => DAY_NAMES[d]).join('·')} ${timeText(s.time)}`;
export const isMine = (s, d) => !s || s.days.includes(dow(d));

// 오늘 다음에 운동하는 날: 정한 요일이면서 규칙으로도 쉬는 날이 아닌 날
export function nextMine(s, today, isRest) {
  if (s) for (let i = 1; i <= 14; i++) { const d = addDays(today, i); if (isMine(s, d) && !isRest(d)) return d; }
  return null;
}

// 캘린더에 넣을 요일. 유지 단계는 일주일에 3번, 이어지지 않는 날만
export function workDays(s, stage) {
  if (stage < 4) return s.days;
  let best = [];
  for (const a of s.days) {
    const got = [a], round = [...s.days].sort((x, y) => (x - a + 7) % 7 - (y - a + 7) % 7);
    for (const d of round) if (got.length < 3 && got.every(g => { const n = Math.abs(g - d); return n > 1 && n < 6; })) got.push(d);
    if (got.length > best.length) best = got;
  }
  return WEEK.filter(d => best.includes(d));
}

// 측정할 날 n번: 정한 요일에 맞추고, 기한 안에 다 안 들어가면 이어지는 날로
export function measureDays(s, from, n, end) {
  const got = [];
  for (let d = from; got.length < n && d <= end && d <= addDays(from, 28); d = addDays(d, 1)) if (s.days.includes(dow(d))) got.push(d);
  return got.length === n ? got : Array.from({ length: n }, (_, i) => addDays(from, i)).filter(d => d <= end);
}
