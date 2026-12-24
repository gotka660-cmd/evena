// 실제 얼굴 사진 위에 차이를 선으로 그린다 (2026-12-15 사장님: 그림 말고 실제 얼굴에). 사진은 화면 메모리에만 있고 저장·전송하지 않는다.
// 들어오는 사진·점은 카메라 원본(오른쪽 = 본인 왼쪽), 그려지는 모습은 거울.
import { IDX } from './measure.js';
import { PAIRS, meanPts } from './motion.js';

export const SIDE = { L: '#B5446E', R: '#5B4BC4' }; // tokens.css accent(왼쪽) · primary(오른쪽)
const MID = [9, 8, 168, 6, 197, 195];
const WARN = '#B5446E', GOLD = '#C99A2C'; // tokens.css accent: 차이 강조, measure: 금색 점선 측정선

// 얼굴 세로축 d와 가로축 ux(본인 왼쪽 +). px = 원본 사진 좌표
export function axes(lm, w, h) {
  let sx = 0, sy = 0, syy = 0, sxy = 0; const n = MID.length;
  for (const i of MID) { const x = lm[i].x * w, y = lm[i].y * h; sx += x; sy += y; syy += y * y; sxy += x * y; }
  const a = (n * sxy - sx * sy) / ((n * syy - sy * sy) || 1), l = Math.hypot(a, 1), d = [a / l, 1 / l];
  return { d, ux: [d[1], -d[0]], O: [lm[168].x * w, lm[168].y * h] };
}
// zone: 'face' | 'up'(이마~코) | 'low'(코~턱) → 원본 좌표를 거울 화면 좌표로
export function frameFor(lm, w, h, cw, ch, zone = 'face') {
  const xs = lm.map(p => p.x * w), ys = lm.map(p => p.y * h);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys), H = b - t;
  const [ya, yb] = zone === 'up' ? [t - H * 0.04, t + H * 0.6] : zone === 'low' ? [t + H * 0.42, b + H * 0.07] : [t - H * 0.1, b + H * 0.07];
  const s = zone === 'face' ? Math.max(cw / ((x1 - x0) * 1.3), ch / (yb - ya) * 0.94) : Math.min(cw / ((x1 - x0) * 1.04), ch / (yb - ya));
  const cx = (x0 + x1) / 2, cy = (ya + yb) / 2;
  return { s, to: ([x, y]) => [cw / 2 - (x - cx) * s, ch / 2 + (y - cy) * s], cx, cy };
}
function photo(ctx, img, w, h, F, cw, ch) {
  ctx.save(); ctx.fillStyle = '#211D2E'; ctx.fillRect(0, 0, cw, ch);
  ctx.translate(cw / 2, ch / 2); ctx.scale(-F.s, F.s); ctx.drawImage(img, -F.cx, -F.cy, w, h); ctx.restore();
}
const line = (ctx, pts, color, lw, dash = []) => {
  for (const [c, x] of [['rgba(0,0,0,.45)', lw + 2], [color, lw]]) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.setLineDash(dash); ctx.lineWidth = x; ctx.strokeStyle = c; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.setLineDash([]);
};
const dot = (ctx, p, r, color) => { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = r / 2.5; ctx.strokeStyle = '#fff'; ctx.stroke(); };
function tag(ctx, text, x, y, k, color) { // 화면 밖으로 나가지 않는 이름표
  ctx.font = `700 ${13 * k}px system-ui, sans-serif`; const w = ctx.measureText(text).width + 14 * k, h = 23 * k;
  const X = Math.max(4 * k, Math.min(ctx.canvas.width - w - 4 * k, x - w / 2)), Y = Math.max(4 * k, Math.min(ctx.canvas.height - h - 4 * k, y - h / 2));
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X, Y, w, h, 8 * k) : ctx.rect(X, Y, w, h); ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, X + 7 * k, Y + h / 2 + k * 0.5);
}

