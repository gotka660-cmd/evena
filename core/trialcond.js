// 사람 반복 시험(1차 10세션)의 촬영 조건: 세션마다 같은 자리·같은 빛인지 확인하고 값을 남긴다. 개발용.
// 기준은 정면 사진 가이드(core/guide.js G)와 같다. 밝기 ±20%는 크기 시험(S3)의 밝기 변화 폭과 같게 정했다. 기록을 보기 전에 고정(docs/decisions.md 2026-12-22).
// 거리 지표 = size: 두 눈동자(홍채 가운데) 사이 거리 ÷ 영상 너비. 홍채 크기나 얼굴 너비가 아니다.
import { check } from './guide.js';
import { KEYS } from './measure.js';
import { RE1, CLAIM_K, Z } from './change.js';


// pitchGate: 시범 세션 결과로 한 번만 정한다(높이 흔들림 SD ≥ 0.75° 이거나 두 번째 시범이 2분 안에 못 맞추면 기록용으로 내림). 10세션 시작 뒤에는 바꾸지 않는다
// yaw: 움직임 검사는 회마다 힘 뺀 얼굴과 비교하므로 정면 사진의 1°가 아니라 3°(12/22 녹화에서 편하게 정면을 봐도 1~3°로 잡힘, 기록을 모으기 전에 바꿈)
export const TC = { luma: 0.2, holdSec: 2, minFrames: 15, pitchGate: false /* 12/22 시범에서 높이 흔들림 0.77° ≥ 0.75° → 미리 정한 규칙대로 기록만 */, pilotPitchSD: 0.75, pilotMaxSec: 120, pilot: 'T', yaw: 3, noFrameSec: 6 };
const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const sdOf = a => { const v = a.filter(Number.isFinite), m = v.reduce((x, y) => x + y, 0) / (v.length || 1); return v.length > 1 ? Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / (v.length - 1)) : NaN; };
const r3 = v => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
const KEEP = ['size', 'pitch', 'yaw', 'roll', 'luma', 'lumaSide'];
// readFrame 결과들 → 저장할 조건(가운데 값) + 가만히 있는 동안의 흔들림(높이 °, 거리 %)
export const condOf = frames => ({ ...Object.fromEntries(KEEP.map(k => [k, r3(med(frames.map(f => f?.[k])))])),
  pitchSD: r3(sdOf(frames.map(f => f?.pitch))), sizeSD: r3(100 * sdOf(frames.map(f => f?.size)) / med(frames.map(f => f?.size))) });

// 지금 장면이 첫 세션과 같은 조건인지. first = 첫 세션의 cond (없으면 첫 세션이라 절대 조건만). 막히면 어느 쪽으로 얼마나 움직일지 말한다
export function condCheck(f, first = null) {
  const res = check({ ...f, expr: null }, first ? { pitch: first.pitch, size: first.size } : null);
  const bad = res.checks.filter(c => !c.ok && c.key !== 'mouth' && (TC.pitchGate || c.key !== 'pitch') && !(c.key === 'yaw' && Math.abs(f.yaw) <= TC.yaw)).map(c => ({ ...c, msg: c.msg.replace('휴대폰이', '카메라가') }));
  const lr = first && Number.isFinite(first.luma) ? f.luma / first.luma - 1 : 0;
  if (Math.abs(lr) > TC.luma) bad.push({ key: 'lumaFirst', msg: lr < 0 ? '첫 검사 때보다 어두워요. 같은 조명을 켜 주세요' : '첫 검사 때보다 밝아요. 같은 조명으로 맞춰 주세요' });
  const how = !bad.length || !first ? '' : bad[0].key === 'size' ? ` (첫 검사와 ${Math.round(Math.abs(f.size / first.size - 1) * 100)}% 차이, 5% 안으로)` : bad[0].key === 'pitch' ? ` (첫 검사와 ${Math.abs(f.pitch - first.pitch).toFixed(1)}° 차이, 1.5° 안으로)` : bad[0].key === 'lumaFirst' ? ` (첫 검사와 ${Math.round(Math.abs(lr) * 100)}% 차이, 20% 안으로)` : '';
  return { ok: !bad.length, keys: bad.map(b => b.key), text: bad.length ? bad[0].msg + how : '좋아요, 그대로 있어요' };
}

