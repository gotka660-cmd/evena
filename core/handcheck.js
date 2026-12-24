// 마사지 손 확인: 손끝이 그림이 시킨 곳에 있는지, 문지르고 있는지 본다. 누르는 세기와 실제로 닿았는지는 알 수 없다(2D 화면).
// 거리·움직임은 얼굴 너비로 나눈 값. 숫자는 모두 앱 설계값.
export const HC = { near: 0.12, rub: 0.05, rubKeep: 0.03, winMs: 1500, waitMs: 1200, placeMs: 600, placeShare: 0.6, faceKeepMs: 3000, keepMs: 5000, minMoves: 5 };
const TIPS = [4, 8, 12, 16, 20];
// 얼굴 점 번호. R = 본인 오른쪽, L = 본인 왼쪽 (core/motion.js와 같은 기준)
const SPOT = {
  temple: { ko: '관자놀이', R: [21, 162, 127], L: [251, 389, 356] },
  brow: { ko: '눈썹 위', R: [105, 66, 104, 69], L: [334, 296, 333, 299] },
  midbrow: { ko: '눈썹 사이', mid: [9, 8, 151] },
  forehead: { ko: '이마', mid: [10, 151, 104, 333, 67, 297, 69, 299], show: [[151]] }, // 앞머리 위에 그려지지 않게 이마 아래쪽에 표시
  cheek: { ko: '볼', R: [50, 205, 187, 118], L: [280, 425, 411, 347] },
  mouthCorner: { ko: '입꼬리 옆', R: [61, 207, 187, 50, 147], L: [291, 427, 411, 280, 376] },
  mouthBeside: { ko: '입꼬리 바로 옆', R: [61, 57, 186, 212], L: [291, 287, 410, 432] }, // 그쪽 입꼬리를 잡아 줄 자리
  hairline: { ko: '이마 위 머리선', R: [103, 67, 104], L: [332, 297, 333], show: { R: [[67, 109]], L: [[297, 338]] } },
  browLine: { ko: '눈썹 바로 위', R: [105, 66, 63, 104], L: [334, 296, 293, 333], show: { R: [[105, 66]], L: [[334, 296]] } }, // 머리선과 나누어 늘릴 때
  mouthIn: { ko: '입꼬리', R: [61, 78, 40, 91], L: [291, 308, 270, 321] }, // 입가 안쪽에서 늘리기: 볼이 아니라 입꼬리에 있어야 한다
  mouthLow: { ko: '입꼬리 아래', R: [43, 202, 204, 106, 57, 212], L: [273, 422, 424, 335, 287, 432] },
  jaw: { ko: '귀 앞 턱 근육', R: [58, 132, 177, 215, 172], L: [288, 361, 401, 435, 397], show: { R: [[58, 132, 177, 215]], L: [[288, 361, 401, 435]] } }, // 이를 꽉 물 때 볼록 나오는 곳. 앞쪽 턱선(136·365)은 뺐다(12/23)
  jawLine: { ko: '턱선이나 턱끝', mid: [58, 172, 136, 152, 288, 397, 365], show: [[172], [152], [397]] }, // show = 화면에 동그라미를 그릴 자리(없으면 점들의 가운데)
  eye: { ko: '눈꼬리 옆', R: [143], L: [372] },
  chin: { ko: '턱끝', mid: [152, 148, 377, 175, 199], show: [[152]] },
};
// 화면 표시용: 동그라미마다 가운데를 낼 얼굴 점 묶음
export const centersOf = s => { const w = SPOT[s.at].show; return !w ? [SPOT[s.at][s.side]] : Array.isArray(w) ? w : w[s.side]; };
const sideKo = s => (s === 'L' ? '왼쪽 ' : s === 'R' ? '오른쪽 ' : '');

// 그림의 손가락 표시 → 확인할 곳 목록 [{ at, side:'L'|'R'|'mid' }]
export function spotsOf(fig = {}) {
  const out = [];
  for (const f of fig.finger || []) {
    const at = f.spot || fig.spot || f.at, side = SPOT[at]?.mid ? 'mid' : f.side;
    if (SPOT[at] && !out.some(o => o.at === at && o.side === side)) out.push({ at, side });
  }
  return out;
}

