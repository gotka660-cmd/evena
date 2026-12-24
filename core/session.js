// 한 번의 측정으로 묶기: 3장의 가운데 값 + 흔들림 확인 + 신뢰 수준 + 버전 (docs/design/MEASUREMENT.md v0.2 2·7·12장)
import { KEYS } from './measure.js';
import { SD1, SHOTS_PER_SESSION, mdc } from './change.js';

// metric이 다른 기록은 서로 비교하지 않는다. 측정 방법이나 공식을 바꾸면 metric을 올린다.
export const VERSION = { app: '2026-12-16', model: 'mediapipe-face-landmarker/0.10.14', metric: '2-flip', threshold: '1' };
export const MAX_SHOTS = 5;      // 3장이 서로 다르면 5장까지 더 찍는다 (앱 설계값)
export const RANGE_K = 3.31;     // 3번 잰 값의 범위가 95%에서 넘지 않는 배수(표준화 범위 분포, n=3)
export const EFF_N = 2.2;        // 3장 가운데 값의 정밀도 ≈ 2.2장 평균 (가운데 값은 평균보다 조금 더 흔들린다)
export const GAP_K = 2;          // 원본·반전 차이가 1장 MDC의 2배를 넘으면 신뢰 수준을 낮춘다 (앱 설계값)

const signed = m => (m.side === 'L' ? 1 : -1) * m.v;
// 원본(a)과 좌우 반전본(b)의 measure() 결과 → 부호를 맞춘 평균과 둘의 차이
export function mergeFlip(a, b) {
  const values = {}, gap = {};
  for (const k of KEYS) { const x = signed(a[k]), y = -signed(b[k]); values[k] = (x + y) / 2; gap[k] = Math.abs(x - y); }
  return { values, gap };
}

// shots: [{ values, gap }] → 항목별 가운데 값·범위. 3장보다 많으면 서로 가장 가까운 3장을 쓴다.
export function combine(shots) {
  const values = {}, range = {}, over = [];
  for (const k of KEYS) {
    const v = shots.map(s => s.values[k]).sort((a, b) => a - b); let i = 0;
    for (let j = 1; j + 2 < v.length; j++) if (v[j + 2] - v[j] < v[i + 2] - v[i]) i = j;
    const t = v.slice(i, i + 3); values[k] = t[Math.floor(t.length / 2)]; range[k] = t[t.length - 1] - t[0];
    if (range[k] > RANGE_K * SD1[k]) over.push(k);
  }
  const far = KEYS.some(k => shots.reduce((a, s) => a + (s.gap?.[k] ?? 0), 0) / shots.length > GAP_K * mdc(k, 1));
  return { values, range, over, confidence: over.length ? 'low' : shots.length > SHOTS_PER_SESSION || far ? 'medium' : 'high' };
}
// 한 장 더 필요한지
export const needMore = shots => shots.length < SHOTS_PER_SESSION || (shots.length < MAX_SHOTS && combine(shots).over.length > 0);

// 저장할 기록. src: 'camera' | 'upload'(참고용)
export function makeSession(shots, date, src = 'camera') {
  const c = combine(shots);
  const cs = shots.map(s => s.cond).filter(Boolean), md = a => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? Math.round(v[v.length >> 1] * 1000) / 1000 : null; };
  const cond = cs.length ? Object.fromEntries(Object.keys(cs[0]).map(k => [k, md(cs.map(c => c[k]))])) : undefined; // 촬영 조건(거리·높이·밝기). 측정값에는 쓰지 않는다
  return { date, n: EFF_N, shots: shots.length, ...(cond ? { cond } : {}), values: c.values, range: c.range, gap: Object.fromEntries(KEYS.map(k => [k, shots.reduce((a, s) => a + (s.gap?.[k] ?? 0), 0) / shots.length])), confidence: src === 'upload' ? 'reference' : c.confidence, src, ver: VERSION };
}
export const isCurrent = s => s.ver?.metric === VERSION.metric;
// 변화 비교에 쓰는 기록: 지금 측정 방법 + 카메라로 찍은 것만
export const comparable = list => list.filter(s => isCurrent(s) && s.src !== 'upload');
export const CONF_TEXT = { high: '세 장이 서로 잘 맞았어요.', medium: '사진끼리 조금 달라서 참고해서 봐 주세요.', low: '사진마다 차이가 커요. 다시 찍으면 더 잘 볼 수 있어요.', reference: '올린 사진으로 본 참고용이에요. 변화 기록에는 넣지 않아요.' };