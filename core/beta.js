// 움직임 검사(베타) 계산 — 화면과 분리. 설계와 조건: docs/motion-beta-plan.md, docs/decisions.md 「움직임 검사(베타) 승인과 조건 5개」
// 바로 앞 힘 뺀 얼굴과 비교한 변화만 잰다. 단위 = 눈 바깥쪽 끝 사이 거리를 100으로 본 비율(%). 모든 경계는 사람으로 확인하지 않은 시작값.
// 정면 3장 결과와 합치지 않는다. 종합 점수를 만들지 않는다. 늦은 시간(lag)은 기록만 하고 화면에 내보내지 않는다.
import { PRIM, processOf } from './motion.js';

export const BETA_VERSION = { app: '2026-12-22', model: 'mediapipe-face-landmarker/0.10.14', metric: 'beta-7', threshold: 'beta-7', scale: 'outer-canthus' };
export const BT = {
  prepSec: 5, practice: 1, goal: 1.2, // beta-6(12/22): 동작마다 시범 그림 5초 + 연습 1번(기록 안 함). 크기 막대의 목표 = 최소 크기의 1.2배
  restSec: 1.5, restMax: 6, actSec: 3.5, reps: 3, // beta-5(12/22): 힘 뺀 얼굴이 가만해질 때까지 1.5~6초 기다리고, 움직일 시간을 2.5 → 3.5초로(실제 녹화: 안내 뒤 1~1.5초에 시작, 끝난 뒤 1초쯤 더 유지)
  extra: 2, // 무효인 회는 다시 하되 단계마다 2번까지만
  restUse: 0.8,    // 힘 뺀 얼굴 = 동작 직전 0.8초
  winSec: 0.3, winMin: 5, // 최대 구간 0.3초, 쓸 장면 5개 이상
  headPitch: { browUp: 8, open: 20 }, // 위아래 각도만 넓힌 동작: 눈썹을 올리면 약 6°, 입을 벌리면 9~14° 바뀐 것으로 잡혀 가장 큰 장면을 버렸다(12/22 녹화). 좌우 돌림·기울임은 그대로 5°
  headDeg: 5, blink: 0.5, blinkSec: 0.4, blinkSpeed: 2, lidSync: 0.5, onset: 0.2, flipGapMax: 0.1, restN: 3, peakN: 5, restWob: 0.25, distRedo: 0.07, distLow: 0.03, gaugeWob: 0.03, fpsOver: 1.1, beat: [0.7, 1.4], // 고개 5° 넘게 움직인 장면, 0.4초 이하로 빠르게(초당 2 이상) 감았다 뜬 깜빡임은 뺀다(웃을 때 오래 가늘어지는 눈은 깜빡임이 아님)
  balOk: 0.8, balHide: 0.2, jawDev: 3.5, jawGain: 0.65, jawSmall: 1.5, pathN: 7, // jawGain(beta-7): 인식기가 실제 턱끝 이동의 65%쯤만 따라가 나눠서 되돌린다. jawSmall: 세 번 모두 같은 쪽으로 이만큼(약 1.3mm) 넘으면 '조금'.
  // 3.5% = 예전 내부값 3mm ÷ 눈 바깥쪽 끝 사이 평균 84.9mm(저장 사진 18장)
  strong: 0.5,
  headTurn: 25, headTol: 3, headSec: 2,
};
export const STEPS = [
  { id: 'browUp', name: '눈썹', say: '눈썹을 천천히 올려요', min: 1.8 },
  { id: 'eyeSoft', name: '눈', say: '눈을 살며시 감아요', min: 30 },
  { id: 'grin', name: '미소', say: '활짝 웃어요', min: 3.5 },
  { id: 'pucker', name: '입술', say: '입술을 앞으로 모아요', min: 1.8 },
  { id: 'open', name: '턱', say: '입을 천천히 벌려요', min: 9.4 },
  { id: 'head', name: '고개', say: '', min: 0 },
];
export const STEP = Object.fromEntries(STEPS.map(s => [s.id, s]));

