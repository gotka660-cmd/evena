// 얼굴 움직임 검사 (2026-12-14 사장님: "웃기·눈썹만이 아니라 모든 것을 분석해 진짜 개인 맞춤")
// 근육을 직접 보지 않는다. 피부 표면 점(MediaPipe 478점)이 얼마나·어느 쪽으로·같이 움직였는지로 추정한다.
// 경계 숫자는 모두 앱 설계값(전문가 감수·사장님 판정과의 일치도 검증 전) — 화면에도 "앱 기준 추정"이라고 밝힌다.
// 좌표: frontalize(머리 회전 보정) → 콧등(168) 원점·중심선 축 얼굴 좌표계. u = 본인 왼쪽(+), v = 아래(+), 단위 mm.
// 카메라 원본(= 남이 보는 모습) 프레임을 넣는다. 거울 화면은 표시용일 뿐.
import { IRIS_MM, frontalize } from './measure.js';

export const PAIRS = {
  browIn: [107, 336], browMid: [105, 334], browOut: [70, 300], lidUp: [159, 386], lidLo: [145, 374],
  corner: [61, 291], upLip: [39, 269], loLip: [84, 314], ala: [98, 327], cheek: [205, 425], canth: [133, 362],
  edgeA: [58, 288], edgeB: [172, 397], edgeC: [132, 361], edgeD: [177, 401], // 귀 앞·턱 옆 얼굴 윤곽: 운동의 볼 바람 확인에만 쓴다(core/livecheck.js)
};
const MID = [9, 8, 168, 6, 197, 195];
const CENTER = { upC: 0, loC: 17, inUp: 13, inLo: 14, chin: 152 };
const ko = s => (s === 'L' ? '왼쪽' : '오른쪽');
const opp = s => (s === 'L' ? 'R' : 'L');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// 경계값 (앱 설계값)
export const MT = {
  restSec: 2, actSec: 3.5, settleSec: 0.8, holdSec: 1, // 동작마다: 힘 빼기 2초(음성 예고) → 천천히 동작 3.5초(끝 크기는 앞 0.8초를 빼고, 과정은 처음부터, 마지막 1초로 버티기)
  procBal: 0.7, lagSec: 0.15, // 과정: 움직이는 동안 쌓인 양의 비가 0.7 미만이거나, 절반 지점에 0.15초 넘게 늦게 닿으면 차이
  peakFrac: 0.8, // 최대 움직임의 80% 이상인 프레임 평균 = 그 동작의 크기
  balOk: 0.8, balStrong: 0.5, // 약한 쪽 ÷ 센 쪽: 0.8 이상 고름, 0.5 미만 큰 차이
  synkMM: 1.5, synkEye: 15, // 같이 움직임: 다른 부위가 1.5mm 넘게(눈은 좌우 감김 차이 15%p 넘게)
  holdCV: 0.15, // 버티기: 마지막 1.5초 흔들림(변동계수)
  smileFlat: 35, // 입꼬리 이동 각도가 35° 미만이면 '옆으로 당기는 미소'
  jawDev: 3, // 입을 벌릴 때 턱끝이 3mm 넘게 비키면
  softClose: 85, // 살짝 감기에서 85% 미만 감기면
};

