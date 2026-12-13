// 다음 측정 권장일 — 알림 파일(core/remind.js)과 같은 규칙:
// 기준 기간(서로 다른 날 BASELINE_DAYS일)에는 매일 한 번, 그 뒤로는 마지막 측정 7일 뒤.
import { BASELINE_DAYS, baselineSessions } from './change.js';

export const WEEKLY_DAYS = 7;
const day = s => new Date(s.slice(0, 10) + 'T00:00:00');
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// sessions: [{date:'YYYY-MM-DD', ...}] 시간순, today: Date → { due, date, text } 또는 null(기록 없음)
export function nextMeasure(sessions, today = new Date()) {
  if (!sessions.length) return null;
  const t = day(ymd(today)), last = day(sessions[sessions.length - 1].date);
  const days = baselineSessions(sessions).length;
  if (days < BASELINE_DAYS) {
    const doneToday = +last === +t;
    const next = new Date(t); if (doneToday) next.setDate(next.getDate() + 1);
    return { due: !doneToday, date: ymd(next),
      text: doneToday ? `오늘 측정 완료! 내일 한 번 더 재면 기준 ${days + 1}/${BASELINE_DAYS}일이에요`
        : `오늘 재면 기준 ${days + 1}/${BASELINE_DAYS}일째예요` };
  }
  const next = new Date(last); next.setDate(next.getDate() + WEEKLY_DAYS);
  const left = Math.round((next - t) / 864e5);
  if (left <= 0) return { due: true, date: ymd(t), text: '오늘은 측정하는 날이에요 (지난 측정 뒤 일주일)' };
  return { due: false, date: ymd(next), text: `다음 측정: ${next.getMonth() + 1}월 ${next.getDate()}일 (${left}일 뒤) — 일주일에 한 번이면 충분해요` };
}