// 턱끝의 옆 위치(비율 단위, + = 본인 왼쪽), 인식기가 덜 따라가는 만큼 되돌린 값. 시뮬레이션 점에는 jaw가 없어 chin을 그대로 쓴다
export const jawX = p => (p.jaw ? p.jaw[0] / BT.jawGain : p.chin[0]);
// 벌리는 길에서 가장 멀리 비킨 값. pts = 시간 순서의 점들, r = 힘 뺀 얼굴
export const jawPath = (r, pts) => { const u = pts.map(p => jawX(p) - jawX(r)); return u.map((_, i) => med(u.slice(Math.max(0, i - 1), i + 2))).reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0); };
const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
const mapPts = (pts, f) => Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, Array.isArray(v) ? f(v) : { L: f(v.L), R: f(v.R) }]));
// 장면 하나의 점 → 비율 단위. ref: 'outerPx'(기본) | 'canthPx'(비교 기록용)
export const norm = (f, ref = 'outerPx') => mapPts(f.pts, p => [p[0] * 100 / f[ref], p[1] * 100 / f[ref]]);
// 좌우 반전본에서 잰 점을 원본 좌표로 되돌린다: 왼쪽·오른쪽을 바꾸고 가로 부호를 뒤집는다
export const unflip = f => ({ ...f, pts: Object.fromEntries(Object.entries(f.pts).map(([k, v]) => [k, Array.isArray(v) ? [-v[0], v[1]] : { L: [-v.R[0], v.R[1]], R: [-v.L[0], v.L[1]] }])) });
const zip = (list, agg) => Object.fromEntries(Object.keys(list[0]).map(k => [k, Array.isArray(list[0][k])
  ? [0, 1].map(i => agg(list.map(p => p[k][i]))) : { L: [0, 1].map(i => agg(list.map(p => p[k].L[i]))), R: [0, 1].map(i => agg(list.map(p => p[k].R[i]))) }]));
export const medPts = list => zip(list, med);
// 원본 + 반전본 평균 (비율 단위)
export const twoWay = (a, b, ref) => zip([norm(a, ref), norm(unflip(b), ref)], v => (v[0] + v[1]) / 2);

// 눈이 감긴 구간마다 { i, j, d(초), up·dn(감기고 뜨는 속도, 초당 · 화면 끝에 걸리면 null), blink }: 문턱을 지난 시각을 앞뒤 장면 사이에서 이어 구하고(fps가 낮아도 덜 흔들리게), 감기고 뜨는 속도를 함께 본다
// onset = 움직임이 시작된 때(초). 그 전에 짧게 감겼다 뜬 것은 속도와 상관없이 깜빡임. 한쪽만 감긴 것은 표정으로 본다
export function lidRuns(frames, onset = -Infinity) {
  const F = frames, B = BT.blink, out = [], cross = (a, b) => a.t + (b.t - a.t) * (B - a.blink) / ((b.blink - a.blink) || 1);
  // 문턱 앞뒤 0.15초 안에서 가장 빠른 변화(초당)
  const speed = (at, sgn) => { let m = 0; for (let k = 1; k < F.length; k++) if (F[k].f && F[k - 1].f && F[k].t >= at - 0.15 && F[k - 1].t <= at + 0.15) m = Math.max(m, sgn * (F[k].blink - F[k - 1].blink) / Math.max(0.001, F[k].t - F[k - 1].t)); return m; };
  for (let i = 0; i < F.length; i++) {
    if (!(F[i].blink > B)) continue;
    let j = i; while (j + 1 < F.length && F[j + 1].blink > B) j++;
    const a = i ? cross(F[i - 1], F[i]) : F[i].t, b = j + 1 < F.length ? cross(F[j], F[j + 1]) : F[j].t;
    const up = i ? speed(a, 1) : null, dn = j + 1 < F.length ? speed(b, -1) : null;
    const top = F.slice(i, j + 1).reduce((m, x) => (x.blink > m.blink ? x : m)), sync = top.lids ? Math.min(...top.lids) / Math.max(...top.lids, 0.001) : 1;
    const short = b - a <= BT.blinkSec, fast = sync >= BT.lidSync && (up == null || up >= BT.blinkSpeed) && (dn == null || dn >= BT.blinkSpeed);
    out.push({ i, j, d: b - a, up, dn, sync, blink: short && (b < onset || fast), pre: short && b < onset && !fast }); // pre = 움직임 시작 전이라는 까닭만으로 깜빡임
    i = j;
  }
  return out;
}
export const blinks = (frames, onset) => lidRuns(frames, onset).filter(r => r.blink).map(r => [r.i, r.j]);
// 속도 기준을 나중에 정하기 위한 기록: 감긴 구간들 + 깜빡임(앞뒤 0.15초 포함)이 아닌 때 눈이 가늘어진 최댓값과 속도
export function lidStats(frames, onset) {
  const R = lidRuns(frames, onset), near = t => R.some(r => r.blink && t >= frames[r.i].t - 0.15 && t <= frames[r.j].t + 0.15), s = { max: 0, up: 0, dn: 0 };
  for (let k = 1; k < frames.length; k++) { const a = frames[k - 1], b = frames[k]; if (!a.f || !b.f || near(a.t) || near(b.t)) continue; const v = (b.blink - a.blink) / Math.max(0.001, b.t - a.t); s.max = Math.max(s.max, b.blink); s.up = Math.max(s.up, v); s.dn = Math.max(s.dn, -v); }
  return { runs: R.map(({ d, up, dn, sync, blink, pre }) => ({ d, up, dn, sync, blink, pre })), other: s };
}
// 시간 간격이 고르게 n장
export function pickEven(list, n) {
  if (list.length <= n) return list.slice();
  const a = list[0].t, b = list[list.length - 1].t, left = list.slice();
  return Array.from({ length: n }, (_, i) => { const at = a + (b - a) * i / (n - 1), k = left.reduce((m, x, q) => (Math.abs(x.t - at) < Math.abs(left[m].t - at) ? q : m), 0); return left.splice(k, 1)[0]; }).sort((x, y) => x.t - y.t);
}