// 검사 동작 (약 1분). fig = core/exfig.js 그림 spec
export const ACTIONS = [
  { id: 'browUp', region: 'brow', name: '눈썹 올리기', say: '눈썹을 최대한 위로 올려요', min: 1.5, unit: 'mm',
    fig: { brow: { L: -9, R: -9 }, arrow: [{ side: 'L', at: 'brow', dir: 'up' }, { side: 'R', at: 'brow', dir: 'up' }] } },
  { id: 'eyeSoft', region: 'eye', name: '눈 살짝 감기', say: '힘 주지 말고 잠자듯 눈을 살며시 감아요', min: 30, unit: '%', fig: { eyes: 'closed' } },
  { id: 'eyeTight', region: 'eye', name: '눈 꼭 감기', say: '눈을 꼭 감아요', min: 30, unit: '%', fig: { eyes: 'tight' } },
  { id: 'nose', region: 'nose', name: '코 찡그리기', say: '냄새 맡은 것처럼 코를 찡그려요', min: 0.6, unit: 'mm',
    fig: { nose: true, arrow: [{ side: 'L', at: 'nose', dir: 'up' }, { side: 'R', at: 'nose', dir: 'up' }] } },
  { id: 'smile', region: 'smile', name: '입 다물고 미소', say: '입을 다문 채 입꼬리를 올려 미소 지어요', min: 2, unit: 'mm',
    fig: { mouth: { shape: 'smile', L: -6, R: -6 }, arrow: [{ side: 'L', at: 'mouthCorner', dir: 'upOut' }, { side: 'R', at: 'mouthCorner', dir: 'upOut' }] } },
  { id: 'grin', region: 'smile', name: '이 보이게 활짝 웃기', say: '이가 보이게 활짝 웃어요', min: 3, unit: 'mm', fig: { mouth: { shape: 'e', L: -5, R: -5 } } },
  { id: 'pucker', region: 'lips', name: '입술 오므리기', say: '뽀뽀하듯 입술을 앞으로 모아요', min: 1.5, unit: 'mm',
    fig: { mouth: { shape: 'o' }, arrow: [{ side: 'L', at: 'mouthCorner', dir: 'in' }, { side: 'R', at: 'mouthCorner', dir: 'in' }] } },
  { id: 'puff', region: 'cheek', name: '볼 부풀리기', say: '입을 다물고 양 볼에 바람을 가득 넣어요', min: 0.8, unit: 'mm', fig: { puff: 'both' } },
  { id: 'open', region: 'jaw', name: '입 크게 벌리기', say: '입을 천천히 크게 벌려요', min: 8, unit: 'mm',
    fig: { mouth: { shape: 'open' }, chinLine: true, arrow: [{ at: 'chin', dir: 'down' }] } },
  { id: 'jawL', region: 'jaw', name: '턱 내 왼쪽으로', say: '입을 살짝 벌리고 아래턱을 내 왼쪽으로 밀어요', min: 1.5, unit: 'mm',
    fig: { mouth: { shape: 'line' }, chinLine: true, arrow: [{ at: 'chin', dir: 'toL' }] } },
  { id: 'jawR', region: 'jaw', name: '턱 내 오른쪽으로', say: '이번엔 아래턱을 내 오른쪽으로 밀어요', min: 1.5, unit: 'mm',
    fig: { mouth: { shape: 'line' }, chinLine: true, arrow: [{ at: 'chin', dir: 'toR' }] } },
];
// 기본 검사 = 부위마다 하나씩 5가지(약 28초). 나머지 6가지는 '자세한 검사'에서만.
export const QUICK = ['browUp', 'eyeSoft', 'grin', 'pucker', 'open'];
export const GO = { browUp: '천천히 올려요', eyeSoft: '천천히 감아요', eyeTight: '꼭 감아요', nose: '천천히 찡그려요', smile: '천천히 미소 지어요', grin: '천천히 활짝 웃어요', pucker: '천천히 모아요', puff: '천천히 부풀려요', open: '천천히 벌려요', jawL: '내 왼쪽으로 밀어요', jawR: '내 오른쪽으로 밀어요' };
export const ACT = Object.fromEntries(ACTIONS.map(a => [a.id, a]));
// 운동에서만 보는 동작(움직임 검사에는 없음). 거리는 앱 설계값
Object.assign(ACT, { lipL: { id: 'lipL', min: 2.5, unit: 'mm' }, lipR: { id: 'lipR', min: 2.5, unit: 'mm' } });
export const REGION = { brow: '눈썹', eye: '눈', nose: '코', smile: '미소', lips: '입술', cheek: '볼', jaw: '턱' };

