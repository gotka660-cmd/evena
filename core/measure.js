// 얼굴 비대칭 측정 핵심 모듈 — 화면과 분리. 입력: 랜드마크 좌표, 출력: 항목별 mm/° 값과 방향.
// 근거와 기준값: ../../face-dashboard/analysis-criteria.md
//
// 좌표 규칙
// - 사진은 항상 '남이 보는 모습'(본인 오른쪽 = 사진 왼쪽)으로 정규화된 상태라고 가정한다.
//   거울처럼 저장된 셀카는 측정 전에 좌우를 뒤집어서 넣어야 한다.
// - 얼굴 좌표계: 중심선 기준. u = 본인 왼쪽 방향(+), v = 아래(+). 단위 px.
// - side: 'L' = 본인 왼쪽, 'R' = 본인 오른쪽.

export const IRIS_MM = 11.7; // 성인 홍채(각막) 가로 지름 평균, Rüfer 2005

// 눈에 띄는 기준(t) — 논문 근거. 판정 경계 50%와 점수 공식은 앱 설계값.
export const TH = {
  eye: { no: 1, n: '눈 높이 차이', t: 2, u: 'mm' },
  brow: { no: 2, n: '눈썹 높이 차이', t: 3.5, u: 'mm' },
  lip: { no: 3, n: '입꼬리 높이 차이', t: 3, u: 'mm' },
  tilt: { no: 4, n: '입 기울기', t: 4, u: '°' },
  nose: { no: 5, n: '코끝 치우침', t: 4, u: 'mm' },
  chin: { no: 6, n: '턱끝 치우침', t: 6, u: 'mm' },
};
export const KEYS = Object.keys(TH);

export const grade = (k, v) => { const r = v / TH[k].t; return r >= 1 ? 'bad' : r >= 0.5 ? 'warn' : 'good'; };
// 항목 점수 = 100 × (1 − r/3), r = 측정값/기준 (최대 3). 종합 = 평균.
export const scoreOf = m => Math.round(KEYS.reduce((a, k) => a + 100 * (1 - Math.min(m[k].v / TH[k].t, 3) / 3), 0) / KEYS.length);