// frames: [{ t(동작 시작 기준 초, 음수 = 힘 빼기), f(featuresOf 결과 또는 null), pose, blink(0~1) }]
// → 각 장면에 bad: '' | 'noface' | 'head' | 'blink'
export function markBad(id, frames, onset) {
  const ref = frames.filter(x => x.f && x.pose && x.t < 0 && x.t >= -BT.restUse), p0 = Object.fromEntries(['yaw', 'pitch', 'roll'].map(k => [k, med(ref.map(x => x.pose[k]))]));
  const out = frames.map(x => ({ ...x, bad: !x.f ? 'noface' : x.pose && ['yaw', 'pitch', 'roll'].some(k => Math.abs(x.pose[k] - p0[k]) > (k === 'pitch' && BT.headPitch[id] || BT.headDeg)) ? 'head' : '' }));
  if (id !== 'eyeSoft') for (const [i, j] of blinks(out, onset)) for (let k = i; k <= j; k++) out[k].bad ||= 'blink';
  return out;
}
const size = m => ('T' in m ? m.T : m.L + m.R);

// 한 회에서 힘 뺀 장면과 최대 구간을 고른다(실시간 인식 값으로). 실패하면 why
// 한 회의 크기 기준은 힘 뺀 얼굴에서 잰 값 하나로 고정한다(표정으로 눈 바깥쪽 끝이 움직여도 분모가 안 변하게)
export const scaleOf = fs => ({ outerPx: med(fs.map(f => f.outerPx)), canthPx: med(fs.map(f => f.canthPx)) });
const abs = m => ('T' in m ? Math.abs(m.T) : Math.abs(m.L) + Math.abs(m.R));
// fps와 장면 시각이 맞는지. cam = 카메라가 알려 준 1초 장면 수(모르면 0)
export function timingOk(times, fps, cam = 0) {
  if (times.length < 3 || !(fps > 0)) return false; const gap = med(times.slice(1).map((t, i) => t - times[i])), beat = fps * gap;
  return beat >= BT.beat[0] && beat <= BT.beat[1] && !(cam > 0 && fps > cam * BT.fpsOver);
}

