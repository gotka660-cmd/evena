// "같이 하기" 실시간 판정: 그림(fig)이 시키는 동작을 실제로 했는지 본다.
// 원칙: 카메라로 확인한 동작에만 "좋아요"라고 한다. 확인하지 못하는 동작은 못 본다고 말한다(사장님 지적, 12/15).
import { ACT, MT, liveOf, philtrumShift, PHILTRUM_MM } from './motion.js';

export const UNSEEN = '이 동작은 카메라가 확인하지 못해요. 아래 설명대로 해 주세요';
export const BASIC = '얼굴 방향과 입만 봐 드려요. 동작은 설명대로 해 주세요'; // 혀·어깨·턱 당기기·인중 바람은 앞 카메라에 보이지 않는다
const TURN_MIN = 15, TILT_MIN = 10, UP_MIN = 15; // 앱 설계값: 고개 돌리기·옆으로 기울이기·들기(도)
// 다문 입은 입술 사이 틈으로 본다. 턱이 내려간 거리로 보면 눈만 감아도 7~9mm 내려간 것처럼 읽혀, 맞게 해도 "입은 다물고 해요"로 멈췄다
// (12/23, 사장님 12/22 녹화: 틈은 눈 감기 0mm · 오므리기 1mm · 이 보이게 웃기 2~15mm · 입 벌리기 14~37mm)
const GAP_MAX = 3, OPEN_MIN = 8;
const gapOf = (r, c) => (c.inLo[1] - c.inUp[1]) - (r.inLo[1] - r.inUp[1]);
// 한쪽만 하는 동작: 반대쪽이 시킨 쪽의 이 비율 이상 움직이면 양쪽을 같이 한 것(같은 녹화에서 양쪽을 할 때 눈썹 0.8~0.9, 눈 0.7~1.0)
const ONE_MAX = 0.7;
const MINS = { eyeSoft: 50, jawL: 2, jawR: 2, open: OPEN_MIN }; // 움직임 검사(core/motion.js)와 따로 쓰는 운동용 최소 크기. 앱 설계값
// 턱은 콧대 선보다 덜 지워지는 눈 바깥쪽 선 기준(pts.jaw)으로 본다
// 볼 바람은 귀 앞·턱 옆 윤곽이 넓어지는지로 본다. 볼 가운데 점은 부풀리면 오히려 안쪽으로 읽혀, 맞게 해도 통과할 수 없었다
// (12/23, 두 쪽 합: 볼을 부풀린 영상 +7~8mm · 오므리기 −4 · 가만히 0±3). 웃거나 눈을 감아도 +6쯤 나와서 입꼬리가 벌어지지 않았는지 함께 본다.
// 한쪽씩은 흔들림이 커서 어느 볼인지는 구분하지 못한다. 실제 사람이 볼을 부풀린 얼굴로는 아직 확인 전
const EDGE = ['edgeA', 'edgeB', 'edgeC', 'edgeD'], PUFF = { both: 3.5, one: 2, smile: 1.5 };
const edgeOut = (r, c) => EDGE.reduce((v, k) => v + (c[k].L[0] - r[k].L[0]) - (c[k].R[0] - r[k].R[0]), 0) / EDGE.length;
const sizeOf = (act, r, c) => (act === 'open' ? { T: gapOf(r, c) } : act === 'jawL' ? { T: c.jaw[0] - r.jaw[0] } : act === 'jawR' ? { T: r.jaw[0] - c.jaw[0] } : liveOf(act, r, c));
const ROLL_OK = 3, EYE_CLOSE_MAX = 25; // 앱 설계값: 고개 수평(도), "눈은 그대로"에서 허용하는 눈 감김(%)
const sideKo = s => (s === 'L' ? '왼쪽' : '오른쪽');
const opp = s => (s === 'L' ? 'R' : 'L');
const sidesOf = o => { const l = !!o.L, r = !!o.R; return l && !r ? 'L' : r && !l ? 'R' : 'both'; };

