// 측정 알림: 서버·푸시 없이 휴대폰 캘린더에 넣는 .ics 파일을 만든다.
// 일정: (기준 기간이 덜 모였으면) 내일부터 남은 날수만큼 하루 한 번 → 그다음부터 매주 같은 요일·시각 12번.
const pad = n => String(n).padStart(2, '0');
// 현지 시각 그대로(floating time): 사용자가 있는 곳의 시계 기준으로 울린다
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utc = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const text = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

// now: 지금 시각, daysLeft: 기준 기간에 남은 날 수(0이면 매주 알림만), url: 앱 주소, hour/minute: 알림 시각
export function reminderICS({ now = new Date(), daysLeft = 0, url = '', hour = now.getHours(), minute = 0, appName = '이브나' } = {}) {
  const at = (addDays) => { const d = new Date(now); d.setDate(d.getDate() + addDays); d.setHours(hour, minute, 0, 0); return d; };
  const desc = `밝은 곳에서 표정에 힘을 빼고 3장 찍어 주세요 (1분).${url ? `\n${url}` : ''}`;
  const ev = (uid, start, rule, summary) => [
    'BEGIN:VEVENT', `UID:${uid}-${utc(now)}@symm.local`, `DTSTAMP:${utc(now)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 5 * 60000))}`,
    `RRULE:${rule}`, `SUMMARY:${text(summary)}`, `DESCRIPTION:${text(desc)}`, ...(url ? [`URL:${url}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(summary)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//symm//reminder//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (daysLeft > 0) lines.push(...ev('base', at(1), `FREQ=DAILY;COUNT=${daysLeft}`, `${appName}: 기준 측정 (다른 날 ${daysLeft}일)`));
  lines.push(...ev('weekly', at(1 + Math.max(0, daysLeft) + (daysLeft > 0 ? 6 : 0)), 'FREQ=WEEKLY;COUNT=12', `${appName}: 주간 측정`));
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