// 가만히 있을 때: 가운데선 + 차이가 있는 곳만 기준선(점선)과 실제 선(노랑), 차이 크기
// marks = [{ key, text }] (차이가 보이는 항목만)
export function drawStatic(cv, shot, marks) {
  const ctx = cv.getContext('2d'), cw = cv.width, ch = cv.height, k = cw / 320, { lm, w, h } = shot;
  const F = frameFor(lm, w, h, cw, ch), A = axes(lm, w, h), px = i => [lm[i].x * w, lm[i].y * h];
  photo(ctx, shot.img, w, h, F, cw, ch);
  const along = (p, v, n) => [p[0] + v[0] * n, p[1] + v[1] * n], v = p => (p[0] - A.O[0]) * A.d[0] + (p[1] - A.O[1]) * A.d[1], u = p => (p[0] - A.O[0]) * A.ux[0] + (p[1] - A.O[1]) * A.ux[1];
  const chin = px(IDX.chin);
  line(ctx, [F.to(along(A.O, A.d, -v(chin) * 0.5)), F.to(along(A.O, A.d, v(chin) * 1.04))], GOLD, 2 * k, [6 * k, 5 * k]);
  const sorted = ids => ids.map(px).sort((a, b) => a[0] - b[0]); // [본인 오른쪽, 본인 왼쪽]
  const eyes = sorted(IDX.eyes), eyeDir = (() => { const q = [eyes[1][0] - eyes[0][0], eyes[1][1] - eyes[0][1]], l = Math.hypot(...q); return q.map(x => x / l); })();
  const has = key => marks.some(m => m.key === key);
  for (const m of marks) {
    const set = { eye: IDX.eyes, brow: IDX.brows, lip: IDX.mouth, tilt: has('lip') ? null : IDX.mouth }[m.key];
    if (set) {
      const [R, L] = sorted(set), dir = m.key === 'brow' || m.key === 'tilt' ? eyeDir : A.ux; // 눈썹·입 기울기는 눈 선과 비교(measure.js와 같은 기준)
      const nrm = [-dir[1], dir[0]], off = p => p[0] * nrm[0] + p[1] * nrm[1], low = off(R) > off(L) ? R : L, hi = low === R ? L : R; // 아래쪽 점을 지나는 기준선
      const span = Math.hypot(L[0] - R[0], L[1] - R[1]), sgn = low === R ? 1 : -1, foot = along(low, dir, sgn * ((hi[0] - low[0]) * dir[0] + (hi[1] - low[1]) * dir[1]) * sgn);
      line(ctx, [F.to(along(low, dir, -sgn * span * 0.14)), F.to(along(foot, dir, sgn * span * 0.14))], GOLD, 2 * k, [4 * k, 4 * k]);
      line(ctx, [F.to(R), F.to(L)], WARN, 2.5 * k); line(ctx, [F.to(hi), F.to(foot)], WARN, 2.5 * k);
      dot(ctx, F.to(R), 3.5 * k, WARN); dot(ctx, F.to(L), 3.5 * k, WARN);
      const q = F.to(hi); tag(ctx, m.text, q[0] + (q[0] < cw / 2 ? -34 : 34) * k, q[1] - 20 * k, k, WARN);
    } else if (m.key === 'nose' || m.key === 'chin') {
      const p = px(IDX[m.key]), c = along(p, A.ux, -u(p)), q = F.to(p);
      line(ctx, [F.to(c), q], WARN, 3 * k); dot(ctx, q, 4 * k, WARN);
      tag(ctx, m.text, q[0] + (u(p) > 0 ? -46 : 46) * k, q[1], k, WARN); // 거울: 본인 왼쪽 = 화면 왼쪽
    }
  }
}

const KEY_OF = { browUp: 'browMid', eyeSoft: 'lidUp', eyeTight: 'lidUp', nose: 'ala', smile: 'corner', grin: 'corner', pucker: 'corner', puff: 'cheek' };
export const zoneOf = id => (['browUp', 'eyeSoft', 'eyeTight'].includes(id) ? 'up' : 'low');
// 원본 사진에서 본인 왼쪽/오른쪽 점
const sidePx = (shot, key) => { const [a, b] = PAIRS[key].map(i => [shot.lm[i].x * shot.w, shot.lm[i].y * shot.h]); return a[0] > b[0] ? { L: a, R: b } : { L: b, R: a }; };

