// 얼굴 크기 채점 (시험판, lab·tests 전용): 저장 사진(tests/sizereal.html)과 휴대폰 촬영(lab/size.html)이 같은 변형을 쓴다.
// 기준은 docs/decisions.md 2026-12-21. 결과를 보고 바꾸지 않는다.
import { detect, flipped } from './engine.js';
import { EDGE, SIZE, edgeSize, cv, mean } from './size.js';

const canvasLike = c => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; return o; };
const tf = (c, f, filter = 'none') => { const o = canvasLike(c), x = o.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, o.width, o.height); x.filter = filter; f(x, c.width, c.height); x.drawImage(c, 0, 0); return o; };
// 밝기는 픽셀을 직접 바꾼다 (아이폰 Safari는 canvas filter를 지원하지 않아 그대로 두면 시험이 거저 통과된다)
const bright = k => c => { const o = canvasLike(c), x = o.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, o.width, o.height), a = d.data; for (let i = 0; i < a.length; i += 4) { a[i] *= k; a[i + 1] *= k; a[i + 2] *= k; } x.putImageData(d, 0, 0); return o; };
const ramp = (y, a, b) => { const t = Math.min(1, Math.max(0, (y - a) / ((b - a) || 1))); return t * t * (3 - 2 * t); };

// 얼굴 가장자리만 k만큼 넓힌다. 눈·코·입 안쪽은 그대로 두고 가장자리에서만 늘려 붓기처럼 만든다.
export function widen(c, lm, key, k) {
  const X = i => lm[i].x * c.width, Y = i => lm[i].y * c.height, [a, b] = EDGE[key];
  const l = Math.min(X(a), X(b)), r = Math.max(X(a), X(b)), mid = (l + r) / 2;
  const inL = key === 'jawW' ? Math.min(X(61), X(291)) : Math.min(X(33), X(263)), inR = key === 'jawW' ? Math.max(X(61), X(291)) : Math.max(X(33), X(263));
  // 픽셀 줄마다 직접 늘린다. drawImage를 수천 번 부르면 휴대폰 브라우저가 메모리 부족으로 페이지를 다시 연다 (2026-12-21)
  const o = canvasLike(c), x = o.getContext('2d'), W = c.width; x.drawImage(c, 0, 0);
  const D = x.getImageData(0, 0, W, c.height), px = D.data, row = new Uint8ClampedArray(W * 4);
  const eyeY = (Y(33) + Y(263)) / 2, noseY = Y(2), jawY = Math.min(Y(a), Y(b)), browY = Math.min(Y(105), Y(334));
  for (let y = 0; y < c.height; y++) {
    const g = key === 'jawW' ? ramp(y, noseY, (noseY + jawY) / 2 + (jawY - noseY) * .35) : ramp(y, browY - (eyeY - browY) * 2, browY) * (1 - ramp(y, noseY, jawY));
    if (g < .001) continue;
    const eL = (mid - l) * k * g, eR = (r - mid) * k * g, at = y * W * 4; row.set(px.subarray(at, at + W * 4));
    for (let i = 0; i < W; i++) {
      const u = i + .5; if (u >= inL && u <= inR) continue;
      let s = u < l - eL ? u + eL : u < inL ? l + (u - l + eL) * (inL - l) / (inL - l + eL) : u <= r + eR ? inR + (u - inR) * (r - inR) / (r - inR + eR) : u - eR;
      s = Math.min(W - 1, Math.max(0, s - .5)); const j = Math.min(W - 2, Math.floor(s)), f = s - j;
      for (let q = 0; q < 3; q++) px[at + i * 4 + q] = row[j * 4 + q] * (1 - f) + row[j * 4 + 4 + q] * f;
    }
  }
  x.putImageData(D, 0, 0);
  return o;
}
export const COND = [['좌우 반전', flipped], ['크기 0.7배', c => tf(c, (x, w, h) => { x.translate(w * .15, h * .15); x.scale(.7, .7); })], ['밝기 +20%', bright(1.2)], ['밝기 −20%', bright(.8)]];
export const ROW_MIN = 0.8; // 경계를 찾은 줄이 이보다 적으면 다시 찍는다
const KEYS = ['cheekW', 'jawW'], free = c => { c.width = c.height = 0; }; // 아이폰은 캔버스를 바로 비워야 메모리를 돌려준다

// 사진 1장 채점 → 숫자만 (JSON으로 남길 수 있다). 얼굴을 못 읽으면 null
export async function gradeOne(c) {
  const d = await detect(c); if (!d) return null;
  const v = edgeSize(c, d.face), pct = async o => { await new Promise(f => setTimeout(f)); const r = await detect(o), s = r && edgeSize(o, r.face); free(o); return Object.fromEntries(KEYS.map(k => [k, s ? (s[k] / v[k] - 1) * 100 : null])); };
  const cond = []; for (const [, f] of COND) cond.push(await pct(f(c)));
  const wide = {}; for (const k of KEYS) wide[k] = (await pct(widen(c, d.face, k, .04)))[k];
  return { v: { cheekW: v.cheekW, jawW: v.jawW }, cond, wide };
}

// 사진들의 숫자 → 너비마다 합격 여부
export function gradeAll(list) {
  const num = x => (Number.isFinite(x) ? x : NaN); // 못 읽은 값은 null로 남으니 0으로 세지 않게 한다
  return Object.fromEntries(KEYS.map(k => {
    const values = list.map(s => num(s.v[k])), w = list.map(s => num(s.wide[k]));
    const noise = cv(values), seen = w.filter(x => x > 0).length / w.length, ratio = mean(w) / 4;
    const moved = Math.max(...COND.map((_, i) => mean(list.map(s => Math.abs(num(s.cond[i][k])))))); // NaN이 있으면 비교가 거짓 → 불합격
    const s1 = noise <= SIZE[k].gate, s2 = seen >= .9 && ratio >= .5 && ratio <= 1.5, s3 = moved <= 1;
    return [k, { noise, seen, ratio, moved, s1, s2, s3, ok: s1 && s2 && s3, values }];
  }));
}