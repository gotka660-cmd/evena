// 거울 화면 위 표시: 만질 곳에 동그라미, 움직일 쪽에 화살표, 다른 곳을 만지면 손끝에서 만질 곳으로 화살표.
// 좌표는 카메라 원본 프레임(px). 거울 반전은 화면 CSS가 영상과 똑같이 한다. 원본에서 본인 왼쪽 = 오른쪽(+x).
import { spotsOf, centersOf } from './handcheck.js';

const COL = { idle: '#2f6bff', good: '#12b76a', warn: '#ff7a1a' };
const FROM = { brow: { R: 105, L: 334 }, forehead: { R: 103, L: 332 }, mouthCorner: { R: 61, L: 291 }, mouthSide: { R: 61, L: 291 }, cheek: { R: 50, L: 280 }, chin: { R: 152, L: 152 }, eye: { R: 33, L: 263 } };
const DIR = { up: () => [0, -1], down: () => [0, 1], upOut: s => [s === 'L' ? 0.8 : -0.8, -0.6], toL: () => [1, 0], toR: () => [-1, 0] };
const n = v => Math.round(v * 10) / 10;

function arrow([x1, y1], [x2, y2], w, col) {
  const a = Math.atan2(y2 - y1, x2 - x1), h = w * 2.6, p = d => `${n(x2 - h * Math.cos(a + d))},${n(y2 - h * Math.sin(a + d))}`, e = [x2 - h * 0.7 * Math.cos(a), y2 - h * 0.7 * Math.sin(a)];
  const line = (c, k) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(e[0])}" y2="${n(e[1])}" stroke="${c}" stroke-width="${n(w * k)}" stroke-linecap="round"/>`;
  return line('#fff', 1.7) + line(col, 1) + `<polygon points="${n(x2)},${n(y2)} ${p(0.5)} ${p(-0.5)}" fill="${col}" stroke="#fff" stroke-width="${n(w * 0.35)}" stroke-linejoin="round"/>`;
}

// fig = 단계 그림, face = 얼굴 점(0~1), res = 손 판정 결과(없으면 기본 색) → SVG 안쪽 문자열 ('' = 표시할 것 없음)
export function overlaySVG(fig, face, W, H, res) {
  if (!fig || !face) return '';
  const X = i => [face[i].x * W, face[i].y * H], a = X(234), b = X(454), fw = Math.hypot(a[0] - b[0], a[1] - b[1]), lw = fw * 0.02, out = [];
  const spots = spotsOf(fig);
  spots.forEach((s, i) => {
    const st = res?.spots?.[i], col = res?.ok ? COL.good : st?.on === false && st.tip ? COL.warn : COL.idle, pts = centersOf(s).map(c => [c.reduce((v, k) => v + X(k)[0], 0) / c.length, c.reduce((v, k) => v + X(k)[1], 0) / c.length]), r = fw * 0.095;
    for (const [x, y] of pts) out.push(`<circle class="ovSpot" cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${col}" fill-opacity=".18" stroke="#fff" stroke-width="${n(lw * 1.8)}"/><circle class="ovSpot" cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" stroke="${col}" stroke-width="${n(lw)}"/>`);
    if (st?.on === false && st.tip) { // 다른 곳을 만지는 중: 손끝 → 가장 가까운 동그라미
      const t = [st.tip[0] * W, st.tip[1] * H], c = pts.reduce((m, q) => (Math.hypot(q[0] - t[0], q[1] - t[1]) < Math.hypot(m[0] - t[0], m[1] - t[1]) ? q : m)), d = Math.hypot(c[0] - t[0], c[1] - t[1]);
      if (d > r * 1.4) out.push(arrow(t, [c[0] - (c[0] - t[0]) / d * r, c[1] - (c[1] - t[1]) / d * r], lw * 1.3, COL.warn));
    }
  });
  const wrong = res?.spots?.some(s => s.on === false && s.tip);
  if (!wrong) for (const q of fig.arrow || []) {
    const i = FROM[q.at]?.[q.side || 'L'], d = DIR[q.dir]?.(q.side); if (i == null || !d) continue; // 'circle'은 동그라미로 충분
    const [x, y] = X(i), g = fw * 0.04, len = fw * (spots.length ? 0.24 : 0.2);
    out.push(arrow([x + d[0] * g, y + d[1] * g], [x + d[0] * (g + len), y + d[1] * (g + len)], lw, res?.ok ? COL.good : COL.idle));
  }
  return out.join('');
}