// MediaPipe Face Landmarker(478점) 인덱스
export const IDX = {
  mid: [9, 8, 168, 6, 197, 2, 164, 0], // 미간~윗입술 중앙: 중심선 추정용 (코끝·턱끝은 측정 대상이라 제외)
  eyes: [468, 473], // 홍채 중심 (시선에 따라 움직임 → 좌표계 원점·눈 사이 거리용)
  eyeCorners: [[33, 133], [263, 362]], // 눈 바깥·안쪽 끝. 두 점의 중점 = 눈 위치 (시선과 무관)
  irisEdges: [[469, 471], [474, 476]], // 홍채 가로 양끝
  brows: [105, 334],
  mouth: [61, 291],
  nose: 1,
  chin: 152,
  jaw: [172, 397],
  cheek: [234, 454],
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = v => Math.hypot(v[0], v[1]);

// 정규화 좌표(0~1) 랜드마크 → 측정에 쓰는 점(px)과 mm/px 환산값
export function shotFromLandmarks(lm, w, h) {
  const p = i => [lm[i].x * w, lm[i].y * h];
  const irisPx = IDX.irisEdges.reduce((a, [i, j]) => a + len(sub(p(i), p(j))), 0) / 2;
  return {
    w, h, irisPx, mm: IRIS_MM / irisPx,
    pts: {
      mid: IDX.mid.map(p), eyes: IDX.eyes.map(p), brows: IDX.brows.map(p), mouth: IDX.mouth.map(p),
      eyeC: IDX.eyeCorners.map(([a, b]) => { const A = p(a), B = p(b); return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; }),
      nose: p(IDX.nose), chin: p(IDX.chin), jaw: IDX.jaw.map(p), cheek: IDX.cheek.map(p),
    },
  };
}

// 고개 각도 보정 (G3 4차 뒤 추가 — docs/decisions.md 「G3 4차」).
// 3차원 랜드마크를 머리 회전의 역회전으로 정면으로 돌린다. M = MediaPipe 얼굴 변환 행렬(4×4, 열 우선).
// 이미지 좌표(x 오른쪽, y 아래, z 작을수록 카메라에 가까움, 단위 ≈ 가로폭) → 카메라 좌표(x 오른쪽, y 위, z 카메라 쪽)로 바꿔 회전한다.
// 측정 공식은 그대로 두고, 입력 점만 바꾼다. 결과는 같은 형식(정규화 좌표)의 랜드마크.
export function frontalize(lm, w, h, M) {
  if (!M) return lm;
  const col = j => { const v = [M[j * 4], M[j * 4 + 1], M[j * 4 + 2]], n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const C = [col(0), col(1), col(2)]; // R의 열 = 정면 얼굴 축이 카메라 좌표에서 향하는 방향
  const P = lm.map(p => [p.x * w, -p.y * h, -(p.z ?? 0) * w]);
  const c = [0, 1, 2].map(i => P.reduce((a, p) => a + p[i], 0) / P.length);
  return P.map(p => {
    const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    const f = C.map(a => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]); // Rᵀ·d
    return { x: (f[0] + c[0]) / w, y: -(f[1] + c[1]) / h, z: -(f[2] + c[2]) / w };
  });
}

// 중심선(최소제곱 직선 x = a·y + b)과 동공선 높이를 원점으로 하는 얼굴 좌표계
export function frameOf(P) {
  let n = P.mid.length, sx = 0, sy = 0, syy = 0, sxy = 0;
  for (const [x, y] of P.mid) { sx += x; sy += y; syy += y * y; sxy += x * y; }
  const a = (n * sxy - sx * sy) / ((n * syy - sy * sy) || 1), b = (sx - a * sy) / n;
  const l = Math.hypot(a, 1), d = [a / l, 1 / l], ux = [d[1], -d[0]];
  const m = [(P.eyes[0][0] + P.eyes[1][0]) / 2, (P.eyes[0][1] + P.eyes[1][1]) / 2], p0 = [a * m[1] + b, m[1]];
  const t = (m[0] - p0[0]) * d[0] + (m[1] - p0[1]) * d[1], O = [p0[0] + d[0] * t, p0[1] + d[1] * t];
  return {
    O, d, ipd: len(sub(P.eyes[0], P.eyes[1])),
    to: p => { const q = sub(p, O); return [q[0] * ux[0] + q[1] * ux[1], q[0] * d[0] + q[1] * d[1]]; },
    from: ([u, v]) => [O[0] + u * ux[0] + v * d[0], O[1] + u * ux[1] + v * d[1]],
  };
}

// 본인 기준 R/L 쌍 (u가 작은 쪽 = 본인 오른쪽)
export function pairs(P, f) {
  const o = {};
  for (const k of ['eyes', 'eyeC', 'brows', 'mouth', 'jaw', 'cheek']) {
    if (!P[k]) continue;
    const [a, b] = P[k].map(f.to);
    o[k] = a[0] < b[0] ? { R: a, L: b } : { R: b, L: a };
  }
  return o;
}

export function measure(shot) {
  const f = frameOf(shot.pts), q = pairs(shot.pts, f), mm = shot.mm;
  const higher = ({ R, L }) => { const dv = R[1] - L[1]; return { v: Math.abs(dv) * mm, side: dv > 0 ? 'L' : 'R' }; };
  const dR = q.eyes.R[1] - q.brows.R[1], dL = q.eyes.L[1] - q.brows.L[1]; // 눈동자→눈썹 거리
  const ang = (p, r) => Math.atan2(r[1] - p[1], r[0] - p[0]) * 180 / Math.PI;
  const tl = ang(q.mouth.R, q.mouth.L) - ang(q.eyes.R, q.eyes.L); // 동공선 대비 입꼬리선
  const nz = f.to(shot.pts.nose), cz = f.to(shot.pts.chin);
  const dev = u => ({ v: Math.abs(u) * mm, side: u > 0 ? 'L' : 'R' });
  const ratio = ({ R, L }) => Math.abs(-R[0] - L[0]) / ((L[0] - R[0]) / 2) * 100;
  const yR = nz[0] - q.cheek.R[0], yL = q.cheek.L[0] - nz[0];
  return {
    eye: higher(q.eyes),
    brow: { v: Math.abs(dR - dL) * mm, side: dR > dL ? 'R' : 'L' },
    lip: higher(q.mouth),
    tilt: { v: Math.abs(tl), side: tl > 0 ? 'R' : 'L' },
    nose: dev(nz[0]),
    chin: dev(cz[0]),
    jaw: ratio(q.jaw), // 참고 지표(%), 근거 기준 없음
    cheek: ratio(q.cheek),
    yaw: (yR - yL) / (yR + yL), // 고개 좌우 회전 추정 (0 = 정면)
    eyeC: q.eyeC ? higher(q.eyeC) : null, // 비교용: 눈꼬리 기준 눈 높이 차이
  };
}

// 촬영 품질 — 측정을 믿기 어려운 사진을 걸러낸다 (경계값은 앱 설계값)
export function quality(shot, m) {
  const issues = [];
  if (Math.abs(m.yaw) > 0.08) issues.push('고개가 좌우로 돌아가 있어요');
  if (shot.irisPx < 8) issues.push('얼굴이 너무 작게 찍혔어요');
  return issues;
}

// 반복 측정 요약: 같은 사람 여러 장 → 평균·표준편차·범위, 통과 조건 = 표준편차 ≤ 기준의 1/4
export function summarize(list) {
  const out = {};
  for (const k of KEYS) {
    // 방향을 부호로 반영해야 좌우가 뒤집히는 흔들림도 오차로 잡힌다 (L = +)
    const xs = list.map(m => (m[k].side === 'L' ? 1 : -1) * m[k].v);
    const n = xs.length, mean = xs.reduce((a, b) => a + b, 0) / n;
    const sd = n > 1 ? Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1)) : NaN;
    const gate = TH[k].t / 4;
    out[k] = { n, mean, sd, range: Math.max(...xs) - Math.min(...xs), gate, pass: n > 1 ? sd <= gate : null };
  }
  return out;
}