// 'pose' 고개를 그쪽으로 돌리거나 기울임 · 'touch' 손끝이 그 자리에 있음 · 'basic' 얼굴 방향과 다문 입만 (12/22 사장님: 이상하게 해도 초가 지나간다)
// 단계가 시키는 것 → { type:'move', act, side:'L'|'R'|'both'|'T' } | { type:'level' } | { type:'unseen' } | { type:'rest' }
export function wantOf(ex, fig = {}) {
  if (ex.id === 'neckTurn') return fig.turn ? { type: 'pose', key: 'yaw', side: fig.turn } : { type: 'rest' };
  if (ex.id === 'neckSide') return fig.tilt ? { type: 'pose', key: 'roll', side: fig.tilt === 'R' ? 'R' : 'L' } : { type: 'rest' };
  if (ex.id === 'neckFront') return fig.up ? { type: 'pose', key: 'up' } : { type: 'rest' };
  if (ex.id === 'cheekLift') return fig.mouth ? { type: 'move', act: 'smile', side: 'both', shut: true, low: '볼을 눈 쪽으로 조금 더 올려요' } : { type: 'rest' };
  if (ex.id === 'lipAir') return fig.airLip ? { type: 'basic' } : { type: 'rest' }; // 인중이 부푼 것은 앞에서 보이지 않는다
  if (fig.mouth?.to) return { type: 'move', act: fig.mouth.to === 'L' ? 'lipL' : 'lipR', side: 'T' };
  if (['jawHold', 'foreStretch', 'mouthStretch'].includes(ex.id)) return { type: fig.finger ? 'touch' : 'rest' };
  if (ex.id === 'pressOpen') return fig.mouth ? { type: 'move', act: 'open', side: 'T' } : { type: fig.finger ? 'touch' : 'rest' }; // 벌릴 때는 입을, 다물 때는 손 자리를 본다
  if (ex.id === 'fishMouth') return fig.arrow ? { type: 'move', act: 'pucker', side: 'both', low: '양 볼을 안으로 더 빨아들여요' } : { type: 'rest' };
  if (ex.id === 'tonguePush') return { type: fig.puff ? 'basic' : 'rest' };
  if (ex.id === 'shoulderSet') return { type: fig.squeeze ? 'basic' : 'rest' };
  if (ex.kind === 'massage') return { type: fig.finger ? 'hand' : 'rest' }; // 손은 core/handcheck.js가 본다
  if (fig.level) return { type: 'level' };
  if (fig.tuck || fig.tongue) return { type: 'basic' };
  if (fig.jaw) return { type: 'move', act: fig.jaw === 'L' ? 'jawL' : 'jawR', side: 'T' };
  if (fig.brow) return { type: 'move', act: 'browUp', side: sidesOf(fig.brow) };
  if (fig.puff) return { type: 'move', act: 'puff', side: fig.puff };
  const sh = fig.mouth?.shape, mid = ex.id === 'smileSteps' || ex.id === 'lipSounds';
  if (sh === 'smile') return { type: 'move', act: 'smile', side: sidesOf(fig.mouth), mid, eyesOpen: ex.id === 'smileEyeOpen' };
  if (sh === 'e') return { type: 'move', act: 'smile', side: 'both', wide: true, mid };
  if (sh === 'o') return ex.id === 'cheekShift' ? { type: 'rest' } : { type: 'move', act: 'pucker', side: 'both', mid, said: ex.id === 'oe' || ex.id === 'lipSounds' }; // said = 소리를 내는 동작이라 입이 조금 벌어지는 것이 맞다
  if (sh === 'open') return ex.id === 'lipSounds' ? { type: 'basic', open: true } : { type: 'move', act: 'open', side: 'T' };
  if (ex.id === 'winkSoft' && fig.eyes && fig.eyes !== 'closed') return { type: 'move', act: 'eyeSoft', side: fig.eyes };
  if (fig.eyes === 'closed' && ex.kind === 'muscle') return { type: 'move', act: 'eyeSoft', side: 'both' };
  return { type: 'rest' };
}

