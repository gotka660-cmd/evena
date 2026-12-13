// 화면 표시 설정 — 측정 로직(core/measure.js)은 건드리지 않고 "어떻게 보여줄지"만 정한다.
// G3·G1 규칙: 통과 못 한 항목은 등급(좋음/살짝 보임/눈에 띔) 없이 "기록 전용"으로 보여준다.
// G3 판정(core/gate3.js) 결과가 나오면 여기 목록만 바꾼다. 바꿀 때 docs/decisions.md에 근거를 남긴다.
import { grade } from './measure.js';

export const GRADELESS = []; // 예: ['lip', 'tilt'] — 2026-12-09 현재 없음 (G3 재시험 전)

const WORDS = { good: ['좋음', 'var(--goodT)'], warn: ['살짝 보임', 'var(--warnT)'], bad: ['눈에 띔', 'var(--badT)'] };

// 항목 k의 값 v(크기)에 대한 표시 문구와 색. 등급 없는 항목은 '기록 전용'.
export function gradeLabel(k, v, gradeless = GRADELESS) {
  if (gradeless.includes(k)) return { word: '기록 전용', color: 'var(--sub)', graded: false };
  const [word, color] = WORDS[grade(k, v)];
  return { word, color, graded: true };
}
