// 측정 일정 (2026-12-21 사장님 확인, 2주차는 12/22 사장님 목표 "2주 뒤 확인"에 맞춰 더함): 0·2·4·8·12주에 서로 다른 날 3번씩. 변화는 3일 평균끼리만 비교한다.
// 측정 주는 첫 측정일부터 달력으로 센다(운동을 쉬었어도). epoch = 56일 넘게 쉬어 다시 시작한 날(core/progress.js).
import { BASELINE_DAYS, baselineSessions, sessionMean, SHOTS_PER_SESSION } from './change.js';

export const WEEKS = [0, 2, 4, 8, 12], WINDOW_DAYS = 14; // 2·4·8주 측정은 2주 안에. 처음과 12주는 기한 없음
const day = s => new Date(s.slice(0, 10) + 'T00:00:00');
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return ymd(d); };

export const since = (sessions, epoch) => (epoch ? sessions.filter(s => s.date.slice(0, 10) >= epoch) : sessions);

// → [{ week, start, end, days:[그 주에 쓰는 측정], full, values(평균), n, date }] 또는 [] (측정 없음)
export function roundsOf(sessions, epoch = null) {
  const ss = since(sessions, epoch); if (!ss.length) return [];
  const first = ss[0].date.slice(0, 10), base = baselineSessions(ss);
  return WEEKS.map(week => {
    const start = add(first, week * 7), end = week === 0 || week === 12 ? '9999-12-31' : add(start, WINDOW_DAYS - 1);
    const days = week === 0 ? base : baselineSessions(ss.filter(s => { const d = s.date.slice(0, 10); return d >= start && d <= end && !base.some(b => b.date.slice(0, 10) === d); }));
    return { week, start, end, days, full: days.length >= BASELINE_DAYS, n: SHOTS_PER_SESSION, date: days.length ? days[days.length - 1].date : start, values: days.length ? sessionMean(days.map(s => s.values)) : null };
  });
}

// 다음 측정 안내 → { due, date, text, week, left(이번 측정 주에 남은 날 수) } 또는 null(기록이 한 번도 없음)
export function nextMeasure(sessions, today = new Date(), epoch = null) {
  if (!sessions.length) return null;
  const t = ymd(today), rs = roundsOf(sessions, epoch), name = w => (w ? `${w}주차 측정` : '기준');
  if (!rs.length) return { due: true, date: t, week: 0, left: BASELINE_DAYS, text: `오늘 재면 기준 1/${BASELINE_DAYS}일째예요` };
  const cur = rs.find(r => !r.full && r.start <= t && t <= r.end);
  if (cur) {
    const n = cur.days.length, done = since(sessions, epoch).some(s => s.date.slice(0, 10) === t);
    return { due: !done, date: done ? add(t, 1) : t, week: cur.week, left: BASELINE_DAYS - n,
      text: done ? `오늘 측정 완료! 다른 날 한 번 더 재면 ${name(cur.week)} ${n + 1}/${BASELINE_DAYS}일이에요` : `오늘 재면 ${name(cur.week)} ${n + 1}/${BASELINE_DAYS}일째예요` };
  }
  const nx = rs.find(r => r.start > t);
  if (!nx) return { due: false, date: null, week: 12, left: 0, text: '12주 측정까지 모두 마쳤어요' };
  const d = day(nx.start), left = Math.round((d - day(t)) / 864e5);
  return { due: false, date: nx.start, week: nx.week, left: 0, text: `다음 측정: ${d.getMonth() + 1}월 ${d.getDate()}일 (${left}일 뒤, ${nx.week}주차)` };
}

// 방금 잰 것이 어느 측정 주인지 한 줄로
export function roundNote(sessions, epoch = null) {
  const last = since(sessions, epoch).slice(-1)[0]; if (!last) return '';
  const d = last.date.slice(0, 10), r = roundsOf(sessions, epoch).find(x => x.days.some(s => s.date.slice(0, 10) === d));
  if (!r) return '정해진 측정 주(2·4·8·12주)가 아니라서 처음과 비교하지 않아요.';
  const n = r.days.length;
  if (r.week === 0) return r.full ? '처음 측정 3일이 모였어요. 이 평균이 앞으로의 기준이에요.' : `처음 측정 ${n}/${BASELINE_DAYS}일째예요. 3일의 평균이 앞으로의 기준이 돼요.`;
  return r.full ? '' : `${r.week}주차 측정 ${n}/${BASELINE_DAYS}일째예요. 3일이 모이면 처음과 비교해 보여드려요.`;
}