// 움직일 때: 가장 크게 움직인 순간의 사진 위에 출발점(흰 점) → 지나온 길 → 도착점을 좌우 색으로
// frames = [{ t, phase, pts(mm) }], shot = { img, lm, w, h, t, pxPerMM }
export function drawMotion(cv, shot, id, frames, row) {
  const ctx = cv.getContext('2d'), cw = cv.width, ch = cv.height, k = cw / 320, { lm, w, h } = shot;
  const F = frameFor(lm, w, h, cw, ch, zoneOf(id)), A = axes(lm, w, h);
  photo(ctx, shot.img, w, h, F, cw, ch);
  const rest = meanPts(frames.filter(f => f.phase === 'rest' && f.t >= -1).map(f => f.pts)), act = frames.filter(f => f.phase === 'act' && f.t >= 0 && f.t <= shot.t + 0.01);
  if (!act.length) return;
  const now = act[act.length - 1].pts, abs = (base, dmm) => [0, 1].map(i => base[i] + (dmm[0] * A.ux[i] + dmm[1] * A.d[i]) * shot.pxPerMM);
  const path = (base, get) => { const n = get(now), P = act.map(f => get(f.pts)); return P.map((_, i) => { const q = P.slice(Math.max(0, i - 2), i + 3); return abs(base, [0, 1].map(j => q.reduce((a, p) => a + p[j], 0) / q.length - n[j])); }).map(F.to); };
  const start = (base, get) => F.to(abs(base, [0, 1].map(j => get(rest)[j] - get(now)[j])));
  if (!KEY_OF[id]) { // 턱: 가운데선과 턱끝이 지나온 길
    const c = [lm[152].x * w, lm[152].y * h], g = p => p.chin, r0 = start(c, g), p0 = abs(c, [rest.chin[0] - now.chin[0], rest.chin[1] - now.chin[1]]);
    const down = (c[0] - p0[0]) * A.d[0] + (c[1] - p0[1]) * A.d[1];
    line(ctx, [F.to([p0[0] - A.d[0] * down * 0.4, p0[1] - A.d[1] * down * 0.4]), F.to([p0[0] + A.d[0] * down * 1.1, p0[1] + A.d[1] * down * 1.1])], GOLD, 2 * k, [6 * k, 5 * k]);
    line(ctx, [r0, ...path(c, g)], WARN, 3 * k); dot(ctx, r0, 4 * k, '#211D2E'); dot(ctx, F.to(c), 5 * k, WARN);
    return;
  }
  for (const s of ['L', 'R']) {
    const key = KEY_OF[id], base = sidePx(shot, key)[s], g = p => p[key][s], q = F.to(base), r0 = start(base, g);
    if (id === 'browUp') { // 눈썹은 선 전체: 처음 자리(점선) → 지금 자리(실선)
      const ks = ['browIn', 'browMid', 'browOut'];
      line(ctx, ks.map(b => start(sidePx(shot, b)[s], p => p[b][s])), '#fff', 1.5 * k, [4 * k, 4 * k]); line(ctx, ks.map(b => F.to(sidePx(shot, b)[s])), SIDE[s], 3 * k);
    }
    line(ctx, [r0, ...path(base, g)], SIDE[s], 3 * k); dot(ctx, r0, 3.5 * k, '#211D2E'); dot(ctx, q, 5 * k, SIDE[s]);
    tag(ctx, row.plain ? (s === 'L' ? '왼쪽' : '오른쪽') : `${s === 'L' ? '왼쪽' : '오른쪽'} ${row.unit === '%' ? Math.round(Math.max(0, row[s])) + '%' : Math.round(100 * Math.max(0, row[s]) / Math.max(row.L, row.R, 0.001)) + '%'}`, q[0] + (s === 'L' ? -26 : 26) * k, q[1] + (['browUp', 'eyeSoft', 'eyeTight'].includes(id) ? -26 : 30) * k, k, SIDE[s]);
  }
}

// 검사 중 거울 위 점: 지금 재고 있는 곳 (좌우 색). 화면 = object-fit:cover
export function drawTrack(cv, lm, w, h, id) {
  const cw = cv.width = cv.clientWidth * devicePixelRatio, ch = cv.height = cv.clientHeight * devicePixelRatio, ctx = cv.getContext('2d'), s = Math.max(cw / w, ch / h), k = devicePixelRatio;
  const to = ([x, y]) => [cw / 2 - (x - w / 2) * s, ch / 2 + (y - h / 2) * s];
  if (!KEY_OF[id]) return dot(ctx, to([lm[152].x * w, lm[152].y * h]), 6 * k, WARN);
  const p = sidePx({ lm, w, h }, KEY_OF[id]); for (const q of ['L', 'R']) dot(ctx, to(p[q]), 6 * k, SIDE[q]);
}

// 움직인 과정 그래프: 가로 = 시간, 세로 = 움직인 양. 두 선이 벌어진 만큼이 차이
export function procSVG(row) {
  const S = row.series; if (!S?.length || row.id === 'open') return '';
  const W = 300, H = 112, T = S[S.length - 1][0] || 1, mx = Math.max(...S.flatMap(x => [x[1], x[2]]), 0.1), X = t => 6 + t / T * (W - 12), Y = v => H - 20 - Math.max(0, v) / mx * (H - 32);
  const L = S.map(x => `${X(x[0]).toFixed(1)},${Y(x[1]).toFixed(1)}`), R = S.map(x => `${X(x[0]).toFixed(1)},${Y(x[2]).toFixed(1)}`);
  return `<svg class="procG" viewBox="0 0 ${W} ${H}" role="img" aria-label="시간에 따라 좌우가 움직인 양"><polygon points="${[...L, ...[...R].reverse()].join(' ')}" fill="currentColor" opacity=".1"/>`
    + `<line x1="6" x2="${W - 6}" y1="${H - 20}" y2="${H - 20}" stroke="currentColor" opacity=".25"/><polyline points="${L.join(' ')}" fill="none" stroke="${SIDE.L}" stroke-width="2.5" stroke-linejoin="round"/><polyline points="${R.join(' ')}" fill="none" stroke="${SIDE.R}" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<text x="6" y="${H - 5}" font-size="11" fill="currentColor" opacity=".7">시작</text><text x="${W - 6}" y="${H - 5}" font-size="11" text-anchor="end" fill="currentColor" opacity=".7">${T.toFixed(0)}초</text></svg>`;
}