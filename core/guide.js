// 촬영 가이드 판정 — 화면과 분리된 순수 함수. 숫자는 모두 앱 설계값(docs/decisions.md 「촬영 가이드 카메라 설계값」).
// 입력 좌표는 정규화(0~1) 랜드마크, 프레임은 '남이 보는 모습'(카메라 원본) 기준.

export const G = {
  yaw: 1, roll: 4, // 도 (yaw 3 → 1: G3 2차 뒤 조정, docs/decisions.md 「G3 2차」)
  irisMinPx: 20,
  cx: [0.4, 0.6], cy: [0.3, 0.55], // 두 눈 중점 위치 (화면 비율)
  pitchTol: 1.5, // 기준 촬영 대비 상하 각도 허용 (도) (3 → 1.5: G3 2차 뒤 조정)
  sizeTol: 0.05, // 기준 촬영 대비 얼굴 크기 허용 (비율)
  mouthGap: 0.03, // 입술 안쪽 간격 / 두 눈 사이 거리
  luma: [70, 210], lumaSide: 0.15,
  holdMs: 600,
  // 무표정 (G3 1차 뒤 추가, 재시험 전 G1 사진 18장으로 정함 — docs/decisions.md 「G3 1차」)
  exprMax: 0.64, // 표정 점수 최댓값 상한 = G1 최댓값 0.426 × 1.5
  exprTol: 0.18, // 기준 촬영 대비 표정 점수 차이 허용 = G1 1인 내 가장 큰 범위 0.173 올림
};

// 무표정 확인에 쓰는 표정 점수(MediaPipe blendshape). 눈썹·입꼬리를 움직이는 표정만 본다.
export const EXPR = ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'browDownLeft', 'browDownRight',
  'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthLeft', 'mouthRight', 'mouthPressLeft', 'mouthPressRight'];
// 가장 큰 표정 점수와 그 이름. 점수가 없으면 null.
export function exprOf(shapes) {
  if (!shapes) return null;
  let max = -1, name = '';
  for (const k of EXPR) if (Number.isFinite(shapes[k]) && shapes[k] > max) { max = shapes[k]; name = k; }
  return max < 0 ? null : { max, name };
}

// 눈을 감는 순간에는 찍지 않는다 (앱 설계값)
export const BLINK = 0.5;
export const blinking = shapes => !!shapes && Math.max(shapes.eyeBlinkLeft ?? 0, shapes.eyeBlinkRight ?? 0) > BLINK;

const d = (a, b, w, h) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);

// 프레임 하나에서 가이드에 필요한 값만 뽑는다
export function readFrame(face, pose, w, h, light, shapes) {
  const L = face[468], R = face[473];
  const ipdPx = d(L, R, w, h);
  const irisPx = (d(face[469], face[471], w, h) + d(face[474], face[476], w, h)) / 2;
  return {
    yaw: pose?.yaw ?? NaN, roll: pose?.roll ?? NaN, pitch: pose?.pitch ?? NaN,
    irisPx, size: ipdPx / w,
    cx: (L.x + R.x) / 2, cy: (L.y + R.y) / 2,
    mouth: d(face[13], face[14], w, h) / ipdPx,
    luma: light?.mean ?? NaN, lumaSide: light ? Math.abs(light.left - light.right) / Math.max(1, (light.left + light.right) / 2) : NaN,
    darkSide: light ? darkSideOf(face, light) : null,
    expr: shapes ? Object.fromEntries(EXPR.map(k => [k, shapes[k] ?? 0])) : null,
  };
}

// 어두운 볼이 사용자 기준(= 거울 화면 기준) 어느 쪽인지. 원본 이미지 왼쪽 = 본인 오른쪽 = 거울 화면 오른쪽.
function darkSideOf(face, light) {
  const [a, b] = CHEEKS, dark = light.left <= light.right ? a : b, other = dark === a ? b : a;
  return face[dark].x < face[other].x ? 'right' : 'left';
}

// 기준 촬영 대비 표정 점수가 가장 많이 달라진 값과 이름 (둘 중 하나라도 점수가 없으면 null)
export function exprDev(f, base) {
  if (!f?.expr || !base?.expr) return null;
  let max = -1, name = '';
  for (const k of EXPR) { const v = Math.abs(f.expr[k] - (base.expr[k] ?? 0)); if (v > max) { max = v; name = k; } }
  return { max, name };
}