// 맞게 할 때만 초가 가게(12/22 사장님). 다르게 하면 맞게 할 때까지 멈춘다
// why: 'away' 얼굴이 안 보임 · 'wrong' 다르게 하고 있음 · 'nohand' 손이 안 보임 · null 괜찮거나 판단할 수 없음
// 카메라가 잘못 볼 수도 있어 help초 넘게 멈추면 "그냥 이어 하기" 단추를 보여 준다. 저절로 보내 주지는 않는다(이상하게 해도 지나간다고 하셨음)
export const WAIT = { help: 8, keep: { wrong: 800, away: 1500, nohand: 1500 } };
export function mustWait(s, want, left, { why }) {
  if (!s?.work || !why || want.type === 'unseen') return false;
  if (want.type === 'rest' && why === 'wrong') return left <= 1; // 푸는 동안은 재촉하지 않고, 다 풀었을 때 다음 번으로
  return true;
}
// 힘 뺀 얼굴로 기억해도 되는지(12/23 사장님: 얼굴이 준비 안 됐는데 진행됨). 눈을 감거나 입을 벌린 채 기억하면 그 뒤 판정이 모두 틀린다.
// 눈·입의 틈 ÷ 두 눈 안쪽 거리. 저장 사진·녹화: 뜬 눈 0.17~0.31, 감은 눈 0.02~0.05, 다문 입 0~0.01, 벌린 입 0.17~0.64
const EYE_OPEN = 0.10, LIPS_SHUT = 0.10;
export function notCalm(f) {
  const p = f.pts, k = f.canthPx || 1;
  if (Math.min(p.lidLo.L[1] - p.lidUp.L[1], p.lidLo.R[1] - p.lidUp.R[1]) / k < EYE_OPEN) return '눈을 뜨고 정면을 봐 주세요';
  return (p.inLo[1] - p.inUp[1]) / k > LIPS_SHUT ? '입을 가볍게 다물고 얼굴 힘을 빼 주세요' : '';
}
// 처음에 웃거나 눈썹을 든 채로 기억했으면, 쉴 때 얼굴이 기억한 것보다 뚜렷이 내려간다. 그때는 다시 기억해야 한다
export function belowRest(want, rest, cur) {
  if (want?.type !== 'move' || !['smile', 'browUp', 'eyeSoft'].includes(want.act)) return false;
  const m = liveOf(want.act, rest, cur), min = MINS[want.act] ?? ACT[want.act].min;
  if (want.act === 'smile') return ['L', 'R'].every(s => cur.corner[s][1] - rest.corner[s][1] >= min); // 입꼬리 거리에는 방향이 없어 높이로 본다
  return Math.max(m.L, m.R) <= -min;
}
// 초는 말이 끝나고 자세가 맞은 뒤부터 센다(12/23 사장님: 1초 남았을 때 멈춰서 자세를 맞추면 바로 끝났음).
// 카메라로 맞았는지 볼 수 있는 동작
export const canJudge = want => ['move', 'pose', 'touch', 'hand', 'level'].includes(want.type);
// 자세가 맞은 뒤 → { min: 말이 끝난 뒤 적어도 이만큼은 천천히 움직이는 초, count: 그때부터 셀 초(0 = 바로 다음 버티기로) }
export function afterAim(s, want, nextHold, judged, sec = s.base) {
  if (!judged || s.hold || !['move', 'pose', 'touch'].includes(want.type)) return { min: 0, count: sec };
  return nextHold ? { min: s.base, count: 0 } : { min: 0, count: Math.max(2, s.base - 1) }; // 버티기가 없는 동작은 맞은 자세를 조금 더 둔다
}
// 2초 넘게 멈췄다가 다시 맞으면: 짧은 버티기는 처음부터, 긴 것은 적어도 5초. 한 동작에 두 번까지만(카메라가 흔들려 끝없이 되풀이되지 않게)
export const REDO = { after: 2, times: 2, short: 8, min: 5 };
export const redoTo = (full, left, held, times) => (held < REDO.after || times >= REDO.times ? left : full <= REDO.short ? full : Math.max(left, REDO.min));