// 프레임 하나 → 얼굴 좌표계 점(px). lm = 정규화 랜드마크(478점), M = 얼굴 변환 행렬(없으면 회전 보정 생략)
export function featuresOf(lm, w, h, M = null) {
  if (!lm || lm.length < 478) return null;
  const F = frontalize(lm, w, h, M);
  const p = i => [F[i].x * w, F[i].y * h];
  let sx = 0, sy = 0, syy = 0, sxy = 0;
  for (const i of MID) { const [x, y] = p(i); sx += x; sy += y; syy += y * y; sxy += x * y; }
  const n = MID.length, a = (n * sxy - sx * sy) / ((n * syy - sy * sy) || 1), l = Math.hypot(a, 1);
  const d = [a / l, 1 / l], ux = [d[1], -d[0]], O = p(168);
  const to = q => { const r = [q[0] - O[0], q[1] - O[1]]; return [r[0] * ux[0] + r[1] * ux[1], r[0] * d[0] + r[1] * d[1]]; };
  const pts = {};
  for (const [k, [i, j]] of Object.entries(PAIRS)) { const A = to(p(i)), B = to(p(j)); pts[k] = A[0] < B[0] ? { R: A, L: B } : { R: B, L: A }; }
  for (const [k, i] of Object.entries(CENTER)) pts[k] = to(p(i));
  // 턱끝의 옆 위치는 두 눈 바깥쪽 끝을 이은 선에서 따로 잰다: 콧대 선(MID)은 짧아서 턱이 비키면 함께 기울어 비킴을 절반쯤 지웠다(12/22, decisions.md)
  { const a = p(33), b = p(263), c = p(152), n = dist(a, b), u = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], q = [c[0] - (a[0] + b[0]) / 2, c[1] - (a[1] + b[1]) / 2]; pts.jaw = [q[0] * u[0] + q[1] * u[1], q[1] * u[0] - q[0] * u[1]]; }
  return { pts, irisPx: (dist(p(469), p(471)) + dist(p(474), p(476))) / 2, canthPx: dist(p(133), p(362)), outerPx: dist(p(33), p(263)) };
}

// 눈 안쪽 끝 사이 거리(mm) — 표정에 거의 안 움직여서 프레임마다 크기 환산에 쓴다. 홍채 지름(11.7mm)으로 한 번 잰다.
export function canthMM(restFeats) {
  const xs = restFeats.filter(f => f && f.irisPx > 0).map(f => f.canthPx * IRIS_MM / f.irisPx).sort((a, b) => a - b);
  return xs.length ? xs[xs.length >> 1] : NaN;
}
const scalePts = (pts, s) => Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, Array.isArray(v) ? [v[0] * s, v[1] * s] : { R: [v.R[0] * s, v.R[1] * s], L: [v.L[0] * s, v.L[1] * s] }]));
export const toMM = (f, K) => scalePts(f.pts, K / f.canthPx);
export function meanPts(list) {
  const n = list.length, z = scalePts(list[0], 0);
  for (const p of list) for (const k in p) {
    if (Array.isArray(p[k])) { z[k][0] += p[k][0] / n; z[k][1] += p[k][1] / n; }
    else for (const s of ['R', 'L']) { z[k][s][0] += p[k][s][0] / n; z[k][s][1] += p[k][s][1] / n; }
  }
  return z;
}

// 측정 도우미 (r = 힘 뺀 자세, p = 동작 중, mm)
const up = (r, p, k, s) => r[k][s][1] - p[k][s][1];
const out = (r, p, k, s) => (s === 'L' ? 1 : -1) * (p[k][s][0] - r[k][s][0]);
const ap = (x, s) => x.lidLo[s][1] - x.lidUp[s][1];
const close = (r, p, s) => 100 * (1 - ap(p, s) / (ap(r, s) || 1));
const cornerMove = (r, p, s) => Math.hypot(out(r, p, 'corner', s), up(r, p, 'corner', s));
const both = f => ({ L: f('L'), R: f('R') });

const lipX = x => (x.corner.L[0] + x.corner.R[0] + x.upC[0]) / 3; // 입술의 옆 위치
// 동작별 주 움직임 { L, R } 또는 { T } (턱 벌리기처럼 좌우가 없는 것)
export const PRIM = {
  browUp: (r, p) => both(s => (up(r, p, 'browIn', s) + up(r, p, 'browMid', s) + up(r, p, 'browOut', s)) / 3),
  eyeSoft: (r, p) => both(s => close(r, p, s)),
  eyeTight: (r, p) => both(s => close(r, p, s)),
  nose: (r, p) => both(s => up(r, p, 'ala', s)),
  smile: (r, p) => both(s => cornerMove(r, p, s)),
  grin: (r, p) => both(s => cornerMove(r, p, s)),
  pucker: (r, p) => both(s => -out(r, p, 'corner', s)),
  puff: (r, p) => both(s => out(r, p, 'cheek', s)),
  open: (r, p) => ({ T: p.chin[1] - r.chin[1] }),
  jawL: (r, p) => ({ T: p.chin[0] - r.chin[0] }),
  jawR: (r, p) => ({ T: r.chin[0] - p.chin[0] }),
  lipL: (r, p) => ({ T: lipX(p) - lipX(r) }),
  lipR: (r, p) => ({ T: lipX(r) - lipX(p) }),
};
export const totalOf = m => ('T' in m ? m.T : m.L + m.R);

