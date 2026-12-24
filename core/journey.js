// 나의 2주: 처음 → 매일 운동 → 2주마다 확인 → 처음과 지금 비교를 한 화면으로 묶는다 (2026-12-22 사장님 목표: 2주 뒤 달라진 걸 내 눈으로 확인)
// 새로 재거나 새로 판정하지 않는다. 일정은 schedule.js, 오차를 넘은 변화인지는 daycard.js vsPrevious가 정한다.
import { roundsOf, nextMeasure } from './schedule.js';
import { vsPrevious } from './daycard.js';
import { addDays, daysBetween } from './progress.js';
import { BASELINE_DAYS } from './change.js';

export const SPAN = 14;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = s => String(s).slice(0, 10), md = d => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
// 받침에 따라 이/가
export const iga = w => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '이' : '가');

// sessions: 다시 시작한 뒤의 측정만, log: 운동 기록, today: 'YYYY-MM-DD'
export function journeyOf({ sessions, log = [], today, live }) {
  if (!sessions.length) return null;
  const first = day(sessions[0].date), D = Math.max(1, daysBetween(first, today) + 1);
  const ex = new Set(log.filter(x => x.done && x.d >= first && x.d <= today).map(x => x.d)), meas = new Set(sessions.map(s => day(s.date)));
  const rs = roundsOf(sessions), full = rs.filter(r => r.full), last = full[full.length - 1], due = rs.find(r => r.week && !r.full && r.start <= today && today <= r.end);
  const phase = !rs[0].full ? 'base' : last.week && daysBetween(day(last.date), today) < 7 ? 'review' : due ? 'due' : 'doing';
  // 확인하는 때에는 방금 해낸 2주를, 그 밖에는 지금 2주를 보여 준다
  const past = live ? 0 : phase === 'due' ? due.week : phase === 'review' ? last.week : 0, from = addDays(first, past ? past * 7 - SPAN : Math.floor((D - 1) / SPAN) * SPAN);
  const dots = Array.from({ length: SPAN }, (_, i) => { const d = addDays(from, i); return { d, n: daysBetween(first, d) + 1, ex: ex.has(d), meas: meas.has(d), now: d === today, later: d > today }; });
  return { first, D, dots, past, exDays: ex.size, phase, base: rs[0].days.length, due, last: last?.week ? last : null, next: nextMeasure(sessions, new Date(today + 'T12:00:00')),
    rows: last?.week ? vsPrevious([full[0], last], sessions) : null };
}

// 홈의 큰 제목 두 줄과 그 아래 한 줄
export function titleOf(j) {
  const nx = j.next?.date && j.next.week ? `${md(j.next.date)}에 처음과 비교해요.` : '';
  if (j.phase === 'base') return { a: '처음 모습을', b: '기록하고 있어요', sub: `서로 다른 날 ${BASELINE_DAYS - j.base}번 더 재면 비교할 기준이 완성돼요.` };
  if (j.phase === 'review') return { a: `${j.last.week}주차 확인을`, b: '마쳤어요', sub: '처음과 지금을 비교해 보세요.' };
  if (j.phase === 'due') return { a: `${j.due.week}주가 ${j.D - 1 > j.due.week * 7 ? '지났어요' : '됐어요'}`, b: '처음과 비교해 볼까요?', sub: `서로 다른 날 ${BASELINE_DAYS}번 중 ${j.due.days.length}번 쟀어요.${j.due.end < '9' ? ` ${md(j.due.end)}까지 편한 날에 재면 돼요.` : ''}` };
  return { a: '오늘은', b: `${j.D}일째예요`, sub: nx };
}

// 처음과 지금: 오차를 넘은 변화만 말한다. 원인은 말하지 않는다
export function verdictOf(j) {
  if (!j.rows) return j.phase === 'base' ? { head: '비교할 처음 모습을 모으고 있어요', body: titleOf(j).sub }
    : { head: j.phase === 'due' ? `${j.due.week}주차 확인을 하고 있어요` : '아직 비교할 때가 아니에요', body: titleOf(j).sub };
  const names = s => j.rows.filter(r => r.state === s).map(r => r.name).join(', '), up = names('closer'), down = names('farther');
  const care = '측정 오차를 아직 확인하는 중이라 참고로 봐 주세요. 운동 때문인지는 앱이 알 수 없어요.';
  if (!up && !down) return { head: '얼굴 균형은 처음과 비슷해요', body: '6가지에서 측정 오차보다 큰 변화는 없었어요.' };
  return { head: up ? `${iga(up)} 줄어 보여요` : `${iga(down)} 커 보여요`, body: `${up && down ? `${iga(down)} 커 보여요. ` : ''}나머지는 처음과 비슷해요. ${care}` };
}

export function dotsHTML(j) {
  const done = j.dots.filter(x => x.ex).length, word = x => `${x.n}일째${x.now ? ' 오늘' : ''}${x.ex ? ', 운동함' : ''}${x.meas ? ', 얼굴 잼' : ''}`;
  return `<ol class="jDots" aria-label="${j.past ? '지난' : '이번'} 2주, 운동한 날 ${done}일">${j.dots.map(x => `<li class="${['ex', 'meas', 'now', 'later'].filter(k => x[k]).join(' ')}" aria-label="${word(x)}">${x.n}</li>`).join('')}</ol>`
    + '<p class="jKey muted"><span><i class="ex"></i>운동한 날</span><span><i class="meas"></i>얼굴 잰 날</span></p>';
}

// 기록 화면 맨 위. stage: { from, now } 운동 단계 이름
export function journeyHTML(j, stage) {
  const v = verdictOf(j);
  return `<p class="eyebrow">${j.last ? `처음과 ${j.last.week}주차 비교` : `${j.D}일째`}</p><h2 class="jHead">${esc(v.head)}</h2><p>${esc(v.body)}</p>`
    + `<dl class="jStat"><div><dt>운동한 날</dt><dd>${j.exDays}일</dd></div><div><dt>운동 단계</dt><dd>${esc(stage.from === stage.now ? stage.now : `${stage.from} → ${stage.now}`)}</dd></div></dl>${dotsHTML(j)}`;
}