// 눈을 감는 동작은 화면을 볼 수 없으니 말로 다 알려 준다(12/22 사장님). 쉬는 시간 그림은 눈을 감았지만 감으라고 한 적이 없어 뺀다
export const eyesShut = s => s?.fig?.eyes === 'closed' && s.label !== '쉬기';
// 눈을 감은 동안 할 말. roll = 카메라가 본 고개 기울기(도), 못 보면 null. st = 이번에 눈 감은 동안의 기억(여기에 적는다)
export function shutSay(s, left, roll, st) {
  if (left < 4) return ''; // 마지막 3초는 숫자를 센다
  if (s.fig.level && roll != null) {
    const ok = judge({ type: 'level' }, null, null, { roll }).ok, side = roll > 0 ? 'R' : 'L';
    st.seen = true;
    if (!ok) { st.tilt = side; if (st.saidAt != null && st.saidAt - left < 3 && st.saidAt >= left) return ''; st.saidAt = left; return side === 'R' ? '왼쪽으로 조금 세워요.' : '오른쪽으로 조금 세워요.'; }
    if (st.okStep !== s) { st.okStep = s; return '좋아요, 수평이에요.'; }
    return '';
  }
  if (left !== Math.floor(s.sec / 2)) return '';
  return s.fig.level ? '어깨 힘을 빼고, 정수리는 위로.' : s.sec >= 15 ? '절반 했어요.' : '';
}
// 눈을 뜰 때 먼저 할 말: 눈 감은 동안 맞게 했는지 + 눈을 뜨라는 말(다음 안내에 이미 있으면 뺀다)
export function shutEnd(st, nextSay = '') {
  const how = !st.seen ? '' : st.tilt ? `눈 감은 동안 ${st.tilt === 'R' ? '오른쪽' : '왼쪽'}으로 기울었어요. ` : '수평을 잘 지켰어요. ';
  return how + (/눈을 (떠|뜨)/.test(nextSay) ? '' : '이제 눈을 떠요. ');
}

const good = text => ({ ok: true, cls: 'good', text });
const warn = text => ({ ok: false, cls: 'warn', text });
const LOW = { smile: '입꼬리를 조금 더 올려요', browUp: '눈썹을 조금 더 올려요', puff: '볼에 바람을 더 넣어요', pucker: '입술을 앞으로 더 모아요', eyeSoft: '눈을 끝까지 감아요', open: '입을 조금 더 벌려요', jawL: '턱을 왼쪽으로 조금 더', jawR: '턱을 오른쪽으로 조금 더', lipL: '입술을 왼쪽으로 조금 더', lipR: '입술을 오른쪽으로 조금 더' };

