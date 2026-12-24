// 운동 단계·쉬는 날·복귀·통증 규칙 (2026-12-21 사장님 확인, 근거와 표: docs/exercise-progression-draft.md)
// 단계는 완료 횟수 + 지난 날짜 + 자기 보고로만 올린다. 얼굴 측정값은 쓰지 않는다(측정 오차 미확정).
// 상태를 따로 저장하지 않고 기록에서 매번 다시 계산한다.
//   log = [{ d:'YYYY-MM-DD', r:{운동id: 건너뛰지 않은 비율 0~1}, done:그날 완료 여부 }]
//   fb  = { 운동id: [{ at:'YYYY-MM-DD', v:'easy'|'ok'|'hard'|'pain'|'back' }] }  back = 상담 뒤 다시 넣기
export const DONE_RATIO = 0.8;   // 핵심 운동 단계의 80% 이상 = 완료
export const RULES = [{ need: 10, days: 14 }, { need: 10, days: 14 }, { need: 20, days: 28 }]; // 1→2, 2→3, 3→4단계
export const BREAK_DAYS = 14, RESTART_DAYS = 56, RETURN_TIMES = 3;

export const STAGES = [
  { id: 1, name: '배우기', range: '빠르면 1~2주차', freq: '일주일에 5일', change: '적은 횟수로 자세를 익혀요', tip: '작게, 천천히, 힘은 2~3할만 써요.' },
  { id: 2, name: '늘리기', range: '빠르면 3~4주차', freq: '일주일에 5일', change: '핵심 운동의 횟수를 늘려요', tip: '횟수만 늘어요. 힘은 그대로 2~3할이에요.' },
  { id: 3, name: '버티기', range: '빠르면 5~8주차', freq: '일주일에 5일', change: '핵심 운동의 버티는 시간을 늘려요', tip: '버티는 시간만 늘어요. 힘은 그대로 2~3할이에요.' },
  { id: 4, name: '유지', range: '빠르면 9주차부터', freq: '일주일에 3일', change: '핵심 운동 3가지로 이어가요', tip: '익힌 동작을 그대로 이어가요.' },
];

const at = d => new Date(d + 'T00:00:00');
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d, n) => { const x = at(d); x.setDate(x.getDate() + n); return ymd(x); };
export const daysBetween = (a, b) => Math.round((at(b) - at(a)) / 864e5);

export const isLog = v => Array.isArray(v) && v.every(x => x && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.r && typeof x.r === 'object');
const doneDays = (log, today) => [...new Set(log.filter(x => x.done && x.d <= today).map(x => x.d))].sort();

// 오늘의 단계. 오늘 남긴 느낌은 내일부터 단계에 반영한다(하루 중에 운동이 바뀌지 않게).
// 반환: stage(지금 단계), work(오늘 할 세기 단계), count, start, eased(복귀 중), ret(복귀에 남은 횟수),
//       rest(쉬는 날), restart(56일 넘게 쉬어 다시 시작), epoch(다시 시작 기준일 또는 null), doneToday, left:{times,days,why}
export function progressOf(log, fb, today) {
  const days = doneDays(log, today), feel = Object.values(fb || {}).flat(), counted = [];
  const felt = (d, vs) => feel.some(x => x.at === d && vs.includes(x.v));
  let stage = 1, count = 0, start = null, ret = 0, epoch = null, last = null, eased = false, restart = false;
  const why = d => feel.some(x => x.v === 'pain' && x.at < d && daysBetween(x.at, d) <= 14) ? 'pain'
    : days.filter(x => x < d).slice(-3).some(x => felt(x, ['hard'])) ? 'hard' : null;
  const isRest = d => { const w = counted.filter(x => x < d && daysBetween(x, d) <= 6); return stage < 4 ? w.length >= 5 : w.length >= 3 || w.includes(addDays(d, -1)); };
  const open = d => {
    const gap = last ? daysBetween(last, d) : 0; start ??= d; restart = false;
    if (gap >= RESTART_DAYS) { stage = 1; count = 0; start = d; ret = 0; epoch = addDays(last, RESTART_DAYS); restart = true; }
    else if (gap >= BREAK_DAYS) { if (stage > 1) ret = RETURN_TIMES; }
    else if (!ret && stage < 4 && count >= RULES[stage - 1].need && daysBetween(start, d) >= RULES[stage - 1].days && !why(d)) { stage++; count = 0; start = d; }
    eased = ret > 0;
  };
  let rest = false;
  for (const d of days) {
    open(d); rest = isRest(d);
    if (!rest) { counted.push(d); if (!ret) count++; else if (!felt(d, ['hard', 'pain'])) ret--; } // 쉬는 날에 한 것은 단계 횟수에 넣지 않는다
    last = d;
  }
  const doneToday = last === today;
  if (!doneToday) { open(today); rest = isRest(today); }
  const r = RULES[stage - 1];
  return { stage, work: eased ? (stage === 4 ? 2 : Math.max(1, stage - 1)) : Math.min(3, stage), count, start, eased, ret, rest, restart, epoch, doneToday, last,
    left: r ? { times: Math.max(0, r.need - count), days: Math.max(0, r.days - daysBetween(start, today)), why: why(today) } : null };
}