// 조건별 통과 여부와 안내 문구. base = 기준 촬영의 readFrame 값(없으면 첫 촬영).
// 사용자에게 보여줄 안내는 화면 기준(거울 미리보기)으로 쓴다: 미리보기에서 왼쪽 = 화면 왼쪽.
export function check(f, base) {
  const out = [];
  const add = (key, ok, msg) => out.push({ key, ok, msg });
  add('face', f.irisPx >= G.irisMinPx, '조금 더 가까이 와 주세요');
  // 미리보기는 좌우 반전이라 cx가 작으면(원본 왼쪽) 화면에서는 오른쪽에 있다
  const inX = f.cx >= G.cx[0] && f.cx <= G.cx[1], inY = f.cy >= G.cy[0] && f.cy <= G.cy[1];
  add('center', inX && inY, !inX ? (f.cx < G.cx[0] ? '화면 왼쪽으로 조금 옮겨 주세요' : '화면 오른쪽으로 조금 옮겨 주세요')
    : f.cy < G.cy[0] ? '얼굴을 조금 아래로 내려 주세요' : '얼굴을 조금 위로 올려 주세요');
  // 방향은 저장 사진 18장으로 확인(2026-12-13, docs/decisions.md): yaw+ = 코가 본인 왼쪽, roll+ = 본인 오른쪽 눈이 아래, pitch+ = 위에서 찍힘.
  // 왼쪽·오른쪽은 본인 기준 = 거울 화면 기준(같은 방향).
  add('yaw', Math.abs(f.yaw) <= G.yaw, f.yaw > 0 ? '고개가 왼쪽으로 돌아갔어요. 오른쪽으로 살짝 돌려 주세요' : '고개가 오른쪽으로 돌아갔어요. 왼쪽으로 살짝 돌려 주세요');
  add('roll', Math.abs(f.roll) <= G.roll, f.roll > 0 ? '고개가 오른쪽으로 기울었어요. 왼쪽으로 살짝 세워 주세요' : '고개가 왼쪽으로 기울었어요. 오른쪽으로 살짝 세워 주세요');
  if (base) {
    const dp = f.pitch - base.pitch;
    add('pitch', Math.abs(dp) <= G.pitchTol, dp > 0 ? '휴대폰이 지난번보다 높아요. 조금 내려 주세요' : '휴대폰이 지난번보다 낮아요. 조금 올려 주세요');
    const ds = f.size / base.size - 1;
    add('size', Math.abs(ds) <= G.sizeTol, ds < 0 ? '지난번보다 멀어요. 조금 가까이' : '지난번보다 가까워요. 조금 멀리');
  }
  add('mouth', f.mouth <= G.mouthGap, '입을 편하게 다물어 주세요');
  if (f.expr) { // 표정 점수가 있을 때만 (사진 시험 등 점수가 없으면 건너뜀)
    const dev = exprDev(f, base);
    add('expr', exprOf(f.expr).max <= G.exprMax && (!dev || dev.max <= G.exprTol), '눈썹과 입에 힘을 빼고 편하게 있어 주세요');
  }
  add('light', f.luma >= G.luma[0] && f.luma <= G.luma[1], f.luma < G.luma[0] ? '조금 더 밝은 곳으로 가 주세요' : '빛이 너무 강해요');
  add('lightSide', f.lumaSide <= G.lumaSide, f.darkSide ? `얼굴 ${f.darkSide === 'left' ? '왼쪽' : '오른쪽'}이 어두워요. 빛을 정면으로 받게 몸을 살짝 돌려 주세요` : '얼굴 한쪽만 밝아요. 빛을 정면으로 받아 주세요');
  const bad = out.filter(c => !c.ok);
  return { ok: bad.length === 0, checks: out, hint: bad[0]?.msg ?? '좋아요. 그대로 멈춰 주세요' };
}