// 움직이는 과정 (2026-12-15 사장님: "목표 지점 도착이 아니라 움직이는 과정에서 양쪽 차이를 봐야")
// series = [[초, 왼쪽, 오른쪽]], peak = { L, R }(끝 크기). lag = 늦은 쪽이 자기 절반 지점에 닿기까지 늦은 시간.
const smooth = (xs, i) => { const w = xs.slice(Math.max(0, i - 1), i + 2); return w.reduce((a, b) => a + b, 0) / w.length; };
export function processOf(series, peak) {
  const S = { L: series.map(x => Math.max(0, x[1])), R: series.map(x => Math.max(0, x[2])) }, T = series.map(x => x[0]);
  const at = (s, frac) => { // 그쪽 끝 크기의 frac에 처음 닿은 시각(프레임 사이는 직선으로 이음)
    const y = S[s], lim = frac * peak[s]; if (!(lim > 0)) return NaN;
    const i = y.findIndex(v => v >= lim); if (i < 0) return NaN; if (i === 0) return T[0];
    return T[i - 1] + (T[i] - T[i - 1]) * (lim - y[i - 1]) / ((y[i] - y[i - 1]) || 1);
  };
  const h = { L: at('L', 0.5), R: at('R', 0.5) }, e = Math.max(at('L', 0.8), at('R', 0.8)), end = Number.isFinite(e) ? e : T[T.length - 1];
  let L = 0, R = 0;
  for (let i = 1; i < T.length && T[i - 1] <= end; i++) { const dt = T[i] - T[i - 1]; L += dt * (S.L[i] + S.L[i - 1]) / 2; R += dt * (S.R[i] + S.R[i - 1]) / 2; }
  const hi = Math.max(L, R), bal = hi > 0 ? Math.min(L, R) / hi : NaN, d = h.L - h.R, lag = Number.isFinite(d) ? Math.abs(d) : 0;
  return { bal, less: L < R ? 'L' : 'R', lag, late: d > 0 ? 'L' : 'R', level: bal < MT.procBal || lag >= MT.lagSec ? 'diff' : 'ok' };
}
const r2 = v => Math.round(v * 100) / 100;
function seriesOf(r, act, prim) {
  const raw = act.map(f => prim(r, f.pts)), L = raw.map(m => m.L), R = raw.map(m => m.R);
  return act.map((f, i) => [f.t, smooth(L, i), smooth(R, i)]);
}
const thin = s => { const k = Math.max(1, Math.ceil(s.length / 28)); return s.filter((_, i) => i % k === 0 || i === s.length - 1).map(x => x.map(r2)); };

