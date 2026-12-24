// 움직임 검사(베타) 화면 — PC 시제품. 정면 3장 검사와 따로 시작하고, 따로 저장하고(symm.beta), 따로 보여 준다.
// 계산은 core/beta.js. 사진·영상은 메모리에만 있고 닫으면 사라진다. 질문의 답은 저장하지 않고 계산에도 쓰지 않는다.
import { detect, detectVideo, loadFace, loadFaceVideo, flipped } from './engine.js';
import { featuresOf, ALERT_NOTE, PRIM } from './motion.js';
import { figSVG } from './exfig.js';
import { simulate } from './motionsim.js';
import { drawMotion, drawTrack, frameFor } from './faceview.js';
import { readFrame, lightOf } from './guide.js';
import { condOf, condCheck, firstCond, GATE_KO, TC } from './trialcond.js';
import { BT, STEPS, pickPeak, repValue, combineReps, sayOf, numberOf, norm, unflip, twoWay, headScore, makeRecord, pickEven, restReady, subsetGap, scaleOf, distOf, medPts, jawPath } from './beta.js';

export const BETA_KEY = 'symm.beta';
const QUESTIONS = [
  { id: 'chew', q: '주로 어느 쪽으로 씹나요?', a: ['왼쪽', '오른쪽', '양쪽 비슷', '잘 모르겠어요'] },
  { id: 'sleep', q: '주로 어느 쪽으로 누워 자나요?', a: ['왼쪽', '오른쪽', '바로', '잘 모르겠어요'] },
  { id: 'lean', q: '턱을 자주 괴는 쪽이 있나요?', a: ['왼쪽', '오른쪽', '없어요'] },
  { id: 'feel', q: '지금 얼굴이나 턱에 불편한 느낌이 있나요?', a: ['없어요', '조금', '많이'] },
];
const TAG = '베타 · 아직 확인 중인 검사예요';
const CSS = `
#beta { position:fixed; inset:0; z-index:55; background:var(--bg); color:var(--ink); overflow:auto; word-break:keep-all; padding:var(--evena-space-3) var(--evena-screen-padding) var(--evena-space-8); }
#beta[hidden], #beta [hidden] { display:none !important; }
#beta > * { max-width:520px; margin-inline:auto; }
#beta .btTop { display:flex; align-items:center; justify-content:space-between; gap:var(--evena-space-2); }
#beta button { min-height:44px; } #btClose { flex:none; width:auto; }
#beta .btTag { display:inline-block; margin:var(--evena-space-2) 0; padding:var(--evena-space-1) var(--evena-space-3); border:1px solid var(--evena-measure); border-radius:999px; font-size:var(--evena-text-caption); font-weight:600; }
#beta h1 { font-size:var(--evena-text-title); margin:var(--evena-space-2) 0; } #beta h2 { font-size:var(--evena-text-heading); margin:0 0 var(--evena-space-2); }
#beta p { font-size:var(--evena-text-body-sm); line-height:1.6; margin:var(--evena-space-2) 0; }
#beta fieldset { border:0; padding:0; margin:var(--evena-space-5) 0 0; } #beta legend { font-size:var(--evena-text-body); font-weight:600; padding:0; }
#beta .btOpts { display:flex; flex-wrap:wrap; gap:var(--evena-space-2); margin-top:var(--evena-space-2); }
#beta .btOpts button { border:1px solid var(--line); background:var(--card); color:var(--ink); border-radius:999px; padding:0 var(--evena-space-4); font-size:var(--evena-text-body-sm); }
#beta .btOpts button[aria-pressed=true] { border-color:var(--ink); background:var(--ink); color:var(--bg); font-weight:600; }
#beta .btHow { margin:var(--evena-space-3) 0; padding-left:var(--evena-space-5); font-size:var(--evena-text-body-sm); line-height:1.6; } #beta .btHow li + li { margin-top:var(--evena-space-2); }
#btTrial { margin-top:var(--evena-space-5); } #btTrial summary { min-height:44px; display:flex; align-items:center; font-size:var(--evena-text-body-sm); color:var(--sub); cursor:pointer; }
#beta .btWarn { color:var(--evena-danger); font-weight:700; }
#btGo, #btEnd, #btNext { width:100%; margin-top:var(--evena-space-6); }
#btRun { text-align:center; } #btRun .btLabel { font-size:var(--evena-text-body-sm); color:var(--sub); margin:var(--evena-space-2) 0; }
#beta .btMir { position:relative; width:min(72vw, 300px, 42vh); aspect-ratio:3/4; margin:0 auto; border-radius:var(--evena-radius-card); overflow:hidden; background:var(--evena-text); }
#beta .btMir video, #beta .btMir canvas { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; } #beta .btMir video { transform:scaleX(-1); }
#beta #btFig { position:absolute; inset:0; background:var(--card); display:grid; place-items:center; } #beta #btFig .fig { grid-area:1/1; width:84%; height:auto; } #beta #btFig .fig + .fig { background:var(--card); animation:btDemo 2.4s ease-in-out infinite; }
@keyframes btDemo { 0%, 25% { opacity:0; } 45%, 80% { opacity:1; } 100% { opacity:0; } } @media (prefers-reduced-motion:reduce) { #beta #btFig .fig + .fig { animation:none; } }
#beta #btFig.sm { inset:auto var(--evena-space-2) var(--evena-space-2) auto; width:30%; border-radius:var(--evena-radius-button); border:1px solid var(--line); } #beta #btFig.sm .fig + .fig { animation:none; }
#beta #btCount { position:absolute; margin:0; left:var(--evena-space-2); top:var(--evena-space-2); width:44px; height:44px; display:grid; place-items:center; border-radius:999px; background:var(--card); color:var(--ink); font-size:var(--evena-text-heading); font-weight:700; }
#beta #btGauge { width:min(72vw, 300px, 42vh); margin:var(--evena-space-2) auto 0; font-size:var(--evena-text-caption); color:var(--sub); } #beta #btGauge.off { visibility:hidden; }
#beta #btGauge div { position:relative; height:14px; border-radius:999px; background:var(--line); overflow:hidden; } #beta #btGauge b { position:absolute; inset:0 auto 0 0; width:0; background:var(--evena-accent); } #beta #btGauge.ok b { background:var(--evena-primary); } #beta #btGauge i { position:absolute; left:70%; top:0; bottom:0; width:2px; background:var(--ink); }
#btSay { font-size:var(--evena-text-title) !important; font-weight:700; min-height:40px; margin:var(--evena-space-3) 0 0 !important; } #btHint { min-height:26px; font-weight:600; color:var(--evena-accent); }
#beta .btDots { display:flex; justify-content:center; gap:var(--evena-space-2); min-height:12px; } #beta .btDots i { width:12px; height:12px; border-radius:50%; border:2px solid var(--evena-primary); } #beta .btDots i.on { background:var(--evena-primary); }
#beta .btBar { height:6px; border-radius:999px; background:var(--line); overflow:hidden; margin:var(--evena-space-3) auto; } #btBarIn { height:100%; width:0; background:var(--evena-primary); }
#beta .btCtl { display:flex; gap:var(--evena-space-2); margin-top:var(--evena-space-2); } #beta .btCtl button { flex:1; } #btStop { color:var(--evena-danger); border-color:var(--evena-danger); font-weight:700; }
#beta .btCard { background:var(--card); border:1px solid var(--line); border-radius:var(--evena-radius-card); padding:var(--evena-space-4); margin:var(--evena-space-3) auto; }
#beta .btCard .btRes { font-size:var(--evena-text-body); font-weight:600; } #beta .btCard canvas { width:100%; border-radius:var(--evena-radius-button); display:block; }
#beta .btTwo { display:grid; grid-template-columns:1fr 1fr; gap:var(--evena-space-2); } #beta .btTwo figure { margin:0; } #beta .btTwo figcaption { font-size:var(--evena-text-caption); text-align:center; margin-top:var(--evena-space-1); }
#beta dl { margin:0; } #beta dl div { display:flex; justify-content:space-between; gap:var(--evena-space-3); padding:var(--evena-space-2) 0; border-bottom:1px solid var(--line); font-size:var(--evena-text-body-sm); } #beta dd { margin:0; font-weight:600; text-align:right; }`;
const HTML = `<div class="btTop"><b>움직임 검사 (베타)</b><button class="btn" id="btClose" aria-label="닫기">✕ 닫기</button></div>
<div id="btIntro"><span class="btTag">${TAG}</span><h1 id="btTitle">천천히 움직이면서 양쪽을 비교해요</h1><ol class="btHow" id="btHow"><li>휴대폰을 눈높이에 세워 두세요. 손에 들면 잘 안 재져요.</li><li>창문은 등지지 말고 마주 봐요. 안경은 벗고 앞머리는 넘겨 고정해요.</li><li>"힘을 빼요"에서는 힘을 다 빼고, 움직이라고 할 때만 움직여요. 음성이 알려 줘요.</li><li>동작마다 그림으로 보여 드리고, 연습 1번 뒤에 3번 재요. 모두 4분쯤 걸려요.</li></ol><button class="btn" id="btSound" type="button">소리 들어 보기</button><p id="btSoundMsg" role="status"></p><p>영상은 저장하거나 보내지 않아요.</p><div id="btQ"></div><details id="btTrial" hidden><summary>시험 설정 (개발용)</summary><fieldset><legend>누구의 기록인가요? (이름 대신 번호)</legend><div class="btOpts" data-set="who"></div></fieldset><fieldset><legend>어떻게 움직이나요?</legend><div class="btOpts" data-set="task"></div></fieldset><fieldset><legend>얼마나 세게 움직이나요?</legend><div class="btOpts" data-set="force"></div></fieldset><fieldset><legend>앞 검사 뒤에 자세를 다시 잡았나요?</legend><div class="btOpts" data-set="reset"></div></fieldset><fieldset><legend>앞머리를 넘기고 안경을 벗었나요?</legend><div class="btOpts" data-set="hair"></div></fieldset><p id="btTrialMsg" role="alert"></p></details><p class="btWarn" id="btPain" role="status" hidden>아프면 바로 멈춰주세요</p><button class="btn pri big" id="btGo">검사 시작</button><div id="btPast"></div></div>
<div id="btRun" hidden><div class="btBar"><div id="btBarIn"></div></div><div class="btLabel" id="btLabel"></div><div class="btMir" id="btMir"><video id="btCam" autoplay playsinline muted></video><canvas id="btOv"></canvas><div id="btFig" hidden></div><div id="btCount" hidden></div></div><div id="btGauge" class="off"><div><b></b><i></i></div>선을 넘으면 충분해요</div><p id="btSay" aria-live="polite"></p><p id="btHint" role="status"></p><div class="btDots" id="btDots"></div><div class="btCtl"><button class="btn" id="btSkip">이 동작 건너뛰기</button><button class="btn" id="btStop">아프거나 어지러우면 멈추기</button></div></div>
<div id="btDone" hidden></div>`;
// 동작마다: 시범 그림(힘 뺀 얼굴 ↔ 동작)과 하는 법. 한쪽을 견주는 말은 하지 않는다
const DEMO = {
  browUp: { fig: { brow: { L: -7, R: -7 }, arrow: [{ side: 'L', at: 'forehead', dir: 'up' }, { side: 'R', at: 'forehead', dir: 'up' }] }, how: '이마에 주름이 생길 만큼 눈썹을 올려요. 고개는 그대로 둬요.' },
  eyeSoft: { fig: { eyes: 'closed' }, how: '힘주지 말고 살며시 감아요. 삐 소리가 다시 나면 떠요.' },
  grin: { fig: { mouth: { shape: 'smile', L: -6, R: -6 } }, how: '이가 보일 만큼 활짝 웃어요. 고개는 그대로 둬요.' },
  pucker: { fig: { mouth: { shape: 'o' } }, how: '"우" 하듯이 입술을 앞으로 내밀어요.' },
  open: { fig: { mouth: { shape: 'open' }, chinLine: true }, how: '아프지 않은 만큼만 입을 천천히 벌려요.' },
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 한쪽만 움직이기 시험(개발용)에서 시키는 말
const UNI = { browUp: s => `${s} 눈썹만 천천히 올려요`, eyeSoft: s => `${s} 눈만 살며시 감아요`, grin: s => `${s} 입꼬리만 천천히 올려요` };

// 얼굴 점 + 얼굴 너비(양 볼 끝, 거리 변화를 볼 때 홍채 대신 쓰는 자)
const feat = (r, w, h) => ({ ...featuresOf(r.face, w, h, r.matrix), facePx: Math.hypot((r.face[234].x - r.face[454].x) * w, (r.face[234].y - r.face[454].y) * h) });
// 못 잰 까닭(측정 rep.why) → 다시 할 때의 요령
const WHY = { small: '움직임이 작았어요. 조금 더 크게, 천천히 움직여 주세요.', dist: '카메라와 거리가 바뀌었어요. 휴대폰을 세워 두고 몸을 앞뒤로 움직이지 마세요.', rest: '동작 사이에 얼굴이 계속 움직였어요. "힘을 빼요"가 나오면 힘을 다 빼고 가만히 있어 주세요.', excluded: '고개가 움직였거나 눈을 자주 깜빡였어요. 얼굴만 움직여 주세요.', timing: '휴대폰이 바빠서 장면이 고르지 않았어요. 다른 앱을 닫고 다시 해 주세요.', few: '얼굴이 잘 안 잡혔어요. 밝은 곳에서 정면을 봐 주세요.', base: '밝은 곳에서, 휴대폰을 고정하고, 얼굴이 화면 가운데 오게 해 주세요.' };
const LOW = { flip: '두 번 잰 값이 서로 달랐어요. 참고로만 봐 주세요.', dist: '카메라와 거리가 조금 달라졌을 수 있어요. 참고로만 봐 주세요.' };

// opts: { store, now() → 'YYYY-MM-DD HH:MM', sim: 카메라 대신 예시, fast: 기다림 없이(점검용), simOver: 예시 움직임, dev: 기록 복사 단추 }
export function createBeta({ store, now, sim = false, fast = false, simOver = {}, dev = false, condCheck: needCond = true }) {
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  const box = document.createElement('div'); box.id = 'beta'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '움직임 검사 (베타)'); box.innerHTML = HTML; document.body.append(box);
  const el = id => document.getElementById(id);
  let stream = null, actx = null, camFps = 0, trial = { who: '', task: '', force: '', reset: '', hair: '' }, cond = null, gate = null /* 자리 확인 중일 때만: 통과 못 하고 끝나도 기록을 남긴다 */, run = 0, cur = null /* 시작한 세션의 끝난 단계들 · null = 시작 전 */, skip = false, stop = false, ans = {}, pool = [], used = 0, lastFrame = -1, ts = 0, photos = {}, head = {}, record = null, back = null;

  const speak = txt => { if (fast || !('speechSynthesis' in window)) return; if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); const s = new SpeechSynthesisUtterance(txt); s.lang = 'ko-KR'; window.__utt = s; speechSynthesis.speak(s); };
  // 아이폰은 무음 모드에서 웹 소리를 끈다(12/22 사장님: 삐 소리 안 남). 눈을 감고 끝 신호를 들어야 하므로 재생용 소리로 바꾼다(사파리 16.4+, WebKit 버그 237322). 닫으면 되돌린다
  const openAudio = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); return actx.resume?.(); } catch {} };
  const beep = async (hz = 880) => {
    el('btMir').animate?.([{ boxShadow: '0 0 0 6px var(--evena-accent)' }, { boxShadow: '0 0 0 6px transparent' }], 500); // 소리를 못 들어도 보이게
    try { if (actx.state !== 'running') await openAudio(); const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.setValueAtTime(0.5, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.4); } catch {}
  };
  const say = (txt, voice = true) => { el('btSay').textContent = txt; if (voice) speak(txt); };
  const hint = txt => { if (el('btHint').textContent !== txt) el('btHint').textContent = txt; };
  const show = id => { for (const s of ['btIntro', 'btRun', 'btDone']) el(s).hidden = s !== id; box.scrollTop = 0; };
  // 시범 그림: big = 거울을 덮고 움직임을 보여 줌, sm = 구석에 작게, '' = 감춤
  const fig = (id, mode) => { const f = el('btFig'), d = !trial.task && DEMO[id]; f.hidden = !d || !mode; if (f.hidden) return; f.className = mode === 'sm' ? 'sm' : ''; f.innerHTML = (mode === 'sm' ? '' : figSVG({})) + figSVG(d.fig); };
  const count = n => { const c = el('btCount'), t = n > 0 ? String(n) : ''; c.hidden = !t; if (c.textContent !== t) c.textContent = t; };
  // 움직인 크기 막대: 양쪽을 합친 크기 하나만(좌우를 견주지 않는다). g = 1이면 목표
  const gauge = g => { const b = el('btGauge'); b.className = g == null ? 'off' : g >= 1 ? 'ok' : ''; b.querySelector('b').style.width = `${Math.min(100, 70 * (g || 0))}%`; };
  const stopCam = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };

  function drawQ() {
    el('btQ').innerHTML = QUESTIONS.map(q => `<fieldset><legend>${q.q}</legend><div class="btOpts">${q.a.map((t, i) => `<button type="button" data-q="${q.id}" data-i="${i}" aria-pressed="${ans[q.id] === i}">${t}</button>`).join('')}</div></fieldset>`).join('');
    el('btPain').hidden = ans.feel !== 2;
  }
  el('btQ').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; const i = +b.dataset.i, q = b.dataset.q; ans[q] = ans[q] === i ? undefined : i; drawQ(); el('btQ').querySelector(`[data-q="${q}"][data-i="${i}"]`).focus(); };

  const SETS = { who: [['', '시험 아님'], [TC.pilot, '시범(안 셈)'], ...[1, 2, 3, 4, 5].map(n => [`P${n}`, `${n}번`])], task: [['', '평소대로'], ['L', '왼쪽만'], ['R', '오른쪽만']], force: [['', '보통'], ['W', '약하게'], ['S', '세게']], reset: [['', '안 적음'], ['Y', '일어났다 다시 앉았어요'], ['N', '그대로예요']], hair: [['', '아직이에요'], ['Y', '넘겼고 안경도 벗었어요']] };
  const drawTrial = () => { for (const k in SETS) el('btTrial').querySelector(`[data-set=${k}]`).innerHTML = SETS[k].map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${trial[k] === v}">${t}</button>`).join(''); };
  el('btTrial').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { trial = { ...trial, [b.dataset.k]: b.dataset.v }; drawTrial(); if (el('btTrialMsg')) el('btTrialMsg').textContent = ''; } };
  if (dev) { el('btTrial').hidden = false; drawTrial(); }
  const save = rec => { if (sim) return; let list = []; try { list = JSON.parse(store.getItem(BETA_KEY)) || []; } catch {} try { store.setItem(BETA_KEY, JSON.stringify([...(Array.isArray(list) ? list : []), rec].slice(dev ? -300 : -30))); } catch (e) { console.warn('베타 기록 저장 실패', e); } };
  const recOf = (steps, extra) => makeRecord(steps, { id: Math.random().toString(36).slice(2, 10), at: now(), device: /Mobi|Android|iPhone/.test(navigator.userAgent) ? 'mobile' : 'desktop', trial: trial.who ? { ...trial } : null, cond, ...extra });

  // 자세 답은 검사마다 새로 고르게 비운다
  const clearReset = () => { trial = { ...trial, reset: '', hair: '' }; if (dev) drawTrial(); };
  // 시험 주소(?beta=1&who=T)로 열면 누구인지가 이미 정해져 있고, 답할 것(자세·앞머리)만 보인다. 12/22 시범에서 접힌 설정을 못 보고 시험 아닌 채로 돌아갔다
  let flow = '';
  const mine = () => past().filter(r => r?.trial?.who === flow), full = () => mine().filter(r => !r.before && !r.aborted && !r.stopped);
  const nameOf = who => (who === TC.pilot ? '시범' : `${who.slice(1)}번 시험`);
  function drawFlow() {
    if (!flow) return; const n = full().length, need = !!firstCond(past(), flow), box = el('btTrial');
    el('btPast').innerHTML = mine().length ? `<h2 style="margin-top:var(--evena-space-6)">지난 기록</h2>${reportCard()}` : '';
    el('btTitle').textContent = `${nameOf(flow)} ${n + 1}번째`; el('btQ').hidden = true; box.open = true; box.querySelector('summary').hidden = true;
    for (const k of ['who', 'task', 'force', 'reset']) box.querySelector(`[data-set=${k}]`).closest('fieldset').hidden = k !== 'reset' || !need;
  }
  const WHY1 = { rest: '힘을 덜 뺌', few: '장면 부족', small: '움직임 작음', dist: '거리 바뀜', excluded: '고개·깜빡임', timing: '장면 불규칙' };
  // 시험 결과 숫자: 다른 화면을 열지 않고 이 화면을 캡처해 보낼 수 있게
  function reportCard() {
    if (!flow) return ''; const L = mine(), f = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '–');
    return L.slice(-2).map((r, i) => { const g = r.cond?.gate, tried = r.steps.filter(s => !['skip', 'stop'].includes(s.state)), bad = tried.filter(s => !['diff', 'same', 'photo'].includes(s.state)), fps = r.steps.flatMap(s => s.reps.map(x => x.fps)).filter(x => x > 0).sort((a, b) => a - b);
      const rows = [['자리 확인', g ? `${g.sec}초${r.before ? ' · 통과 못 함' : ''} · 막힘 ${g.blocks}번` : '–'], ['막힌 이유', g && Object.keys(g.keys).length ? Object.entries(g.keys).map(([k, n]) => `${GATE_KO[k] || k} ${n}번 ${g.secs[k] ?? 0}초`).join(', ') : '없음'], ['높이 · 거리 흔들림', `${f(r.cond?.pitchSD)}° · ${f(r.cond?.sizeSD)}%`],
        ['잰 동작', tried.length ? `${tried.length - bad.length}/${tried.length}` : '–'], ['못 잰 까닭', bad.length ? bad.map(s => `${STEPS.find(q => q.id === s.id).name}(${s.state === 'unsure' ? '할 때마다 다름' : [...new Set(s.reps.filter(x => !x.ok).map(x => WHY1[x.why] || x.why))].join('·') || '–'})`).join(', ') : '없음'], ['다시 한 횟수', String(r.steps.reduce((a, s) => a + s.reps.filter(x => !x.ok).length, 0))], ['1초 장면 수', fps.length ? f(fps[fps.length >> 1], 0) : '–']];
      return `<section class="btCard"><h2>${nameOf(flow)} ${Math.max(0, L.length - 2) + i + 1}번째 기록</h2><dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></section>${repCard(r)}`; }).join('');
  }
  // 회차별 숫자(시험용): 왼쪽/오른쪽 움직인 크기 · 원본과 반전의 균형 차이 · 거리 변화. 판정하지 않고 그대로 보여 준다
  function repCard(r) {
    const f = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : '–'), L = r.steps.filter(s => s.reps.length); if (!L.length) return '';
    const one = (s, x) => (!x.ok ? `X ${WHY1[x.why] || x.why}` : `${s.id === 'open' ? `옆으로 ${f(x.dev, 1)} (최대 ${f(x.devMax, 1)})` : `${f(x.L, 1)} / ${f(x.R, 1)}`} · 차이 ${f(x.flipGap, 2)} · 거리 ${f(x.dist?.change * 100, 1)}%`);
    return `<section class="btCard"><h2>회차별 숫자</h2><p>왼쪽 / 오른쪽 움직인 크기예요. 시험용이라 판정이 아니에요.</p><dl>${L.map(s => `<div><dt>${STEPS.find(q => q.id === s.id).name}</dt><dd>${s.reps.map(x => esc(one(s, x))).join('<br>')}</dd></div>`).join('')}</dl></section>`;
  }
  // 자리 확인에서 끝났을 때의 화면
  function gateEnd(title, msg) {
    el('btDone').innerHTML = `<span class="btTag">${TAG}</span><h1>${title}</h1><p>${msg}</p>${reportCard()}<button class="btn pri big" id="btAgain">다시 하기</button>`;
    show('btDone'); el('btAgain').onclick = () => (flow ? (show('btIntro'), drawFlow()) : go()); speak(title);
  }
  function open(o) { back = document.activeElement; ans = {}; if (dev && o?.who && SETS.who.some(([v]) => v === o.who)) { flow = o.who; trial = { who: flow, task: '', force: '', reset: '', hair: '' }; drawTrial(); } drawQ(); drawFlow(); show('btIntro'); box.hidden = false; document.body.classList.add('playing'); el('btClose').focus(); }
  function close() { if (gate) saveGate(); if (cur) { save(recOf(cur, { aborted: true })); clearReset(); } cur = null; run++; stopCam(); if ('speechSynthesis' in window) speechSynthesis.cancel(); photos = {}; head = {}; pool = []; try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch {} box.hidden = true; document.body.classList.remove('playing'); back?.focus?.(); }

  // 지금까지 나온 카메라 장면 수. 실시간 영상의 currentTime은 장면과 상관없이 흐르므로 쓰지 않는다(같은 장면을 두 번 세어 fps가 부풀었다)
  // 아이폰은 카메라 영상에서 이 수가 늘 0이라 한 장면도 못 읽었다(2026-12-22 사장님 녹화, WebKit 버그 205977·310007).
  // 그때는 화면을 64×64로 줄여 앞 장면과 그림이 같은지 직접 본다. requestVideoFrameCallback은 화면이 가려지면 멈추거나 수가 부풀어 쓰지 않는다. 실제 카메라는 가만히 있어도 잡티 때문에 장면마다 다르다
  let sig = null, seq = 0; const tiny = document.createElement('canvas'); tiny.width = tiny.height = 64; const tg = tiny.getContext('2d', { willReadFrequently: true });
  const frameNo = v => {
    const q = v.getVideoPlaybackQuality?.().totalVideoFrames; if (q > 0) return `q${q}`;
    tg.drawImage(v, 0, 0, 64, 64); const d = new Uint32Array(tg.getImageData(0, 0, 64, 64).data.buffer);
    if (!sig || d.some((x, i) => x !== sig[i])) { sig = d; seq++; }
    return `p${seq}`;
  };
  // 새 카메라 장면 하나. 같은 장면을 두 번 세지 않는다(실제 fps를 적기 위해)
  async function grab() {
    let no; const v = el('btCam'); if (v.readyState < 2 || (no = frameNo(v)) === lastFrame) return null;
    lastFrame = no; const at = performance.now(), w = v.videoWidth, h = v.videoHeight, c = pool.pop() || document.createElement('canvas');
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.getContext('2d').drawImage(v, 0, 0);
    ts = Math.max(ts + 1, at); const r = await detectVideo(c, ts);
    return r ? { at, c, lm: r.face, pose: r.pose, lids: [r.shapes?.eyeBlinkLeft ?? 0, r.shapes?.eyeBlinkRight ?? 0], blink: Math.max(r.shapes?.eyeBlinkLeft ?? 0, r.shapes?.eyeBlinkRight ?? 0), f: feat(r, w, h) } : { at, c, lm: null, pose: null, blink: 0, f: null };
  }
  const halted = my => my !== run || skip || stop;
  // sec초 동안 장면을 받아 cb에 넘긴다. 멈춤·건너뛰기면 false
  async function phase(my, sec, cb, keep = false) {
    const t0 = performance.now();
    for (;;) {
      if (halted(my)) return false;
      const e = (performance.now() - t0) / 1000; if (e >= sec) return true;
      const x = await grab(); if (halted(my)) return false;
      if (x) { const end = cb?.(x, (x.at - t0) / 1000); if (!keep) pool.push(x.c); if (end === true) return true; hint(x.f ? cb?.hint?.(x) ?? '' : '얼굴이 화면 안에 오게 해 주세요'); }
      await wait(x ? 0 : 4);
    }
  }

  // 고른 장면을 원본과 좌우 반전으로 다시 잰다
  async function twice(x) {
    const a = await detect(x.c), b = await detect(flipped(x.c)); await wait(0); if (!a || !b) return null;
    const w = x.c.width, h = x.c.height, fa = feat(a, w, h), fb = feat(b, w, h);
    return { fa, fb };
  }
  // 크기 기준 S(힘 뺀 얼굴에서 잰 값)를 고정해 네 가지로 계산: 평균 p, 안쪽 끝 기준 q, 원본만 a, 반전만 b
  const four = (x, S) => { const fa = { ...x.fa, ...S }, fb = { ...x.fb, ...S }; return { p: twoWay(fa, fb), q: twoWay(fa, fb, 'canthPx'), a: norm(fa), b: norm(unflip(fb)) }; };
  async function measureRep(id, frames) {
    const { rest, peak, path, ...p } = pickPeak(id, frames, !!trial.task, camFps); p.cam = camFps; if (!p.ok) return p; p.subGap = subsetGap(id, rest, peak);
    if (sim) return { ...p, ...repValue(id, rest.map(x => norm(x.f)), peak.map(x => norm(x.f)), p.devMax), used: peak.length };
    const R = [], P = []; for (const x of pickEven(rest, BT.restN)) R.push(await twice(x)); for (const x of pickEven(peak, BT.peakN)) P.push(await twice(x));
    const r0 = R.filter(Boolean), k0 = P.filter(Boolean); if (r0.length < 2 || k0.length < 3) return { ...p, ok: false, why: 'few' };
    const fs = L => L.flatMap(x => [x.fa, x.fb]), S = scaleOf(fs(r0)), mid = (L, key) => fs(L).reduce((a, f) => a + f[key], 0) / (2 * L.length), r = r0.map(x => four(x, S)), k = k0.map(x => four(x, S));
    p.times = [...pickEven(rest, BT.restN), ...pickEven(peak, BT.peakN)].map(x => x.t); p.zoom = mid(k0, 'outerPx') / mid(r0, 'outerPx'); p.zoomIris = mid(k0, 'irisPx') / mid(r0, 'irisPx'); p.zoomFace = mid(k0, 'facePx') / mid(r0, 'facePx');
    p.dist = distOf(id, rest, { iris: p.zoomIris, face: p.zoomFace }); if (p.dist.redo) return { ...p, ok: false, why: 'dist' };
    if (path) { const Q = []; for (const x of pickEven(path, BT.pathN)) Q.push(await twice(x)); const q = Q.filter(Boolean).map(x => four(x, S).p); if (q.length >= 3) p.devMax = jawPath(medPts(r.map(x => x.p)), q); } // 가는 길도 원본·반전 평균으로(한쪽만 재면 약 1.3% 치우침)
    const val = key => repValue(id, r.map(x => x[key]), k.map(x => x[key]), key === 'p' ? p.devMax : 0, !!trial.task), m = val('p'), A = val('a'), B = val('b');
    if (m.ok) { // 결과 화면용 한 장(메모리에만)
      const x = peak[peak.length >> 1], img = document.createElement('canvas'); img.width = x.c.width; img.height = x.c.height; img.getContext('2d').drawImage(x.c, 0, 0);
      photos[id] = { img, lm: x.lm, w: img.width, h: img.height, t: x.t, pxPerMM: x.f.outerPx / 100, frames: frames.filter(y => y.f).map(y => ({ t: y.t, phase: y.t < 0 ? 'rest' : 'act', pts: norm(y.f) })), row: { L: m.L, R: m.R } };
    }
    return { ...p, ...m, why: m.ok ? '' : 'small', alt: val('q'), flipGap: 'T' in m ? Math.abs(A.dev - B.dev) : Math.abs(A.bal - B.bal), used: k.length };
  }
  async function oneRep(my, s, n, practice = false) {
    const frames = [];
    if (sim) {
      const list = simulate({ [s.id]: simOver[s.id] || {} }, { fps: 20, noise: 0.05, seed: 7 + n })[s.id].filter(x => x.t >= -BT.restSec && x.t <= BT.actSec);
      for (const x of list) frames.push({ t: x.t, pose: { yaw: 0, pitch: 0, roll: 0 }, blink: 0, f: { pts: x.pts, outerPx: 85, canthPx: 32 } });
      for (const [ph, txt, sec] of [['rest', '힘을 빼요', BT.restSec], ['act', s.say, BT.actSec]]) { el('btRun').dataset.phase = ph; say(txt, ph === 'act'); if (!fast) await wait(sec * 1000); if (halted(my)) return null; }
      return measureRep(s.id, frames);
    }
    const done = ok => { pool.push(...frames.map(x => x.c)); return ok; };
    el('btRun').dataset.phase = 'rest'; say('힘을 빼요', false);
    let ref = null, top = 0; // 크기 막대: 힘 뺀 얼굴과 비교한 크기 ÷ 목표
    const amount = x => { if (!ref || !x.f) return 0; const m = PRIM[s.id](ref.r, norm({ ...x.f, ...ref.S })), v = 'T' in m ? Math.abs(m.T) : Math.abs(m.L) + Math.abs(m.R); return v / (s.min * BT.goal * ('T' in m || trial.task ? 1 : 2)); };
    const track = rest => Object.assign((x, e) => { frames.push({ ...x, t: e }); x.e = e; if (!rest) { x.g = amount(x); if (x.g > top) top = x.g; gauge(x.g); count(Math.ceil(BT.actSec - e)); } if (rest) while (frames[0].t < e - 1.2) pool.push(frames.shift().c); if (x.lm) drawTrack(el('btOv'), x.lm, x.c.width, x.c.height, s.id); x.late = rest && e > BT.restSec + 1; return rest && e >= BT.restSec && restReady(s.id, frames); }, { hint: x => (x.pose && (Math.abs(x.pose.yaw) > 10 || Math.abs(x.pose.roll) > 10) ? '고개를 정면으로 바르게 해 주세요' : x.late ? '얼굴 힘을 다 빼고 가만히 있어요' : rest ? '그대로 가만히' : x.g >= 1 ? '좋아요, 그대로 있어요' : x.e > 1.8 && top < 1 && s.id !== 'open' ? '조금 더 크게 해요' : '') });
    if (!await phase(my, BT.restMax, track(true), true)) return done(null);
    const still = frames.filter(x => x.f).slice(-20); if (still.length) { const S = scaleOf(still.map(x => x.f)); ref = { S, r: medPts(still.map(x => norm({ ...x.f, ...S }))) }; }
    // 힘 뺀 장면의 시각은 동작 시작(0초)보다 앞이어야 한다
    if (frames.length) { const end = frames[frames.length - 1].t; for (const x of frames) x.t += -0.001 - end; }
    el('btRun').dataset.phase = 'act'; hint(''); beep(); say((trial.force ? (trial.force === 'W' ? '약하게, ' : '세게, ') : '') + (trial.task ? UNI[s.id](trial.task === 'L' ? '왼쪽' : '오른쪽') : s.say)); navigator.vibrate?.(40);
    if (!await phase(my, BT.actSec, track(false), true)) return done(null);
    el('btRun').dataset.phase = 'check'; beep(520); count(0); gauge(null); say(s.id === 'eyeSoft' ? '이제 눈을 떠요' : '이제 힘을 빼요'); hint('');
    if (practice) return done({ practice: true, big: top >= 1 });
    const r = await measureRep(s.id, frames); return done(halted(my) ? null : r);
  }
  const dots = n => { el('btDots').innerHTML = Array.from({ length: BT.reps }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); };

  async function moveStep(my, s) {
    const reps = []; let good = 0; dots(0);
    const label = el('btLabel').textContent, now = t => { el('btLabel').textContent = `${label} · ${t}`; };
    el('btRun').dataset.phase = 'guide'; count(0); gauge(null); fig(s.id, 'big'); el('btSay').textContent = trial.task ? `다음은 ${s.name}` : s.say; const how = trial.task ? '' : DEMO[s.id].how; speak(`다음은 ${s.name}. ${how}`); if (!sim) hint(how);
    const guide = Object.assign(() => {}, { hint: () => how }); if (!fast && !(sim ? (await wait(BT.prepSec * 1000), !halted(my)) : await phase(my, BT.prepSec, guide))) return reps;
    fig(s.id, 'sm');
    if (!sim) for (let k = 0; k < BT.practice; k++) {
      now('연습'); const r = await oneRep(my, s, 0, true); if (!r) return reps;
      await wait(900); say(r.big ? '잘했어요. 이제 3번 잴게요' : s.id === 'open' ? '좋아요. 이제 3번 잴게요' : '조금 더 크게 해요. 이제 3번 잴게요'); await wait(2200); if (halted(my)) return reps;
    }
    for (let n = 0; good < BT.reps && n < BT.reps + BT.extra; n++) {
      now(`재기 ${good + 1}/${BT.reps}`); const r = await oneRep(my, s, n); if (!r) break;
      reps.push(r); if (r.ok) { dots(++good); if (!sim) { say(good < BT.reps ? '쟀어요' : `${s.name} 끝났어요`, false); await wait(700); } } else if (n < BT.reps + BT.extra - 1) { say(r.why === 'small' ? '힘을 빼요. 다음에는 조금 더 크게 해요' : r.why === 'dist' ? '힘을 빼요. 카메라와 거리는 그대로 두세요' : '힘을 빼고 기다려요. 한 번 더 할게요'); if (!fast) await wait(1400); }
    }
    return reps;
  }
  // 고개: 좌우 25° 근처 사진만 고른다. 숫자 없음. 방향은 코가 눈 가운데에서 간 쪽으로 정한다
  async function headStep(my) {
    const best = { L: Infinity, R: Infinity }; dots(0); if (sim) return;
    for (let n = 0; n < BT.reps && !(head.L && head.R); n++) {
      for (const [side, txt] of [['L', '왼쪽으로 조금만 천천히 돌려요'], ['', '정면을 봐주세요'], ['R', '오른쪽으로 조금만 천천히 돌려요'], ['', '정면을 봐주세요']]) {
        if (side && head[side]) continue;
        say(txt); el('btRun').dataset.phase = 'turn' + side; el('btOv').getContext('2d').clearRect(0, 0, 9999, 9999);
        const cb = Object.assign(x => {
          if (!x.lm || !x.pose) return; const m = x.lm, to = m[1].x > (m[33].x + m[263].x) / 2 ? 'L' : 'R'; x.deg = Math.abs(x.pose.yaw); if (side !== to || x.blink > BT.blink) return;
          const sc = headScore(to === 'L' ? x.deg : -x.deg, side); if (sc >= best[side]) return best[side] < Infinity; best[side] = sc;
          const img = head[side]?.img || document.createElement('canvas'); img.width = x.c.width; img.height = x.c.height; img.getContext('2d').drawImage(x.c, 0, 0); head[side] = { img, lm: m, w: img.width, h: img.height };
        }, { hint: x => (side && x.deg > BT.headTurn + BT.headTol ? '조금만 되돌려요' : side && best[side] < Infinity ? '좋아요' : '') });
        if (!await phase(my, side ? BT.headSec * 2 : BT.headSec / 2, cb)) return;
      }
      dots(head.L && head.R ? BT.reps : n + 1);
    }
  }

  function past() { try { return JSON.parse(store.getItem(BETA_KEY)) || []; } catch { return []; } }
  // 사람 시험이면 시작 전에: 첫 세션 뒤로는 자세를 다시 잡았어야 하고, 앞머리·안경은 늘 확인한다
  function trialBlock() {
    if (!dev || !trial.who || sim) return '';
    if (firstCond(past(), trial.who) && trial.reset !== 'Y') return '첫 검사 뒤로는 일어났다 다시 앉은 뒤에 해 주세요. 그대로면 오차를 잴 수 없어요.';
    if (trial.hair !== 'Y') return '앞머리를 넘기고 안경을 벗은 뒤에 골라 주세요.';
    return '';
  }
  // 첫 세션과 같은 거리·높이·밝기인지 1초 넘게 맞으면 그 값을 남기고 시작한다. 첫 세션이면 정면 사진과 같은 기본 조건만 본다
  function saveGate(why = 'gate') { save(recOf([], { before: why, cond: { gate } })); gate = null; clearReset(); }
  async function condStep(my) {
    const first = firstCond(past(), trial.who), ok = [], t0 = performance.now(), keys = {}, secs = {}; let since = null, blocks = 0, was = null, prev = t0, seen = t0;
    gate = { sec: 0, blocks: 0, keys, secs };
    const miss = ks => { if (was !== false) { blocks++; for (const k of ks) keys[k] = (keys[k] || 0) + 1; } const t = performance.now(); for (const k of ks) secs[k] = Math.round(((secs[k] || 0) + (t - prev) / 1000) * 10) / 10; was = false; gate.blocks = blocks; since = null; ok.length = 0; };
    say(first ? '첫 검사 때와 같은 자리인지 확인할게요' : '자리와 조명을 확인할게요');
    for (;;) {
      if (halted(my)) return null;
      const x = await grab(); if (halted(my)) return null; if (!x) { if ((performance.now() - seen) / 1000 > TC.noFrameSec) return 'frames'; await wait(4); continue; }
      seen = performance.now(); pool.push(x.c); // 읽기가 끝나면 같은 판을 다시 쓴다
      gate.sec = Math.round((x.at - t0) / 1000);
      if (trial.who === TC.pilot && gate.sec >= TC.pilotMaxSec) return 'late';
      if (!x.lm) { miss(['face']); prev = performance.now(); hint('얼굴이 화면 안에 오게 해 주세요'); continue; }
      const w = x.c.width, h = x.c.height, f = readFrame(x.lm, x.pose, w, h, lightOf(x.c.getContext('2d'), x.lm, w, h), null), j = condCheck(f, first);
      hint(j.text); if (!j.ok) { miss(j.keys); prev = performance.now(); continue; }
      prev = performance.now();
      was = true; since ??= x.at; ok.push(f); if ((x.at - since) / 1000 >= TC.holdSec && ok.length >= TC.minFrames) { const g = gate; gate = null; return { ...condOf(ok), gate: g }; }
    }
  }
  async function go() {
    const why = trialBlock(); if (el('btTrialMsg')) el('btTrialMsg').textContent = why; if (why) { el('btTrial').open = true; return; }
    cond = null; const my = ++run; stop = skip = false; photos = {}; head = {}; record = null; lastFrame = -1;
    speak('검사를 시작할게요. 얼굴 힘을 빼세요.'); openAudio();
    show('btRun'); el('btRun').dataset.id = el('btRun').dataset.phase = ''; el('btLabel').textContent = ''; dots(0); hint(''); fig('', ''); count(0); gauge(null); el('btBarIn').style.width = '0'; say('준비하고 있어요', false); el('btMir').hidden = sim;
    if (sim) hint('시연: 카메라 대신 예시 움직임으로 보여 줘요');
    else {
      let s; try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false }); }
      catch { if (my === run) save(recOf([], { before: 'camera' })), say('카메라를 켤 수 없어요. 브라우저에서 카메라를 허용해 주세요.', false); return; }
      if (my !== run) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; camFps = s.getVideoTracks()[0]?.getSettings?.().frameRate || 0; el('btCam').srcObject = s; await el('btCam').play().catch(() => {}); openAudio(); // 카메라를 켜면 소리 설정이 바뀔 수 있어 다시
      try { await loadFaceVideo(); await loadFace(); } catch { if (my === run) { stopCam(); save(recOf([], { before: 'load' })); say('얼굴 분석 파일을 받지 못했어요. 인터넷을 확인하고 다시 해 주세요.', false); } return; }
      if (needCond) { el('btRun').dataset.phase = 'cond'; const c = await condStep(my); if (my !== run) return;
        if (!c && skip && !(dev && trial.who)) { gate = null; skip = false; } // 시험이 아니면 건너뛰고 시작할 수 있다
        else if (typeof c !== 'object' || !c) { saveGate(c === 'frames' ? 'frames' : 'gate'); stopCam(); hint(''); c === 'frames' ? gateEnd('카메라 화면을 읽지 못했어요', flow ? '이 화면을 캡처해서 보내 주세요.' : '브라우저를 닫았다가 다시 열어 주세요.') : c ? gateEnd('2분 안에 자리를 맞추지 못했어요', '여기까지 기록했어요. 이 화면을 캡처해서 보내 주세요.') : gateEnd('검사를 멈췄어요', '아직 동작은 시작하지 않았어요.'); return; }
        else cond = c; }
    }
    fig('', ''); count(0); gauge(null);
    const steps = cur = [], LIST = sim ? STEPS : trial.task ? STEPS.filter(s => UNI[s.id]) : dev && trial.who ? STEPS.filter(s => s.id !== 'head') : STEPS;
    for (let i = 0; i < LIST.length && my === run && !stop; i++) {
      const s = LIST[i]; skip = false; fig('', ''); count(0); gauge(null); el('btRun').dataset.id = s.id; el('btLabel').textContent = `${i + 1}/${LIST.length} · ${s.name}`; el('btBarIn').style.width = `${100 * i / LIST.length}%`;
      const reps = s.id === 'head' ? (await headStep(my), []) : await moveStep(my, s); if (my !== run) return;
      const result = stop ? { state: 'stop' } : skip ? { state: 'skip' } : s.id === 'head' ? { state: head.L && head.R ? 'photo' : 'fail' } : combineReps(s.id, reps);
      steps.push({ id: s.id, name: s.name, reps, result });
    }
    if (my === run) finish(steps);
  }
  function finish(steps) {
    stopCam(); pool = [];
    cur = null; record = recOf(steps, { stopped: stop }); save(record); clearReset();
    const card = s => {
      const c = s.result, num = numberOf(s.id, c), pic = photos[s.id] && ['diff', 'same'].includes(c.state);
      if (s.id === 'head' && c.state !== 'skip' && c.state !== 'stop') return `<section class="btCard"><h2>${s.name}</h2>${head.L && head.R ? `<div class="btTwo">${['L', 'R'].map(k => `<figure><canvas data-head="${k}" width="360" height="450" role="img" aria-label="${k === 'L' ? '왼쪽' : '오른쪽'}으로 돌린 얼굴 사진"></canvas><figcaption>${k === 'L' ? '왼쪽' : '오른쪽'}으로 돌렸을 때</figcaption></figure>`).join('')}</div><p>비슷한 각도의 사진이에요. 점수 없이 모습만 보여 드려요.</p>` : `<p class="btRes">${sim ? '시연에서는 사진이 없어요' : '이번에는 잘 못 쟀어요'}</p>`}</section>`;
      return `<section class="btCard"><h2>${s.name}</h2><p class="btRes">${c.state === 'stop' ? '중간에 멈췄어요' : esc(sayOf(s.id, c))}</p>${num ? `<p>움직인 크기가 ${num}예요. 3번의 가운데 값이에요.</p>` : ''}${c.low && ['diff', 'same'].includes(c.state) ? `<p>${LOW[c.lowWhy[0]]}</p>` : ''}${pic ? `<canvas data-mv="${s.id}" width="720" height="480" role="img" aria-label="${s.name} 움직임을 표시한 내 얼굴 사진"></canvas>` : ''}</section>`;
    };
    const wrote = QUESTIONS.filter(q => ans[q.id] != null);
    // 못 잰 동작은 카드를 늘어놓지 않고 요약 1장 + 이유 + 다시 해 보기로 묶는다(평가 12/18). 계산·기록은 그대로.
    const failed = steps.filter(s => s.id === 'head' ? !sim && s.result.state === 'fail' : !['diff', 'same', 'skip', 'stop'].includes(s.result.state));
    const whys = [...new Set(failed.flatMap(s => s.reps.map(r => r.why)).filter(w => WHY[w]))];
    // 시험 멈춤 기준(12/22, 시작 전에 정함): 시험 세션에서 잰 동작의 절반 이상을 못 재면 더 하지 않는다
    const tried = steps.filter(s => !['skip', 'stop'].includes(s.result.state)), halt = dev && trial.who && tried.length && failed.length * 2 >= tried.length;
    const haltCard = halt ? `<section class="btCard"><h2>시험 멈춤 기준에 걸렸어요</h2><p>동작 ${tried.length}개 중 ${failed.length}개를 못 쟀어요. 시험을 더 하지 말고, 이 화면을 아래 기록까지 보이게 캡처해서 보내 주세요. 기록은 지우지 않아요.</p></section>` : '';
    const sum = failed.length ? `<section class="btCard"><h2>${failed.length === steps.length ? '이번에는 잘 못 쟀어요' : `${failed.length}개 동작은 잘 못 쟀어요`}</h2>`
      + `<p>못 잰 동작: ${failed.map(s => esc(s.name)).join(', ')}</p><p>이렇게 하면 더 잘 재져요.</p><ul>${[...whys.map(w => WHY[w]), WHY.base].map(t => `<li>${t}</li>`).join('')}</ul>`
      + '<button class="btn" id="btAgain">다시 해 보기</button></section>' : '';
    // 모두 건너뛴 경우: 비교한 것이 없으니 제목을 바꾸고 다시 하기를 준다(재평가 12/18)
    const measured = steps.filter(s => !failed.includes(s) && ['diff', 'same'].includes(s.result.state));
    const allSkipped = !stop && !failed.length && !measured.length && !steps.some(s => s.id === 'head' && head.L && head.R);
    const skipCard = allSkipped ? '<section class="btCard"><h2>모든 동작을 건너뛰었어요</h2><p>비교한 동작이 없어요. 준비되면 다시 해 보세요.</p><button class="btn" id="btAgain">다시 해 보기</button></section>' : '';
    el('btDone').innerHTML = `<span class="btTag">${TAG}</span><h1>${stop ? '검사를 멈췄어요' : allSkipped ? '이번에는 건너뛰었어요' : failed.length === steps.length ? '이번에는 잘 못 쟀어요' : '움직임을 비교했어요'}</h1>${stop ? '<p>불편한 느낌이 계속되면 쉬고, 전문가와 상담해 주세요.</p>' : ''}`
      + (steps.some(s => s.result.strong) ? `<p class="btWarn">${esc(ALERT_NOTE)}</p>` : '') + haltCard + (flow ? `${halt ? '' : `<p>${flow === TC.pilot && full().length < 2 ? '잘했어요. 일어났다 다시 앉은 뒤 한 번 더 해요. 휴대폰은 그대로 두세요.' : flow === TC.pilot ? '시범이 끝났어요. 이 화면을 캡처해서 보내 주세요.' : `${full().length}번째까지 저장했어요.`}</p>`}${flow === TC.pilot && !halt && !stop && full().length < 2 ? '<button class="btn pri big" id="btNext">두 번째 시범 하기</button>' : ''}${reportCard()}` : '') + sum + skipCard + (allSkipped ? '' : steps.filter(s => !failed.includes(s)).map(card).join(''))
      + (wrote.length ? `<section class="btCard"><h2>내가 적은 것</h2><dl>${wrote.map(q => `<div><dt>${q.q}</dt><dd>${q.a[ans[q.id]]}</dd></div>`).join('')}</dl><p>결과 계산에는 쓰지 않았어요. 저장하지도 않아요.</p></section>` : '')
      + '<p>정면 사진 결과와 합치지 않아요. 얼굴 사진은 화면을 닫으면 사라져요. 이 결과는 의료 진단이 아니에요.</p>'
      + (dev ? '<button class="btn" id="btCopy">시험 기록 모두 복사 (개발용)</button>' : '') + (flow === TC.pilot && !halt && !stop && full().length < 2 ? '<button class="btn big" id="btEnd">마치기</button>' : '<button class="btn pri big" id="btEnd">마치기</button>');
    show('btDone'); el('btEnd').onclick = close; if (el('btNext')) el('btNext').onclick = () => { show('btIntro'); drawFlow(); }; if (el('btAgain')) el('btAgain').onclick = flow ? () => { show('btIntro'); drawFlow(); } : go;
    if (dev) el('btCopy').onclick = async e => { try { await navigator.clipboard.writeText(store.getItem(BETA_KEY) || JSON.stringify([record])); e.target.textContent = '복사했어요'; } catch { e.target.textContent = '복사가 안 돼요'; } };
    el('btDone').querySelectorAll('[data-mv]').forEach(cv => { const id = cv.dataset.mv, p = photos[id], c = steps.find(s => s.id === id).result; drawMotion(cv, p, id, p.frames, { ...p.row, plain: !numberOf(id, c) }); });
    el('btDone').querySelectorAll('[data-head]').forEach(cv => { const p = head[cv.dataset.head], F = frameFor(p.lm, p.w, p.h, cv.width, cv.height), g = cv.getContext('2d'); g.translate(cv.width / 2, cv.height / 2); g.scale(-F.s, F.s); g.drawImage(p.img, -F.cx, -F.cy, p.w, p.h); });
    speak(stop ? '검사를 멈췄어요.' : '끝났어요. 결과를 보여 드릴게요.');
    window.dispatchEvent(new CustomEvent('betadone', { detail: { steps, record } })); // 자동 시험용
  }
  el('btSound').onclick = async () => { await openAudio(); beep(); el('btSoundMsg').textContent = '삐 소리가 났나요? 안 들리면 휴대폰 옆 버튼으로 소리를 키우고 다시 눌러 보세요.'; };
  el('btClose').onclick = close; el('btGo').onclick = go; el('btSkip').onclick = () => { skip = true; }; el('btStop').onclick = () => { stop = true; };
  box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return { open, close };
}