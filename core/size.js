// 얼굴 크기 비율 (시험판, lab 전용) — 기준은 docs/decisions.md 「2026-12-21 얼굴 크기·붓기 측정」.
// 얼굴 너비를 두 눈 바깥 끝 사이 거리로 나눈다. 붓거나 빠져도 눈 바깥 끝 뼈 간격은 거의 그대로라서 자로 쓴다.
// mm가 아니라 비율이다. 좌우를 따로 재지 않으므로 거울 사진이어도 값이 같다.
import { frontalize } from './measure.js';

export const SIZE = {
  cheekW: { n: '볼 너비', gate: 1.6 },
  jawW: { n: '턱 너비', gate: 1.6 },
  lowerA: { n: '아래 얼굴 넓이', gate: 3.2 },
};
export const SIZE_KEYS = Object.keys(SIZE);
export const EDGE = { eye: [33, 263], cheekW: [234, 454], jawW: [172, 397] };
// 볼 → 턱 끝 → 반대쪽 볼 (얼굴 윤곽선 아래쪽)
const LOWER = [454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234];

// lm: 정규화 랜드마크, w·h: 사진 크기, M: 얼굴 변환 행렬(있으면 고개 각도를 정면으로 보정)
export function sizeOf(lm, w, h, M) {
  const q = frontalize(lm, w, h, M), p = i => [q[i].x * w, q[i].y * h];
  const d = ([a, b]) => { const A = p(a), B = p(b); return Math.hypot(A[0] - B[0], A[1] - B[1]); };
  const eye = d(EDGE.eye), P = LOWER.map(p);
  const area = Math.abs(P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  return { cheekW: d(EDGE.cheekW) / eye, jawW: d(EDGE.jawW) / eye, lowerA: area / eye ** 2, near: eye / w };
}

// ── 2차 방법: 사진의 실제 피부 경계. 인식 점은 찾을 줄과 범위를 정하는 데만 쓴다 (1차는 얼굴형을 평균 쪽으로 맞춰 버려 불합격)
const med = xs => { const a = [...xs].sort((p, q) => p - q), n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : NaN; };
export const ROWS = 15;
// canvas: 사진, lm: 정규화 랜드마크 → { cheekW, jawW, ok: 경계를 찾은 줄의 비율 }
export function edgeSize(canvas, lm) {
  const w = canvas.width, h = canvas.height, img = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const P = i => [lm[i].x * w, lm[i].y * h];
  let A = P(EDGE.eye[0]), B = P(EDGE.eye[1]); if (A[0] > B[0]) [A, B] = [B, A];
  const eye = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = [(B[0] - A[0]) / eye, (B[1] - A[1]) / eye], uy = [-ux[1], ux[0]], O = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const to = p => [(p[0] - O[0]) * ux[0] + (p[1] - O[1]) * ux[1], (p[0] - O[0]) * uy[0] + (p[1] - O[1]) * uy[1]];
  // 얼굴 좌표 (u, v)의 색. 세로로 5점을 평균해 잡티를 줄인다
  const at = (u, v) => { const s = [0, 0, 0]; let n = 0; for (let k = -2; k <= 2; k++) { const vv = v + k * eye * .006, x = Math.round(O[0] + u * ux[0] + vv * uy[0]), y = Math.round(O[1] + u * ux[1] + vv * uy[1]); if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = (y * w + x) * 4; s[0] += img[i]; s[1] += img[i + 1]; s[2] += img[i + 2]; n++; } return n ? s.map(a => a / n) : null; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const side = (sg, e, v) => { // 한쪽 경계: 안쪽 피부색과의 차이가 가장 크게 뛰는 곳
    const step = Math.max(1, eye * .004), win = 6, ref = [0, 0, 0]; let n = 0;
    for (let u = e * .68; u < e * .84; u += step) { const c = at(sg * u, v); if (c) { c.forEach((x, i) => ref[i] += x); n++; } }
    if (!n) return null; ref.forEach((x, i) => ref[i] = x / n);
    const us = [], D = []; for (let u = e * .8; u < e * 1.25; u += step) { const c = at(sg * u, v); if (!c) break; us.push(u); D.push(dist(c, ref)); }
    let best = -1, bi = -1; const J = D.map((_, i) => { if (i < win || i + win >= D.length) return -1; let a = 0, b = 0; for (let k = 1; k <= win; k++) { a += D[i - k]; b += D[i + k]; } return (b - a) / win; });
    J.forEach((j, i) => { if (j > best) { best = j; bi = i; } });
    if (best < 12) return null; // 배경과 피부색이 거의 같으면 못 찾은 것으로 본다
    const l = J[bi - 1], r = J[bi + 1], q = l - 2 * best + r;
    return us[bi] + (q ? Math.max(-.5, Math.min(.5, (l - r) / (2 * q))) : 0) * step;
  };
  const noseV = to(P(2))[1], [jl, jr] = EDGE.jawW.map(i => to(P(i))), [cl, cr] = EDGE.cheekW.map(i => to(P(i))), jawV = (jl[1] + jr[1]) / 2;
  const marks = [], px = (u, v) => ({ x: (O[0] + u * ux[0] + v * uy[0]) / w, y: (O[1] + u * ux[1] + v * uy[1]) / h }); // 화면에 보여 줄 경계 위치(0~1)
  const width = (l, r, v0, v1) => { const L = [], R = []; for (let i = 0; i < ROWS; i++) { const v = v0 + (v1 - v0) * i / (ROWS - 1), a = side(-1, Math.abs(l[0]), v), b = side(1, Math.abs(r[0]), v); if (a) { L.push(a); marks.push(px(-a, v)); } if (b) { R.push(b); marks.push(px(b, v)); } } return { w: (med(L) + med(R)) / eye, ok: Math.min(L.length, R.length) / ROWS }; };
  const c = width(cl, cr, noseV * .35, noseV * .9), j = width(jl, jr, noseV + (jawV - noseV) * .87, jawV);
  return { cheekW: c.w, jawW: j.w, okCheek: c.ok, okJaw: j.ok, near: eye / w, marks };
}

export const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
export const sd = xs => { const m = mean(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1)); };
export const cv = xs => sd(xs) / mean(xs) * 100; // 평균 대비 흔들림(%)

// 하기 전 사진들과 한 뒤 사진들 → 변화(%). 빠지면 음수
export const changePct = (before, after) => (mean(after) / mean(before) - 1) * 100;