// 동작 하나 분석. frames = [{ t(초, 동작 시작 기준), phase:'rest'|'act', pts(mm) }]
export function analyzeAction(id, frames) {
  const rest = frames.filter(f => f.phase === 'rest' && f.t >= -1.0).map(f => f.pts);
  const act = frames.filter(f => f.phase === 'act' && f.t >= MT.settleSec);
  if (rest.length < 3 || act.length < 5) return { id, ok: false, why: 'frames' };
  const r = meanPts(rest), prim = PRIM[id];
  const tot = act.map(f => totalOf(prim(r, f.pts))), max = Math.max(...tot);
  if (!(max > 0)) return { id, ok: false, why: 'small' }; // 전혀 안 움직였거나 반대로 움직임 → '작게' 목록으로
  const peakFr = act.filter((f, i) => tot[i] >= MT.peakFrac * max);
  const p = meanPts(peakFr.map(f => f.pts)), m = prim(r, p);
  const tail = act.filter(f => f.t >= MT.actSec - MT.holdSec).map(f => totalOf(prim(r, f.pts)));
  const mu = tail.reduce((a, b) => a + b, 0) / (tail.length || 1);
  const cv = tail.length > 2 && mu > 0 ? Math.sqrt(tail.reduce((a, x) => a + (x - mu) ** 2, 0) / (tail.length - 1)) / mu : NaN;
  const res = { id, ok: totalOf(m) >= ACT[id].min * ('T' in m ? 1 : 2) * 0.999, m, cv, extra: {} };
  const x = res.extra, all = frames.filter(f => f.phase === 'act' && f.t >= 0);
  if (!('T' in m)) { const s = seriesOf(r, all, prim); res.proc = processOf(s, m); res.series = thin(s); }
  if (id === 'browUp') Object.assign(x, { inner: both(s => up(r, p, 'browIn', s)), outer: both(s => up(r, p, 'browOut', s)), widen: both(s => ap(p, s) - ap(r, s)), mouth: both(s => Math.hypot(out(r, p, 'corner', s) - out(r, p, 'ala', s), up(r, p, 'corner', s) - up(r, p, 'ala', s))) }); // 눈썹을 올리면 기준점(콧등)이 끌려가 얼굴 아래가 통째로 밀린다 → 입꼬리는 코 옆과 비교
  if (id === 'eyeSoft' || id === 'eyeTight') Object.assign(x, { mouth: both(s => cornerMove(r, p, s)) });
  if (id === 'smile' || id === 'grin') Object.assign(x, {
    angle: both(s => Math.atan2(up(r, p, 'corner', s), out(r, p, 'corner', s)) * 180 / Math.PI),
    eye: both(s => close(r, p, s)), lipUp: both(s => up(r, p, 'upLip', s)), cornerUp: both(s => up(r, p, 'corner', s)),
    loDown: both(s => -up(r, p, 'loLip', s)),
  });
  if (id === 'pucker') x.shift = p.upC[0] - r.upC[0];
  if (id === 'open') { // 끝 위치뿐 아니라 벌리는 도중 가장 많이 비킨 곳도 본다
    const dv = all.map(f => f.pts.chin[0] - r.chin[0]), s = dv.map((_, i) => smooth(dv, i));
    x.dev = p.chin[0] - r.chin[0]; x.devMax = s.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0);
    res.series = thin(all.map((f, i) => [f.t, s[i], f.pts.chin[1] - r.chin[1]])); // [초, 옆으로(+왼쪽), 아래로]
  }
  return res;
}

const mean2 = o => (o.L + o.R) / 2;
const balOf = m => { const lo = Math.min(m.L, m.R), hi = Math.max(m.L, m.R); return hi > 0 ? Math.max(0, lo) / hi : NaN; };
const levelOf = b => (b >= MT.balOk ? 'ok' : b >= MT.balStrong ? 'diff' : 'strong');
const weak = m => (m.L < m.R ? 'L' : 'R');

// 미소 유형 (Rubin 1974의 세 유형을 표면 움직임으로 추정): 입꼬리형 / 송곳니형 / 복합형
export function smileType(g) {
  if (!g?.ok) return null;
  const corner = mean2(g.extra.cornerUp), lip = mean2(g.extra.lipUp), lo = mean2(g.extra.loDown);
  if (lo > 2 && lo > 0.6 * Math.max(lip, 0.1)) return { key: 'complex', name: '복합형', text: '윗입술은 올라가고 아랫입술은 내려가며 이가 위아래로 다 보이는 미소예요.' };
  if (lip >= 0.9 * corner) return { key: 'canine', name: '송곳니형', text: '윗입술이 곧게 올라가며 송곳니가 먼저 보이는 미소예요.' };
  return { key: 'commissure', name: '입꼬리형', text: '입꼬리가 먼저 위·바깥으로 올라가고 윗입술이 따라오는 미소예요.' };
}