// 움직이는 동안 카메라와의 거리가 변했는지. rest = 힘 뺀 장면들(실시간), zoom = { iris, face } 최대 구간 ÷ 힘 뺀 얼굴
// 힘 뺀 얼굴에서 이미 3% 넘게 흔들리는 자는 쓰지 않는다. 눈 단계는 감은 눈에서 홍채가 안 보여 얼굴 너비로 본다
export const wobble = v => { const a = v.filter(x => x > 0), m = med(a), d = a.map(x => Math.abs(x / m - 1)).sort((x, y) => x - y); return d.length ? d[Math.round(0.95 * (d.length - 1))] : NaN; };
export function distOf(id, rest, zoom) {
  const wob = { iris: wobble(rest.map(x => x.f.irisPx)), face: wobble(rest.map(x => x.f.facePx)) }, can = k => wob[k] <= BT.gaugeWob && Number.isFinite(zoom[k]);
  const by = id !== 'eyeSoft' && can('iris') ? 'iris' : can('face') ? 'face' : '', change = by ? Math.abs(zoom[by] - 1) : NaN;
  return { by, change, wobIris: wob.iris, wobFace: wob.face, redo: change > BT.distRedo, low: !by || change > BT.distLow };
}

// 힘 뺀 얼굴이 가만해졌는지: 마지막 0.8초가 pickPeak의 'rest' 기준을 넘지 않고, 눈을 깜빡이지 않고, 고개가 5° 안. 시간이 아니라 얼굴을 보고 동작을 시작한다(beta-5)
export function restReady(id, frames) {
  const n = frames.length; if (!n) return false; const end = frames[n - 1].t, W = frames.filter(x => x.t >= end - BT.restUse - 0.02);
  if (W.length < 5 || end - frames[0].t < BT.restUse || W.some(x => !x.f || !x.pose || x.blink > BT.blink)) return false;
  if (['yaw', 'pitch', 'roll'].some(k => { const m = med(W.map(x => x.pose[k])); return W.some(x => Math.abs(x.pose[k] - m) > BT.headDeg); })) return false;
  const S = scaleOf(W.map(x => x.f)), P = W.map(x => norm({ ...x.f, ...S })), r = medPts(P), v = P.map(p => abs(PRIM[id](r, p)));
  return Math.max(...v) <= BT.restWob * STEP[id].min * ('T' in PRIM[id](r, r) ? 1 : 2);
}