// 막힌 이유 이름
export const GATE_KO = { face: '얼굴', size: '거리', center: '위치', yaw: '좌우 돌림', roll: '기울임', pitch: '높이', light: '밝기', lightSide: '한쪽 그늘', lumaFirst: '첫 검사와 밝기' };
// 같은 사람의 첫 세션 조건(끝까지 간 시험 기록 중 가장 이른 것)
export const firstCond = (records, who) => (Array.isArray(records) ? records : []).find(r => r?.trial?.who === who && r.cond && !r.stopped && !r.aborted && !r.before)?.cond || null;

// 세션들의 조건이 첫 세션에서 얼마나 벗어났는지(%, 도). lumaOut = 밝기가 첫 측정과 20% 넘게 다른 측정 수(버리지 않고 세어 둔다)
export function condSpread(conds) {
  const c = conds.filter(Boolean); if (c.length < 2) return null; const a = c[0];
  const pct = k => Math.max(...c.map(x => Math.abs(x[k] / a[k] - 1))) * 100;
  return { n: c.length, size: pct('size'), luma: pct('luma'), pitch: Math.max(...c.map(x => Math.abs(x.pitch - a.pitch))), lumaSide: Math.max(...c.map(x => x.lumaSide)) * 100, lumaOut: c.filter(x => Math.abs(x.luma / a.luma - 1) > TC.luma).length };
}

// 카이제곱 아래 2.5% 값(자유도 df). 30까지 표, 그 위는 Wilson–Hilferty 근사
const CHI025 = [0.000982, 0.0506, 0.216, 0.484, 0.831, 1.237, 1.690, 2.180, 2.700, 3.247, 3.816, 4.404, 5.009, 5.629, 6.262, 6.908, 7.564, 8.231, 8.907, 9.591, 10.283, 10.982, 11.689, 12.401, 13.120, 13.844, 14.573, 15.308, 16.047, 16.791];
export const chi025 = df => (df <= 30 ? CHI025[df - 1] : df * (1 - 2 / (9 * df) - 1.96 * Math.sqrt(2 / (9 * df))) ** 3);
// 표준편차 95% 신뢰구간 위쪽 배수(표본 n개). n=10이면 1.83
export const sdUpper = n => (n > 1 ? Math.sqrt((n - 1) / chi025(n - 1)) : NaN);
const corr = (x, y) => { const p = x.map((v, i) => [v, y[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)); if (p.length < 3) return NaN; const mx = p.reduce((s, [a]) => s + a, 0) / p.length, my = p.reduce((s, [, b]) => s + b, 0) / p.length; let sxy = 0, sxx = 0, syy = 0; for (const [a, b] of p) { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; syy += (b - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : NaN; };

// 정면 사진의 반복 오차: 카메라로 찍은 지금 방식의 측정 중 from(YYYY-MM-DD) 이후. 측정 1회(3장 가운데 값) 사이의 흔들림
// 1차(1명)는 "앱 경계가 너무 작은가"만 본다: 잰 오차의 95% 위쪽 값이 앱 값보다 크면 small = true. 경계는 2차(5명) 뒤에 정한다
export function frontStats(sessions, from = '') {
  const list = (Array.isArray(sessions) ? sessions : []).filter(s => s?.src === 'camera' && s.ver?.metric && String(s.date) >= from);
  const up = sdUpper(list.length), luma = list.map(s => s.cond?.luma);
  return { n: list.length, days: new Set(list.map(s => String(s.date).slice(0, 10))).size, withCond: list.filter(s => s.cond).length, spread: condSpread(list.map(s => s.cond)), up,
    keys: KEYS.map(k => { const v = list.map(s => s.values?.[k]), s = sdOf(v), assumed = CLAIM_K * RE1[k] * Math.SQRT2; // assumed = 앱이 지금 쓰는 값(측정 1회끼리 비교할 때, core/change.js claimLimits)
      return { key: k, sd: s, mdc: Z * s, mdcHi: Z * s * up, assumed, small: Z * s * up > assumed, rLuma: corr(luma, v) }; }) };
}
