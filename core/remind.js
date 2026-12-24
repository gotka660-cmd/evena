// 측정 알림: 서버·푸시 없이 휴대폰 캘린더에 넣는 .ics 파일을 만든다.
// 일정: (이번 측정 주가 덜 모였으면) 내일부터 남은 날수만큼 하루 한 번 → 2·4·8·12주차에 3일씩 (core/schedule.js와 같은 규칙).
import { WEEKS } from './schedule.js';
import { workDays, measureDays, isMine, CAL_WEEKS } from './mydays.js';
import { addDays as plus } from './progress.js';
import { BASELINE_DAYS } from './change.js';
const pad = n => String(n).padStart(2, '0');
// 현지 시각 그대로(floating time): 사용자가 있는 곳의 시계 기준으로 울린다
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utc = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const text = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

// 일정 하나. 규칙이 없으면 한 번만
const event = (now, url, desc, uid, start, rule, summary) => [
  'BEGIN:VEVENT', `UID:${uid}-${utc(now)}@symm.local`, `DTSTAMP:${utc(now)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 5 * 60000))}`,
  ...(rule ? [`RRULE:${rule}`] : []), `SUMMARY:${text(summary)}`, `DESCRIPTION:${text(desc)}`, ...(url ? [`URL:${url}`] : []),
  'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(summary)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
const describe = (exercise, url) => `${exercise ? '거울을 준비하고 천천히 따라 해요. 아프면 바로 멈춰주세요.' : '밝은 곳에서 표정에 힘을 빼고 3장 찍어 주세요 (1분).'}${url ? `\n${url}` : ''}`;
const HEAD = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//symm//reminder//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];

// 내 일정(core/mydays.js): 정한 요일의 운동 4주 치와, 그 요일에 맞춘 측정 날. rounds = roundsOf(측정), measureTime = 처음 잰 시각(없으면 운동 시각)
export function scheduleICS({ now = new Date(), sched, stage = 1, today, doneToday = false, rounds = [], measureTime = '', url = '', appName = '이브나', work = true }) {
  const at = (d, time) => new Date(`${d}T${time}:00`), lines = [...HEAD], tomorrow = plus(today, 1);
  if (work) {
    const days = workDays(sched, stage), s = { ...sched, days }; let d = !doneToday && at(today, sched.time) > now ? today : tomorrow; while (!isMine(s, d)) d = plus(d, 1);
    lines.push(...event(now, url, describe(true, url), 'mywork', at(d, sched.time), `FREQ=WEEKLY;BYDAY=${days.map(x => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][x]).join(',')};COUNT=${days.length * CAL_WEEKS}`, `${appName}: 오늘의 얼굴 운동`));
  }
  let free = tomorrow; // 측정 주끼리 같은 날을 쓰지 않는다
  for (const r of rounds.filter(x => !x.full && x.end >= tomorrow)) for (const d of measureDays(sched, r.start > free ? r.start : free, BASELINE_DAYS - r.days.length, r.end)) {
    lines.push(...event(now, url, describe(false, url), `m${r.week}-${d}`, at(d, measureTime || sched.time), '', `${appName}: ${r.week ? `${r.week}주차` : '기준'} 측정`)); free = plus(d, 1);
  }
  return lines.includes('BEGIN:VEVENT') ? [...lines, 'END:VCALENDAR'].join('\r\n') + '\r\n' : '';
}

// now: 지금 시각, daysLeft: 이번 측정 주에 남은 날 수, week: 이번 측정 주(0 = 처음), first: 첫 측정일 'YYYY-MM-DD', url: 앱 주소, hour/minute: 알림 시각
// exercise: 운동 알림 1번, inDays: 며칠 뒤(쉬는 날은 건너뜀). 넣을 일정이 없으면 빈 문자열
export function reminderICS({ now = new Date(), daysLeft = 0, week = 0, first = '', inDays = 1, url = '', hour = now.getHours(), minute = 0, appName = '이브나', exercise = false } = {}) {
  const at = (addDays) => { const d = new Date(now); d.setDate(d.getDate() + addDays); d.setHours(hour, minute, 0, 0); return d; };
  const ev = (uid, start, rule, summary) => event(now, url, describe(exercise, url), uid, start, rule, summary), lines = [...HEAD];
  if (exercise) lines.push(...ev('exercise', at(inDays), 'FREQ=DAILY;COUNT=1', `${appName}: 오늘의 얼굴 운동`));
  else if (daysLeft > 0) lines.push(...ev('base', at(1), `FREQ=DAILY;COUNT=${daysLeft}`, `${appName}: ${week ? `${week}주차` : '기준'} 측정 (다른 날 ${daysLeft}일)`));
  if (!exercise) for (const w of WEEKS.slice(1)) {
    const d = first ? new Date(first + 'T00:00:00') : new Date(now); d.setDate(d.getDate() + w * 7); d.setHours(hour, minute, 0, 0);
    if (d > now) lines.push(...ev(`week${w}`, d, 'FREQ=DAILY;COUNT=3', `${appName}: ${w}주차 측정 (다른 날 3일)`));
  }
  if (!lines.includes('BEGIN:VEVENT')) return '';
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