// 전체 분석 → 프로필. results = { id: analyzeAction 결과 }
// 반환: { rows:[{region,label,L,R,unit,bal,level,note}], findings:[{key,region,text,ex:[{id,hi,lo}]}], smile, alert, done, low }
export function buildProfile(results, date = '', ids = ACTIONS.map(a => a.id)) {
  const rows = [], findings = [], low = [], miss = [];
  const R = id => results[id]?.ok ? results[id] : null;
  for (const a of ACTIONS) if (results[a.id] && !results[a.id].ok) (results[a.id].why === 'frames' ? miss : low).push(a.name);
  for (const a of ACTIONS) if (ids.includes(a.id) && !results[a.id]) miss.push(a.name);
  const sideRow = (id, label, unit = ACT[id].unit) => {
    const r = R(id); if (!r) return null;
    const b = balOf(r.m), row = { id, region: ACT[id].region, label, L: r.m.L, R: r.m.R, unit, bal: b, level: levelOf(b), weak: weak(r.m), proc: r.proc, series: r.series };
    rows.push(row); return row;
  };
  const diffText = (row, verb) => `${verb} 본인 ${ko(row.weak)}이 ${ko(opp(row.weak))}의 ${Math.round(row.bal * 100)}%만 움직여요${row.proc?.lag >= MT.lagSec ? `, 출발은 본인 ${ko(row.proc.late)}이 ${row.proc.lag.toFixed(1)}초 늦어요` : ''}`;
  // 끝 크기는 비슷해도 가는 동안 차이가 나면 따로 알린다
  const procFind = (row, key, verb, ex) => {
    if (!row?.proc || row.level !== 'ok' || row.proc.level === 'ok') return;
    const p = row.proc, s = p.lag >= MT.lagSec ? p.late : p.less;
    findings.push({ key, region: row.region, text: `${verb} 끝 크기는 비슷하지만, ${p.lag >= MT.lagSec ? `본인 ${ko(s)}이 ${p.lag.toFixed(1)}초 늦게 따라와요` : `가는 동안 본인 ${ko(s)}이 덜 움직여요`}`, ex: ex(opp(s), s) });
  };
  // 눈썹
  const br = sideRow('browUp', '눈썹 올라가는 높이');
  if (br) {
    const e = R('browUp').extra;
    if (br.level !== 'ok') findings.push({ key: 'browBal', region: 'brow', text: diffText(br, '눈썹을 올릴 때'), ex: [{ id: 'browBalance', hi: opp(br.weak), lo: br.weak }, { id: 'browRelax', hi: opp(br.weak) }] });
    const inn = mean2(e.inner), ou = mean2(e.outer);
    br.note = inn > ou * 1.3 ? '안쪽 눈썹 위주로 올려요' : ou > inn * 1.3 ? '바깥쪽 눈썹 위주로 올려요' : '안쪽·바깥쪽 고르게 올려요';
    if (mean2(e.widen) > 1 && mean2(R('browUp').m) < 3) findings.push({ key: 'browWiden', region: 'brow', text: '눈썹보다 눈을 크게 떠서 올리는 편이에요', ex: [{ id: 'browBalance' }] });
    const mo = Math.max(e.mouth.L, e.mouth.R);
    if (mo > MT.synkMM) findings.push({ key: 'browSynk', region: 'brow', text: `눈썹을 올릴 때 입꼬리도 같이 움직여요`, ex: [{ id: 'browBalance' }] });
  }
  procFind(br, 'browProc', '눈썹을 올릴 때', (hi, lo) => [{ id: 'browBalance', hi, lo }]);
  // 눈
  const es = sideRow('eyeSoft', '살짝 감을 때 감기는 정도');
  if (es) {
    const w = es.weak, v = R('eyeSoft').m[w];
    if (v < MT.softClose || es.level !== 'ok') findings.push({ key: 'eyeSoft', region: 'eye', text: `살짝 감을 때 본인 ${ko(w)} 눈이 ${Math.round(Math.max(0, v))}%만 감겨요`, ex: [{ id: 'eyeClose', hi: opp(w), lo: w }] });
  }
  if (!findings.some(f => f.key === 'eyeSoft')) procFind(es, 'eyeProc', '눈을 감을 때', (hi, lo) => [{ id: 'eyeClose', hi, lo }]);
  const et = sideRow('eyeTight', '꼭 감을 때 감기는 정도');
  if (et) {
    const mo = R('eyeTight').extra.mouth, d = mo.L - mo.R;
    if (Math.abs(d) > MT.synkMM) { const s = d > 0 ? 'L' : 'R'; findings.push({ key: 'eyeSynk', region: 'eye', text: `눈을 꼭 감을 때 본인 ${ko(s)} 입꼬리가 더 당겨져요`, ex: [{ id: 'eyeClose' }] }); }
  }
  // 코
  const no = sideRow('nose', '코 옆이 올라가는 높이');
  if (no && no.level !== 'ok') findings.push({ key: 'noseBal', region: 'nose', text: diffText(no, '코를 찡그릴 때'), ex: [] });
  // 미소
  const sm = sideRow('smile', '입 다문 미소: 입꼬리 이동');
  const gr = sideRow('grin', '활짝 웃기: 입꼬리 이동');
  const smileRow = [gr, sm].filter(Boolean).sort((a, b) => a.bal - b.bal)[0];
  if (smileRow && smileRow.level !== 'ok') findings.push({ key: 'smileBal', region: 'smile', text: diffText(smileRow, '웃을 때'), ex: [{ id: 'smileIso', hi: opp(smileRow.weak), lo: smileRow.weak }, { id: 'cheekRelax', hi: opp(smileRow.weak) }] });
  else procFind([gr, sm].find(r => r?.proc?.level === 'diff'), 'smileProc', '웃을 때', (hi, lo) => [{ id: 'smileIso', hi, lo }]);
  let smile = null;
  const g = R('grin') || R('smile');
  if (g) {
    const ang = g.extra.angle, eye = g.extra.eye;
    smile = { type: smileType(R('grin')), angle: { L: ang.L, R: ang.R } };
    const flat = ['L', 'R'].filter(s => ang[s] < MT.smileFlat);
    if (flat.length) findings.push({ key: 'smileFlat', region: 'smile', text: `웃을 때 ${flat.length === 2 ? '양쪽' : '본인 ' + ko(flat[0])} 입꼬리가 위보다 옆으로 당겨져요(${Math.round(Math.min(...flat.map(s => ang[s])))}°)`, ex: [{ id: 'smileIso', hi: flat.length === 1 ? opp(flat[0]) : null, lo: flat.length === 1 ? flat[0] : null }, { id: 'oe' }] });
    const de = eye.L - eye.R;
    if (Math.abs(de) > MT.synkEye && Math.max(eye.L, eye.R) > 25) { const s = de > 0 ? 'L' : 'R'; findings.push({ key: 'smileEye', region: 'smile', text: `웃을 때 본인 ${ko(s)} 눈이 ${Math.round(Math.abs(de))}%p 더 감겨요`, ex: [{ id: 'smileEyeOpen', hi: s }] }); }
  }
  // 입술
  const pk = sideRow('pucker', '입술 모을 때 입꼬리 이동');
  if (pk) {
    const sh = R('pucker').extra.shift;
    if (pk.level !== 'ok') findings.push({ key: 'puckerBal', region: 'lips', text: diffText(pk, '입술을 모을 때'), ex: [{ id: 'oe' }] });
    if (Math.abs(sh) > 2) findings.push({ key: 'puckerShift', region: 'lips', text: `입술을 모으면 입 가운데가 본인 ${ko(sh > 0 ? 'L' : 'R')}으로 비켜요`, ex: [{ id: 'oe' }] });
  }
  procFind(pk, 'puckerProc', '입술을 모을 때', () => [{ id: 'oe' }]);
  // 볼
  const pf = sideRow('puff', '볼 부푸는 정도');
  if (pf && pf.level !== 'ok') findings.push({ key: 'puffBal', region: 'cheek', text: diffText(pf, '볼을 부풀릴 때'), ex: [{ id: 'cheekShift', hi: opp(pf.weak), lo: pf.weak }] });
  // 턱
  const op = R('open');
  if (op) {
    const dv = op.extra.dev, dm = op.extra.devMax ?? dv;
    rows.push({ id: 'open', dev: dv, devMax: dm, series: op.series, region: 'jaw', label: '입 벌림 크기', T: op.m.T, unit: 'mm', level: 'ok', note: `턱끝이 ${Math.abs(dv) < 1 ? '가운데로' : `본인 ${ko(dv > 0 ? 'L' : 'R')}으로 비켜`} 내려가요` });
    if (Math.abs(dv) > MT.jawDev) findings.push({ key: 'jawDev', region: 'jaw', text: `입을 벌릴 때 턱끝이 본인 ${ko(dv > 0 ? 'L' : 'R')}으로 비켜요`, ex: [{ id: 'jawOpen' }, { id: 'masseter' }] });
    else if (Math.abs(dm) > MT.jawDev) findings.push({ key: 'jawPath', region: 'jaw', text: `입을 벌리는 도중 턱끝이 본인 ${ko(dm > 0 ? 'L' : 'R')}으로 비켰다가 돌아와요`, ex: [{ id: 'jawOpen' }] });
  }
  if (R('jawL') && R('jawR')) {
    const m = { L: R('jawL').m.T, R: R('jawR').m.T }, b = balOf(m), row = { id: 'jawLR', region: 'jaw', label: '턱 옆으로 미는 거리', L: m.L, R: m.R, unit: 'mm', bal: b, level: levelOf(b), weak: weak(m) };
    rows.push(row);
    if (row.level !== 'ok') findings.push({ key: 'jawSide', region: 'jaw', text: `아래턱을 본인 ${ko(row.weak)}으로 밀 때 반대쪽의 ${Math.round(b * 100)}%만 움직여요`, ex: [{ id: 'jawSlide', hi: opp(row.weak), lo: row.weak }] });
  }
  // 버티기 (흔들림)
  const shaky = ['browUp', 'smile', 'grin', 'pucker', 'puff'].filter(id => R(id) && R(id).cv > MT.holdCV).map(id => ACT[id].name);
  if (shaky.length) findings.push({ key: 'hold', region: 'all', text: `${shaky.join(', ')}에서 멈춰 있을 때 흔들려요 → 운동에서 멈추는 시간을 천천히 늘려요`, ex: [] });
  const alert = rows.some(r => r.level === 'strong');
  return { v: 1, date, rows, findings, smile, alert, low, miss, total: ids.length, done: ACTIONS.filter(a => R(a.id)).length };
}