// want + 힘 뺀 얼굴(rest)·지금 얼굴(cur), 둘 다 mm → { ok, cls, text, m }
export function judge(want, rest, cur, pose) {
  if (want.type === 'unseen') return { ok: null, cls: '', text: UNSEEN };
  if (want.type === 'rest') return { ok: null, cls: '', text: '힘 빼고 쉬어요' };
  if (want.type === 'level') {
    const r = pose?.roll ?? 0;
    return Math.abs(r) <= ROLL_OK ? good('고개가 수평이에요') : warn(r > 0 ? '고개가 오른쪽으로 기울었어요 → 왼쪽으로 세워요' : '고개가 왼쪽으로 기울었어요 → 오른쪽으로 세워요');
  }
  if (want.type === 'pose' && want.key === 'up') return pose?.up >= UP_MIN ? good('좋아요, 그대로!') : warn('고개를 천천히 조금 더 들어요'); // up = 힘 뺀 얼굴보다 고개를 든 각도
  if (want.type === 'pose') {
    const v = (want.side === 'L') === (want.key === 'yaw') ? pose?.[want.key] : -pose?.[want.key], turn = want.key === 'yaw'; // yaw+ = 코가 본인 왼쪽, roll+ = 본인 오른쪽으로 기울임 (core/guide.js)
    return v >= (turn ? TURN_MIN : TILT_MIN) ? good('좋아요, 그대로!') : warn(`고개를 ${sideKo(want.side)}으로 조금 더 ${turn ? '돌려요' : '기울여요'}`);
  }
  const shut = () => gapOf(rest, cur) <= GAP_MAX;
  if (want.type === 'basic') return want.open || shut() ? { ok: null, cls: '', text: BASIC } : warn('입을 다물어요');
  if (want.act === 'puff') {
    const v = edgeOut(rest, cur), m = { L: v / 2, R: v / 2 }, r = x => ({ ...x, m }), c = liveOf('pucker', rest, cur);
    if (!shut()) return r(warn('입은 다물고 해요'));
    if (Math.min(c.L, c.R) < -PUFF.smile) return r(warn('입꼬리는 가만히, 볼에 바람만 넣어요')); // 웃으면 윤곽도 넓어져 볼 바람처럼 보인다
    if (v < (want.side === 'both' ? PUFF.both : PUFF.one)) return r(warn(LOW.puff));
    return r(good(want.side === 'both' ? '좋아요, 그대로!' : '좋아요. 어느 쪽 볼인지는 거울로 봐요'));
  }
  const m = sizeOf(want.act, rest, cur), min = MINS[want.act] ?? ACT[want.act].min, r = x => ({ ...x, m });
  if (want.side === 'T') return r(m.T >= min ? good('좋아요, 그대로!') : warn(LOW[want.act]));
  const sides = want.side === 'both' ? ['L', 'R'] : [want.side];
  if (sides.some(s => m[s] < min)) return r(warn(want.low || want.side === 'both' ? want.low || LOW[want.act] : `${sideKo(want.side)} — ${LOW[want.act]}`));
  // 한쪽만 시켰는데 양쪽을 같이 하면 다른 운동이 된다. 어느 쪽이 더 센지는 말하지 않고, 같이 움직였을 때만 알려 준다
  if (want.side !== 'both' && m[opp(want.side)] >= ONE_MAX * m[want.side]) return r(warn(want.act === 'eyeSoft' ? `${sideKo(opp(want.side))} 눈은 뜨고, ${sideKo(want.side)}만 감아요` : `양쪽이 같이 움직여요 → ${sideKo(want.side)}만 해요`));
  // 입꼬리는 거리만 보면 손으로 내려도 통과하므로 방향까지 본다
  if (want.act === 'smile') for (const s of sides) {
    const up = rest.corner[s][1] - cur.corner[s][1], out = (s === 'L' ? 1 : -1) * (cur.corner[s][0] - rest.corner[s][0]);
    if (want.wide ? out < 0.4 * m[s] : up < 0.3 * m[s]) return r(warn(want.wide ? '입꼬리를 옆으로 당겨요' : `${sideKo(s)} 입꼬리를 위로 올려요`));
  }
  // 양쪽 크기를 비교해 "왼쪽을 조금 더"처럼 말하던 것은 껐다: 측정 오차를 확인하기 전이라 틀린 쪽을 말할 수 있다(12/22, docs/decisions.md)
  if ((want.shut || ['browUp', 'eyeSoft', 'pucker'].includes(want.act)) && !want.said && !shut()) return r(warn('입은 다물고 해요'));
  if (want.eyesOpen) { const c = liveOf('eyeSoft', rest, cur); if (Math.max(c.L, c.R) > EYE_CLOSE_MAX) return r(warn('눈이 감겨요 → 눈은 동그랗게')); }
  if (want.mid) { const sh = philtrumShift(rest, cur); if (Math.abs(sh) > PHILTRUM_MM) return r({ ok: true, cls: 'warn', text: `인중이 ${sideKo(sh > 0 ? 'L' : 'R')}으로 끌려가요 → 그쪽 힘을 빼요` }); } // 말로만 알려 준다. 한쪽으로 웃으면 인중은 저절로 따라가서, 멈추면 맞게 해도 끝나지 않는다(12/23)
  return r(good('좋아요, 그대로!'));
}
