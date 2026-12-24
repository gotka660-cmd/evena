// 화면 표시 설정 — 측정 로직(core/measure.js)은 건드리지 않고 "어떻게 보여줄지"만 정한다.
// G3·G1 규칙: 통과 못 한 항목은 등급(조금/살짝 보임/눈에 띔) 없이 "기록 전용"으로 보여준다.
// G3 판정(core/gate3.js) 결과가 나오면 여기 목록만 바꾼다. 바꿀 때 docs/decisions.md에 근거를 남긴다.
import { grade, TH } from './measure.js';

export const GRADELESS = []; // 예: ['lip', 'tilt'] — 2026-12-09 현재 없음 (G3 재시험 전)

const WORDS = { good: ['조금', 'var(--goodT)'], warn: ['살짝 보임', 'var(--warnT)'], bad: ['눈에 띔', 'var(--badT)'] };

// 항목 k의 값 v(크기)에 대한 표시 문구와 색. 등급 없는 항목은 '기록 전용'.
export function gradeLabel(k, v, gradeless = GRADELESS) {
  if (gradeless.includes(k)) return { word: '기록 전용', color: 'var(--sub)', graded: false };
  const [word, color] = WORDS[grade(k, v)];
  return { word, color, graded: true };
}

// 방향 문구와 색 (docs/design/components.md 방향 슬라이더): 왼쪽 accent, 오른쪽 primary, 거의 같음 measure
// v = 부호 있는 값, + = 본인 왼쪽이 높음(눈·눈썹·입) 또는 왼쪽으로 치우침(코·턱)
export const nearSame = (k, v) => Math.abs(v) < TH[k].t * 0.15; // 거의 같음 = 항목 기준의 15% 미만 (앱 설계값)
export const dirColor = (k, v) => (nearSame(k, v) ? 'var(--evena-measure)' : v > 0 ? 'var(--evena-accent)' : 'var(--evena-primary)');
export const dirText = (k, v) => (nearSame(k, v) ? '<span style="color:var(--ink)">좌우 비슷해요</span>' : `${v > 0 ? '왼쪽' : '오른쪽'} ${['nose', 'chin'].includes(k) ? (v > 0 ? '←' : '→') : '↑'} ${gradeLabel(k, Math.abs(v)).word.replace('좋음', '조금')}`);