// uni = 한쪽만 움직이라고 한 시험(최소 크기를 한쪽 분으로 본다)
export function pickPeak(id, raw, uni = false, cam = 0) {
  const still = raw.filter(x => x.f && x.t < 0 && x.t >= -BT.restUse), S = still.length ? scaleOf(still.map(x => x.f)) : {}, frames = raw.map(x => (x.f ? { ...x, f: { ...x.f, ...S } } : x));
  let onset = -Infinity; // 움직임이 시작된 때: 최대의 20%를 처음 넘은 장면
  if (still.length) { const r0 = medPts(still.map(x => norm({ ...x.f, ...S }))), a = frames.filter(x => x.f && x.t >= 0), v = a.map(x => abs(PRIM[id](r0, norm(x.f)))), w = v.map((_, i) => med(v.slice(Math.max(0, i - 1), i + 2))), k = w.findIndex(x => x >= BT.onset * Math.max(...w)); if (k >= 0) onset = a[k].t; }
  const F = markBad(id, frames, onset), rest = F.filter(x => !x.bad && x.t < 0 && x.t >= -BT.restUse), all = F.filter(x => x.t >= 0), act = all.filter(x => !x.bad);
  const excluded = { noface: 0, head: 0, blink: 0 }; for (const x of F) if (x.bad) excluded[x.bad]++;
  const span = all.length > 1 ? all[all.length - 1].t - all[0].t : 0;
  const base = { lid: id === 'eyeSoft' ? null : lidStats(frames, onset), excluded, frames: F.length, fps: span > 0 ? Math.round((all.length - 1) / span * 10) / 10 : 0 };
  if (rest.length < 3 || act.length < BT.winMin) return { ok: false, why: 'few', ...base };
  if (!timingOk(all.map(x => x.t), base.fps, cam)) return { ok: false, why: 'timing', ...base };
  const r = medPts(rest.map(x => norm(x.f)));
  if (pickEven(rest, BT.restN).some(x => abs(PRIM[id](r, norm(x.f))) > BT.restWob * STEP[id].min * ('T' in PRIM[id](r, r) ? 1 : 2))) return { ok: false, why: 'rest', ...base };
  const m = act.map(x => PRIM[id](r, norm(x.f)));
  const sm = get => m.map((_, i) => med(m.slice(Math.max(0, i - 1), i + 2).map(get))), y = sm(size);
  let best = null;
  for (let i = 0; i < act.length; i++) {
    let j = i; while (j + 1 < act.length && act[j + 1].t <= act[i].t + BT.winSec + 1e-6) j++;
    if (j - i + 1 < BT.winMin) continue;
    const v = y.slice(i, j + 1).reduce((a, b) => a + b, 0) / (j - i + 1);
    if (!best || v > best.v) best = { i, j, v };
  }
  if (!best) return { ok: false, why: 'few', ...base };
  const two = !('T' in m[0]);
  const inWin = all.filter(x => x.t >= act[best.i].t - 1e-6 && x.t <= act[best.i].t + BT.winSec + 1e-6);
  if (inWin.filter(x => x.bad).length > inWin.length / 2) return { ok: false, why: 'excluded', ...base };
  if (best.v < STEP[id].min * (two && !uni ? 2 : 1)) return { ok: false, why: 'small', ...base };
  const out = { ok: true, rest, peak: act.slice(best.i, best.j + 1), ...base };
  if (two) { // 늦은 시간: 검증 전이라 기록에만 남긴다. + = 본인 왼쪽이 늦음
    const L = sm(x => x.L), R = sm(x => x.R), w = a => med(a.slice(best.i, best.j + 1)), p = processOf(act.map((x, i) => [x.t, L[i], R[i]]), { L: w(L), R: w(R) });
    out.lag = Math.round((p.late === 'L' ? 1 : -1) * p.lag * 1000) / 1000;
  } else { out.path = act.filter((x, i) => i <= best.j && y[i] >= BT.onset * best.v); out.devMax = jawPath(r, act.slice(0, best.j + 1).map(x => norm(x.f))); }
  return out;
}
// 고른 장면들을 원본+반전으로 다시 잰 점(twoWay) → 그 회의 값
export function repValue(id, restPts, peakPts, devMax = 0, uni = false) {
  const r = medPts(restPts), p = medPts(peakPts), m = PRIM[id](r, p);
  if ('T' in m) { const dev = jawX(p) - jawX(r), top = Math.abs(devMax) > Math.abs(dev) ? devMax : dev, far = Math.abs(dev) > BT.jawDev ? dev : Math.abs(devMax) > BT.jawDev ? devMax : 0; return { ok: m.T >= STEP[id].min * 0.8, T: m.T, dev, devMax, top, diff: far !== 0, side: (far || top) > 0 ? 'L' : 'R' }; }
  const lo = Math.max(0, Math.min(m.L, m.R)), hi = Math.max(m.L, m.R), bal = hi > 0 ? lo / hi : NaN;
  return { ok: m.L + m.R >= STEP[id].min * (uni ? 1 : 2) * 0.8, L: m.L, R: m.R, bal, diff: bal < BT.balOk, side: m.L < m.R ? 'L' : 'R' }; // side = 덜 움직인 쪽
}

// 전체 유효 장면과 고른 3장/5장의 균형 차이(실시간 인식 값끼리 비교)
export function subsetGap(id, rest, peak) {
  if (id === 'open') return NaN;
  const bal = (r, p) => repValue(id, r.map(x => norm(x.f)), p.map(x => norm(x.f))).bal;
  return Math.abs(bal(rest, peak) - bal(pickEven(rest, BT.restN), pickEven(peak, BT.peakN)));
}

