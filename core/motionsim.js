// 움직임 검사 가상 기록 — 자동 시험·시연 모드·화면 흐름 점검용. 실제 사람 데이터가 아니다.
// 얼굴 좌표계(mm, u = 본인 왼쪽 +, v = 아래 +) 점을 바로 만든다.
import { ACTIONS, MT } from './motion.js';

const BASE = {
  browIn: { R: [-10, -8], L: [10, -8] }, browMid: { R: [-22, -12], L: [22, -12] }, browOut: { R: [-34, -8], L: [34, -8] },
  lidUp: { R: [-31, -1], L: [31, -1] }, lidLo: { R: [-31, 9], L: [31, 9] },
  corner: { R: [-24, 62], L: [24, 62] }, upLip: { R: [-12, 55], L: [12, 55] }, loLip: { R: [-12, 70], L: [12, 70] },
  ala: { R: [-17, 40], L: [17, 40] }, cheek: { R: [-45, 45], L: [45, 45] }, canth: { R: [-16, 2], L: [16, 2] },
  upC: [0, 55], loC: [0, 72], inUp: [0, 61], inLo: [0, 62], chin: [0, 115],
};
const clone = o => JSON.parse(JSON.stringify(o));
const sgn = s => (s === 'L' ? 1 : -1);

// 보통 사람(좌우 고름) 기본값. 바꿀 것만 넘긴다. 좌우 값 = 그쪽 움직임 크기.
export const NORMAL = {
  browUp: { L: 6, R: 6, inner: 0.8, outer: 1.1, widen: 0.3, mouth: { L: 0, R: 0 } },
  eyeSoft: { L: 95, R: 95 }, eyeTight: { L: 100, R: 100, mouth: { L: 0.5, R: 0.5 } },
  nose: { L: 2, R: 2 },
  smile: { L: 7, R: 7, angle: 50, eye: { L: 10, R: 10 }, lip: 2 },
  grin: { L: 10, R: 10, angle: 45, eye: { L: 20, R: 20 }, lip: 3, lo: 1 },
  pucker: { L: 5, R: 5, shift: 0 }, puff: { L: 3, R: 3 },
  open: { T: 35, dev: 0 }, jawL: { T: 8 }, jawR: { T: 8 },
};

function pose(id, a, kf) { // kf(side) = 0~1 동작 진행 (쪽마다 출발이 다를 수 있음)
  const P = clone(BASE);
  const mv = (key, s, du, dv) => { P[key][s][0] += du; P[key][s][1] += dv; };
  let k = kf();
  for (const s of ['L', 'R']) {
    k = kf(s);
    if (id === 'browUp') { const v = a[s] * k; mv('browIn', s, 0, -v * a.inner); mv('browMid', s, 0, -v); mv('browOut', s, 0, -v * a.outer); mv('lidUp', s, 0, -a.widen * k); mv('corner', s, 0, -a.mouth[s] * k); }
    if (id === 'eyeSoft' || id === 'eyeTight') { mv('lidUp', s, 0, 10 * a[s] / 100 * k); if (a.mouth) mv('corner', s, sgn(s) * a.mouth[s] * k * 0.6, -a.mouth[s] * k * 0.8); }
    if (id === 'nose') { mv('ala', s, 0, -a[s] * k); mv('upLip', s, 0, -a[s] * 0.5 * k); }
    if (id === 'smile' || id === 'grin') {
      const th = (a[`angle${s}`] ?? a.angle) * Math.PI / 180, v = a[s] * k;
      mv('corner', s, sgn(s) * v * Math.cos(th), -v * Math.sin(th)); mv('upLip', s, 0, -(a[`lip${s}`] ?? a.lip) * k);
      mv('lidUp', s, 0, 10 * a.eye[s] / 100 * k); mv('loLip', s, 0, (a.lo || 0) * k);
    }
    if (id === 'pucker') mv('corner', s, -sgn(s) * a[s] * k, 0);
    if (id === 'puff') mv('cheek', s, sgn(s) * a[s] * k, 0);
  }
  k = kf();
  if (id === 'pucker') P.upC[0] += a.shift * k;
  if (id === 'open') { P.chin[1] += a.T * k; P.chin[0] += a.dev * k + (a.mid || 0) * Math.sin(Math.PI * Math.min(1, k)); P.inLo[1] += a.T * 0.6 * k; }
  if (id === 'jawL') P.chin[0] += a.T * k;
  if (id === 'jawR') P.chin[0] -= a.T * k;
  return P;
}

// 가상 녹화: { id: frames } — frames = [{ t, phase, pts }] (analyzeAction 입력과 같은 모양)
export function simulate(over = {}, { fps = 15, noise = 0.08, shake = 0, seed = 7 } = {}) {
  let x = seed; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const jit = P => { for (const k in P) { if (Array.isArray(P[k])) { P[k][0] += rnd() * noise; P[k][1] += rnd() * noise; } else for (const s of ['L', 'R']) { P[k][s][0] += rnd() * noise; P[k][s][1] += rnd() * noise; } } return P; };
  const out = {};
  for (const a of ACTIONS) {
    const amp = { ...NORMAL[a.id], ...(over[a.id] || {}) }, fr = [];
    for (let t = -MT.restSec; t < 0; t += 1 / fps) fr.push({ t, phase: 'rest', pts: jit(pose(a.id, amp, () => 0)) });
    for (let t = 0; t < MT.actSec; t += 1 / fps) fr.push({ t, phase: 'act', pts: jit(pose(a.id, amp, s => Math.min(1, Math.max(0, t - (amp[`lag${s}`] || 0)) / 1.4) * (1 + shake * Math.sin(t * 9)))) });
    out[a.id] = fr;
  }
  return out;
}

// 시연 모드(?demo=coach)용 예시 사람: 웃을 때 본인 왼쪽이 약하고 오른쪽 눈이 같이 감김, 입 벌릴 때 턱이 왼쪽으로 비킴
export const DEMO_PERSON = {
  smile: { L: 4.6, R: 7.2, angle: 48, angleL: 30, eye: { L: 12, R: 34 }, lip: 2 },
  grin: { L: 6.5, R: 10.5, lagL: 0.3, angle: 44, angleL: 28, eye: { L: 18, R: 42 }, lip: 3.5, lo: 1 },
  browUp: { L: 4.2, R: 6.0, inner: 0.8, outer: 1.1, widen: 0.3, mouth: { L: 0, R: 0 } },
  open: { T: 34, dev: 4.2 },
  pucker: { L: 5, R: 5, lagR: 0.3 }, // 끝은 같지만 가는 동안 오른쪽이 늦음
};