export const ALERT_NOTE = '한쪽 움직임이 다른 쪽의 절반도 안 되는 곳이 있어요. 최근 며칠 사이에 갑자기 생긴 변화라면 운동보다 먼저 병원 진료를 받아 주세요.';

// 녹화 전체 { id: frames } → 프로필
export function analyzeAll(rec, date = '', ids) {
  const results = {};
  for (const a of ACTIONS) if (rec[a.id]) results[a.id] = analyzeAction(a.id, rec[a.id]);
  return buildProfile(results, date, ids);
}

// 검사 진행표: [{ id, phase, sec }] — 동작마다 힘 빼기 → 동작
export function schedule(ids = QUICK) {
  return ACTIONS.filter(a => ids.includes(a.id)).flatMap(a => [{ id: a.id, phase: 'rest', sec: MT.restSec }, { id: a.id, phase: 'act', sec: MT.actSec }]);
}

// 실시간 막대: 지금 프레임의 좌우 움직임(힘 뺀 자세 대비). r, p = mm 점
export function liveOf(id, r, p) { return PRIM[id](r, p); }
// 인중(윗입술 가운데)이 힘 뺀 얼굴보다 옆으로 끌려간 거리(mm). + = 본인 왼쪽. NHS 안내서 "인중을 가운데에" 안내용.
export const PHILTRUM_MM = 1.2; // 앱 설계값
export const philtrumShift = (r, p) => p.upC[0] - r.upC[0];