// 세 번을 묶어 말한다. reps = repValue 결과(쓸 수 있는 회만) → state: 'fail' | 'diff' | 'same' | 'unsure'
export function combineReps(id, reps) {
  const v = reps.filter(r => r.ok).slice(0, BT.reps);
  if (v.length < BT.reps) return { state: 'fail' };
  // 참고용인 까닭: flip = 원본만·반전만 잰 값이 서로 다름, dist = 카메라와의 거리가 변했거나 알 수 없음
  const lowWhy = [id !== 'open' && v.some(r => r.flipGap > BT.flipGapMax) && 'flip', v.some(r => r.dist?.low) && 'dist'].filter(Boolean), low = lowWhy.length > 0;
  // 턱: 세 번 모두 같은 쪽으로 jawSmall을 넘었지만 모두 크게 비키지는 않았으면 '조금'(참고용)
  if (id === 'open' && !v.every(r => r.diff) && v.every(r => Math.abs(r.top) > BT.jawSmall) && new Set(v.map(r => r.top > 0)).size === 1) return { state: 'same', slight: v[0].top > 0 ? 'L' : 'R', low, lowWhy };
  if (v.every(r => !r.diff)) return { state: 'same', low, lowWhy };
  if (!v.every(r => r.diff) || new Set(v.map(r => r.side)).size > 1) return { state: 'unsure', low, lowWhy };
  const out = { state: 'diff', side: v[0].side, low, lowWhy };
  if (id !== 'open') { const b = v.map(r => r.bal); out.bal = med(b); out.show = Math.max(...b) - Math.min(...b) <= BT.balHide; out.strong = out.bal < BT.strong; }
  return out;
}
const ko = s => (s === 'L' ? '왼쪽' : '오른쪽');
export function sayOf(id, c) {
  if (c.state === 'skip') return '건너뛰었어요';
  if (c.state === 'fail') return '이번에는 잘 못 쟀어요';
  if (c.state === 'unsure') return '할 때마다 달라요. 이번에는 판단하지 않아요';
  if (id === 'open' && c.slight) return `턱끝이 본인 ${ko(c.slight)}으로 조금 비켰어요. 작은 움직임이라 참고만 해 주세요`;
  if (id === 'open') return c.state === 'same' ? '턱끝이 크게 비키지는 않았어요. 작은 비킴은 이 검사로 알 수 없어요' : `턱끝이 ${ko(c.side)}으로 비켜요`;
  return c.state === 'same' ? '양쪽이 비슷해요' : `${ko(c.side)}이 덜 움직여요`;
}
// 화면에 보여도 되는 숫자만. 늦은 시간은 여기 없다
export const numberOf = (id, c) => (c.state === 'diff' && c.show && id !== 'open' ? `${ko(c.side === 'L' ? 'R' : 'L')}의 ${Math.round(c.bal * 100)}%` : '');

// 고개: 25°±3°에 가장 가까운 장면. yaw + = 본인 왼쪽
export const headScore = (yaw, side) => { const e = Math.abs((side === 'L' ? yaw : -yaw) - BT.headTurn); return e <= BT.headTol ? e : Infinity; };

// 저장할 기록: 회차별 값·fps·뺀 장면 수·버전만. 사진·영상·얼굴 점·질문의 답은 넣지 않는다
const r3 = v => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
// before: 시작 전에 끝난 까닭 'camera' | 'load' (완료율에 넣지 않음)
export function makeRecord(steps, { id, at, device, stopped, aborted, trial, before, cond }) {
  return { id, at, ver: BETA_VERSION, device, cond: cond || null, stopped: !!stopped, aborted: !!aborted, before: before || '', trial: trial || null, steps: steps.map(s => ({ id: s.id, state: s.result.state, side: s.result.side || '', slight: s.result.slight || '', low: !!s.result.low, lowWhy: s.result.lowWhy || [], reps: (s.reps || []).map((r, i) => ({ n: i + 1, ok: !!r.ok, why: r.why || '', fps: r.fps, frames: r.frames, excluded: r.excluded, used: r.used || 0,
    L: r3(r.L), R: r3(r.R), bal: r3(r.bal), T: r3(r.T), dev: r3(r.dev), devMax: r3(r.devMax), side: r.side || '', lag: r3(r.lag), flipGap: r3(r.flipGap), subGap: r3(r.subGap), cam: r3(r.cam), times: (r.times || []).map(r3), zoom: r3(r.zoom), zoomIris: r3(r.zoomIris), zoomFace: r3(r.zoomFace), dist: r.dist ? { by: r.dist.by, change: r3(r.dist.change), wobIris: r3(r.dist.wobIris), wobFace: r3(r.dist.wobFace), low: r.dist.low } : null, lid: r.lid ? { runs: r.lid.runs.map(x => ({ d: r3(x.d), up: r3(x.up), dn: r3(x.dn), sync: r3(x.sync), blink: x.blink, pre: !!x.pre })), other: { max: r3(r.lid.other.max), up: r3(r.lid.other.up), dn: r3(r.lid.other.dn) } } : null, alt: r.alt ? { L: r3(r.alt.L), R: r3(r.alt.R), T: r3(r.alt.T) } : null })) })) };
}