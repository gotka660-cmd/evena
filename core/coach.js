// 촬영이 오래 안 될 때 요령 안내: 프레임마다 막힌 조건을 세고, 일정 시간이 지나면 가장 자주 막힌 조건의 요령을 보여준다.
// 화면 한가운데 안내(hint)는 "지금 무엇을 고칠지", 이 요령은 "왜 계속 안 되는지"를 말한다.
export const COACH_AFTER_MS = 10000;

export const TIPS = {
  face: '얼굴 전체가 화면에 들어오게 휴대폰을 조금 멀리 들어 주세요.',
  center: '휴대폰을 얼굴 정면에 두고, 화면의 타원 안에 얼굴을 맞춰 주세요.',
  yaw: '코끝이 휴대폰 카메라를 똑바로 향하게 해 주세요. 휴대폰을 얼굴 가운데 앞에 두면 쉬워요.',
  roll: '고개가 한쪽으로 기울어 있어요. 양쪽 귀 높이를 맞춘다고 생각해 주세요.',
  pitch: '처음 찍을 때와 같은 높이로 들어 주세요. 휴대폰을 눈높이에 두고 턱을 당기거나 들지 마세요.',
  size: '처음 찍을 때와 같은 거리로 맞춰 주세요. 팔을 쭉 편 거리처럼 매번 같은 방법을 쓰면 쉬워요.',
  mouth: '입술을 가볍게 다물어 주세요.',
  expr: '눈썹과 입에 힘을 빼 주세요. 숨을 한 번 내쉬고 1~2초 쉬면 쉬워져요.',
  light: '더 밝은 곳으로 가거나, 창문이나 조명을 정면으로 바라봐 주세요.',
  lightSide: '한쪽에서만 빛이 들어와요. 창문이나 조명을 얼굴 정면에 두고 서 주세요.',
};

// 막힌 조건 집계기. add(checks)를 프레임마다 부르고, tip(elapsedMs)로 요령을 받는다(없으면 null).
export function coach() {
  const n = {};
  return {
    add(checks) { for (const c of checks || []) if (!c.ok) n[c.key] = (n[c.key] || 0) + 1; },
    top() { const e = Object.entries(n).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : null; },
    tip(elapsed) { if (elapsed < COACH_AFTER_MS) return null; const k = this.top(); return k && TIPS[k] ? TIPS[k] : null; },
  };
}