// 다음에 운동하는 날 (오늘 다음부터)
export function nextWorkout(log, fb, today) {
  for (let i = 1; i < 7; i++) { const d = addDays(today, i); if (!progressOf(log, fb, d).rest) return d; }
  return addDays(today, 7);
}

// 이어서 한 횟수: 쉬는 날(이틀까지)은 끊지 않는다
export function runOf(log, today) {
  const days = doneDays(log, today).reverse(); let n = 0, prev = today;
  for (const d of days) { if (daysBetween(d, prev) > 3) break; n++; prev = d; }
  return n;
}

// 운동마다의 상태. drop = 내린 단계 수, easy = 쉬운 방법 보여 주기, until = 이 날부터 다시, out = 뺌(상담 안내),
// n·pain28 = upto 전날까지 한 횟수와 최근 4주 불편 여부(유지 단계에서 핵심을 고를 때)
export function exState(id, log, fb, today, upto = today) {
  const said = (fb?.[id] || []).filter(x => x.at <= today), has = new Set(said.map(x => x.at));
  const ev = [...said.map(x => ({ d: x.at, v: x.v })), ...log.filter(x => x.d <= today && x.r[id] >= DONE_RATIO && !has.has(x.d)).map(x => ({ d: x.d, v: 'ok' }))]
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  let drop = 0, good = 0, hard = 0, pain = null, off = null, out = false;
  for (const { d, v } of ev) {
    const live = d < today; // 오늘 답으로 횟수가 바뀌는 것은 다음번부터
    if (v === 'back') { out = false; pain = off = null; drop = Math.max(1, drop); good = hard = 0; continue; }
    if (v === 'pain') { if (pain && daysBetween(pain, d) <= 14) out = true; pain = d; off = addDays(d, 3); good = hard = 0; if (live) drop = Math.min(2, drop + 1); }
    else if (v === 'hard') { good = 0; if (++hard >= 2) { hard = 0; if (live) drop = Math.min(2, drop + 1); } }
    else { hard = 0; if (drop && ++good >= 3) { good = 0; if (live) drop--; } }
  }
  return { drop, easy: ev.length > 0 && ev[ev.length - 1].v === 'hard', out, until: !out && off > today ? off : null,
    n: log.filter(x => x.d < upto && x.r[id] >= DONE_RATIO).length, pain28: said.some(x => x.v === 'pain' && x.at < upto && daysBetween(x.at, upto) <= 28) };
}

// 요즘 힘들었나: 오늘 전 14일 안에 핵심 운동(ids)에 "힘들었어요"를 누른 날이 2일 이상 (12/24, 보조 1가지를 뺀다)
export const TIRED = { days: 2, within: 14 };
export const tiredOf = (fb, today, ids) => new Set(ids.flatMap(id => fb?.[id] || []).filter(x => x.v === 'hard' && x.at < today && daysBetween(x.at, today) <= TIRED.within).map(x => x.at)).size >= TIRED.days;

// 오늘 한 만큼 기록. plan = [{id, work}] 오늘의 핵심 운동과 동작 수. 한 번 완료한 날은 그대로 완료.
export function record(log, today, id, ratio, plan) {
  const old = log.find(x => x.d === today) || { d: today, r: {}, done: false };
  const e = { ...old, r: { ...old.r, [id]: Math.max(old.r[id] || 0, Math.min(1, ratio)) } };
  const all = plan.reduce((a, x) => a + x.work, 0);
  e.done = old.done || (all > 0 && plan.reduce((a, x) => a + x.work * (e.r[x.id] || 0), 0) / all >= DONE_RATIO);
  return [...log.filter(x => x.d !== today), e].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-400);
}

// 모든 운동을 멈춰야 하는 경우
export const STOPS = [
  { id: 'stopStroke', text: '갑자기 한쪽 얼굴이 처지거나, 팔 힘이 빠지거나, 말이 어눌해졌나요?', title: '운동을 멈추고 바로 119에 연락하세요', body: '시간이 중요해요. 증상이 잠깐 나타났다 사라져도 바로 연락하세요.', call: true },
  { id: 'stopNumb', text: '얼굴이 저리거나, 운동을 멈춘 뒤에도 통증이 남아 있나요?', title: '모든 운동을 멈춰 주세요', body: '진료를 받기 전까지 다시 시작하지 마세요. 진료에서 괜찮다는 말을 들으면 아래 체크를 풀어 주세요.' },
  { id: 'inCare', text: '안면마비가 있거나, 얼굴·턱·목 문제로 병원에 다니고 있나요?', title: '이 앱의 운동은 하지 말아 주세요', body: '아픈 곳이 없는 사람을 위한 운동이에요. 담당 의료진이 알려 준 방법을 먼저 따라 주세요. 의료진에게 이 운동을 해도 된다는 말을 들으면 아래 체크를 풀어 주세요.' },
];