// 한 단계 동안의 손 움직임을 기억하며 판정. face = 얼굴 점, hands = 손 점 묶음(둘 다 0~1 좌표), aspect = 가로/세로
// still = 대고만 있으면 되는 동작(살살 늘리기, 턱 버티기): 문지르는지는 보지 않는다
// 손이 얼굴과 겹치거나 화면 끝에 걸리면 카메라가 손을 자주 놓친다. 두 손을 관자놀이에 댄 영상에서는 늘 한 손만 찾았다(12/23).
// 그래서 보이는 손만 본다: 다른 곳에 있으면 틀림, 맞는 곳에 있으면 맞음. 안 보이는 다른 손은 말로만 알려 준다. 맞는 곳을 확인한 손을 놓치면 keepMs까지 그대로 둔다.
// 돌려주는 값의 gone = 맞는 곳에 있는 손이 하나도 없음(손이 안 보임)
export function handTracker(spots, still = false) {
  const st = spots.map(() => ({ hits: [], moves: [], start: null, rubbing: null, seenOn: -1e9 })); // start = 맞는 곳에 손을 댄 시각, seenOn = 맞는 곳에서 마지막으로 본 시각
  return (face, hands, aspect, ts) => {
    const X = p => [p.x * aspect, p.y], a = X(face[234]), b = X(face[454]), w = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, nose = X(face[168]);
    const tips = hands.flatMap((h, hi) => TIPS.map(i => ({ t: X(h[i]), hi }))), info = [], miss = [], lost = [];
    const found = spots.map((s, i) => {
      let best = null;
      for (const { t, hi } of tips) for (const k of SPOT[s.at][s.side]) { const q = X(face[k]), d = Math.hypot(t[0] - q[0], t[1] - q[1]) / w; if (!best || d < best.d) best = { d, t, hi }; }
      return best && { ...best, hit: best.d <= HC.near };
    });
    // 보이는 손이 모자랄 때, 맞는 자리에 없는 쪽은 '틀림'이 아니라 '못 봄'. 다만 보이는 손이 어느 자리에도 없으면 틀림
    const anyHit = found.some(f => f?.hit);
    const short = hands.length < new Set(spots.map(s => s.side)).size; // 같은 쪽 두 곳은 한 손의 두 손가락
    spots.forEach((s, i) => {
      const m = st[i], f = found[i], seen = f && (f.hit || !short || !anyHit);
      if (seen) { m.hits.push({ ts, hit: f.hit }); }
      while (m.hits.length && ts - m.hits[0].ts > HC.placeMs) m.hits.shift();
      // 손 점이 한두 장 튀어도 흔들리지 않게, 최근 0.6초에 본 것의 60% 이상 그 자리에 있어야 '맞는 곳'
      const near = m.hits.filter(h => h.hit).length, on = near > 0 && near / m.hits.length >= HC.placeShare;
      if (on) m.seenOn = ts;
      m.state = on ? 'on' : m.hits.length ? 'off' : 'lost';
    });
    spots.forEach((s, i) => {
      const m = st[i], f = found[i], keep = m.state === 'lost' && m.start != null && ts - m.seenOn <= HC.keepMs, on = m.state === 'on' || keep;
      info[i] = { on: on ? true : m.state === 'off' ? false : null, ...(f ? { tip: [f.t[0] / aspect, f.t[1]] } : {}) };
      if (on) m.start ??= ts; else { m.start = null; m.moves.length = 0; m.rubbing = null; (m.state === 'off' ? miss : lost).push(s); return; }
      if (!f?.hit) return;
      // 손가락이 바뀌어도 흔들리지 않게 손끝들의 평균 자리로 움직임을 본다
      const near = TIPS.map(k => X(hands[f.hi][k])), n = near.length, mv = m.moves;
      mv.push({ ts, x: (near.reduce((v, t) => v + t[0], 0) / n - nose[0]) / w, y: (near.reduce((v, t) => v + t[1], 0) / n - nose[1]) / w });
      while (ts - mv[0].ts > HC.winMs) mv.shift();
    });
    if (miss.length) return { ok: false, cls: 'warn', text: `여기를 만져 주세요 → ${nameOf(miss)}`, say: `여기를 만져 주세요. ${nameOf(miss)}`, spots: info };
    if (lost.length === spots.length) return { ok: null, cls: '', gone: true, text: '손이 안 보여요. 동그라미에 손끝을 대 주세요', spots: info };
    const on = st.filter((_, i) => info[i].on), half = lost.length ? '한 손만 보여요. 두 손 모두 대고 있으면 돼요' : '';
    if (still) return { ok: true, cls: 'good', text: half || '좋아요, 그 자리예요', spots: info };
    if (on.some(s => ts - s.start < HC.waitMs)) return { ok: null, cls: '', text: '위치가 맞아요. 천천히 문질러요', spots: info };
    // 손 점이 순간 튀는 것을 문지르기로 세지 않게 양 끝 15%는 버린다
    const range = (h, k) => { const v = h.map(p => p[k]).sort((x, y) => x - y), c = Math.floor(v.length * 0.15); return v[v.length - 1 - c] - v[c]; };
    for (const s of on) if (s.moves.length >= HC.minMoves && ts - s.moves[0].ts >= HC.winMs / 2) s.rubbing = Math.max(range(s.moves, 'x'), range(s.moves, 'y')) >= (s.rubbing ? HC.rubKeep : HC.rub); // 드문드문 보일 때는 앞에서 본 대로 둔다
    if (on.some(s => s.rubbing === false)) return { ok: false, cls: 'warn', text: '위치는 맞아요. 멈추지 말고 천천히 문질러요', spots: info };
    if (!on.some(s => s.rubbing)) return { ok: null, cls: '', text: '위치가 맞아요. 천천히 문질러요', spots: info };
    return { ok: true, cls: 'good', text: half || '좋아요, 맞는 곳을 문지르고 있어요', spots: info };
  };
}
function nameOf(list) {
  const both = list.length === 2 && list[0].at === list[1].at;
  return both ? `양쪽 ${SPOT[list[0].at].ko}` : list.map(s => sideKo(s.side) + SPOT[s.at].ko).join(', ');
}