// 결과 카드의 한 문장: 지금 어떤 상태인지
export function verdictOf(row) {
  if (row.id === 'open') {
    const end = Math.abs(row.dev), mx = Math.abs(row.devMax ?? row.dev), s = ko((end > MT.jawDev ? row.dev : row.devMax ?? row.dev) > 0 ? 'L' : 'R');
    return end > MT.jawDev ? `벌릴수록 턱끝이 본인 ${s}으로 비켜요.` : mx > MT.jawDev ? `벌리는 도중 턱끝이 본인 ${s}으로 비켰다가 가운데로 돌아와요.` : '턱끝이 크게 비키지는 않았어요. 작은 비킴은 이 검사로 알 수 없어요.';
  }
  const w = ko(row.weak), p = row.proc, late = p && p.lag >= MT.lagSec ? `본인 ${ko(p.late)}이 ${p.lag.toFixed(1)}초 늦게 움직여요` : '';
  if (row.level !== 'ok') return `본인 ${w}이 덜 움직여요(${ko(opp(row.weak))}의 ${Math.round(row.bal * 100)}%).${late ? ` ${late}.` : ''}`;
  if (p?.level === 'diff') return late ? `끝 크기는 비슷하지만 ${late}.` : `끝 크기는 비슷하지만 가는 동안 본인 ${ko(p.less)}이 덜 움직여요.`;
  return '두 쪽이 처음부터 끝까지 비슷하게 움직여요.';
}
export const rowLevel = r => (r.id === 'open' ? (Math.max(Math.abs(r.dev), Math.abs(r.devMax ?? 0)) > MT.jawDev ? 'diff' : 'ok') : r.level === 'ok' && r.proc?.level === 'diff' ? 'diff' : r.level);