// 인식 엔진의 흔들림을 줄이는 측정 후보 (docs/design/MEASUREMENT.md v0.2 2장). 측정 공식은 core/measure.js 그대로 쓴다.
// 시험용 비교 모음(tests/stagea2.html). 앱은 이 가운데 '두 번 재기'를 쓴다 — docs/decisions.md 「측정 검증 기준 v0.2」
import { detect, flipped } from './engine.js';
import { KEYS, shotFromLandmarks, frontalize, measure } from './measure.js';

export const CROP = { margin: 2, size: 768 };

// 정지 사진 1장 → 부호 있는 값(본인 왼쪽 = +). 얼굴이 없으면 null
export async function plain(c) {
  const r = await detect(c); if (!r) return null;
  const m = measure(shotFromLandmarks(frontalize(r.face, c.width, c.height, r.matrix), c.width, c.height));
  return Object.fromEntries(KEYS.map(k => [k, (m[k].side === 'L' ? 1 : -1) * m[k].v]));
}

// 얼굴 점 범위를 기준으로 고정 여백·고정 크기로 잘라낸 캔버스
export async function cropFace(c) {
  const r = await detect(c); if (!r) return null;
  const xs = r.face.map(p => p.x * c.width), ys = r.face.map(p => p.y * c.height);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.max(x1 - x0, y1 - y0) * CROP.margin;
  const o = document.createElement('canvas'); o.width = o.height = CROP.size;
  const g = o.getContext('2d'), k = CROP.size / s; g.fillStyle = '#888'; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = 'high';
  g.setTransform(k, 0, 0, k, -((x0 + x1) / 2 - s / 2) * k, -((y0 + y1) / 2 - s / 2) * k); g.drawImage(c, 0, 0);
  return o;
}

// 원본과 좌우 반전본을 각각 재서 평균 (앱이 쓰는 방법, core/session.js mergeFlip과 같은 계산)
export async function twice(c) { const a = await plain(c), b = await plain(flipped(c)); return a && b ? Object.fromEntries(KEYS.map(k => [k, (a[k] - b[k]) / 2])) : null; }

export const METHODS = {
  '현재 방식': plain,
  '두 번 재기': twice,
  '얼굴 잘라 재기': async c => { const o = await cropFace(c); return o && plain(o); },
  '잘라서 두 번 재기': async c => { const o = await cropFace(c); return o && twice(o); },
};