// 연속 유지 판정: ok가 holdMs 동안 끊기지 않으면 true
export function holder(holdMs = G.holdMs) {
  let since = null;
  return (ok, t) => {
    if (!ok) { since = null; return { fire: false, progress: 0 }; }
    since ??= t;
    const p = Math.min(1, (t - since) / holdMs);
    return { fire: p >= 1, progress: p };
  };
}

// 얼굴 밝기 (원본 프레임 캔버스, 2D context). 머리카락·배경이 섞이지 않게 양쪽 볼 피부 패치만 잰다.
// 패치 중심 = 볼 랜드마크(50: 원본 왼쪽 볼, 280: 원본 오른쪽 볼), 한 변 = 두 눈 사이 거리의 30%.
export const CHEEKS = [50, 280];
export function lightOf(ctx, face, w, h) {
  const ipd = Math.hypot((face[468].x - face[473].x) * w, (face[468].y - face[473].y) * h);
  const r = Math.max(2, ipd * 0.15);
  const patch = i => {
    const x0 = Math.max(0, Math.round(face[i].x * w - r)), y0 = Math.max(0, Math.round(face[i].y * h - r));
    const x1 = Math.min(w, Math.round(face[i].x * w + r)), y1 = Math.min(h, Math.round(face[i].y * h + r));
    if (x1 - x0 < 2 || y1 - y0 < 2) return NaN;
    const { data } = ctx.getImageData(x0, y0, x1 - x0, y1 - y0);
    let s = 0, n = 0;
    for (let k = 0; k < data.length; k += 4) { s += 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]; n++; }
    return s / n;
  };
  const [left, right] = CHEEKS.map(patch);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
  return { mean: (left + right) / 2, left, right };
}

// ── 화면 안내: 한 번에 하나 (docs/design/DESIGN.md 3장, 문구 = docs/design/copy.md 확정본) ──
export const ORDER = ['face', 'size', 'center', 'yaw', 'roll', 'pitch', 'light', 'lightSide', 'mouth', 'expr']; // 거리 → 위치 → 정면 → 높이 → 조명 → 표정
const SAY = { face: '조금만 가까이 와주세요', center: '얼굴을 가운데에 맞춰주세요', yaw: '정면을 봐주세요', roll: '정면을 봐주세요', pitch: '휴대폰을 눈높이에 맞춰주세요',
  light: '밝은 곳에서 찍어주세요', lightSide: '밝은 곳에서 찍어주세요', mouth: '입을 다물고 편하게 봐주세요', expr: '입을 다물고 편하게 봐주세요' };
export const OK_SAY = '좋아요, 그대로 있어주세요';
// 방향은 글 대신 화살표로 보여 준다 (dir = 거울 화면 기준 left/right/up/down)
export function guideOf(res) {
  if (!res) return { key: 'none', text: SAY.center, dir: '' };
  if (res.ok) return { key: 'ok', text: OK_SAY, dir: '' };
  const c = ORDER.map(k => res.checks.find(x => x.key === k && !x.ok)).find(Boolean), last = c.msg.split('. ').pop();
  if (c.key === 'size') { const far = last.includes('멀리'); return { key: 'size', text: far ? '조금만 뒤로 가주세요' : SAY.face, dir: far ? 'far' : 'near' }; }
  const dir = ['center', 'yaw', 'roll', 'pitch'].includes(c.key) ? (/왼쪽/.test(last) ? 'left' : /오른쪽/.test(last) ? 'right' : /내려/.test(last) ? 'down' : 'up') : '';
  return { key: c.key, text: SAY[c.key], dir };
}
export const STEADY = { minMs: 1500, flipMs: 2500, afterOkMs: 600 };
// 안내를 최소 1.5초 유지하고, 같은 조건의 반대 방향은 2.5초 뒤에만 바꾼다. '좋아요'는 바로(곧 찍히므로).
export function steady() {
  let cur = null, since = 0;
  return (g, t) => {
    if (cur && g.key === cur.key && g.dir === cur.dir) return cur;
    const wait = !cur || g.key === 'ok' ? 0 : cur.key === 'ok' ? STEADY.afterOkMs : g.key === cur.key ? STEADY.flipMs : STEADY.minMs;
    if (t - since >= wait) { cur = g; since = t; }
    return cur;
  };
}