// 운동 동작 그림 (직접 그린 캐릭터 SVG — 남의 사진·그림을 쓰지 않는다)
// 그림은 거울에 비친 모습: 그림 왼쪽 = 내 왼쪽. 그림 아래에 "내 왼쪽/내 오른쪽"을 항상 적는다.
// spec: { view:'front'|'side'|'neck'(tilt)|'back'(squeeze), brow:{L,R}(위로 −), mouth:{shape,L,R}, eyes:'open'|'closed'|'tight'|'L'|'R'(그쪽만 감기), turn:'L'|'R'(neck, 고개 돌리기), puff:'L'|'R'|'both',
//         guide:true(가운데선·기준선), marks:[{key,side,c,big}](차이가 있는 자리),
//         finger:[{side,at}], arrow:[{side,at,dir}], glow:[{side,at}], level:true, tongue:true, tuck:true }

// 12/22 애니메이션 캐릭터로 바꿈(사장님: "보기 좋게 애니메이션 캐릭터처럼"). 사람처럼 보이려 하지 않고 깨끗한 선과 두 톤 색만 쓴다.
// 세안 머리띠를 해서 이마·눈썹이 늘 보인다. 흐림 효과가 없어 휴대폰에서도 가볍다.
const SKIN = '#ffe9dd', SHADE = '#fbcfbd', LINE = '#8a5650', BLUSH = '#ff9fa3', HAIR = '#5b3d42', HAIRD = '#3f282e', SHINE = '#9a7274';
const BAND = '#b9adf0', BANDD = '#9385dc', TOP = '#d9d2f8', LIP = '#e8707c', LIPD = '#b8485a', ARW = '#5b4bc4', GLOW = '#f5c451';
let U = 0; // 한 화면에 그림이 여러 개 있어도 색 정의가 섞이지 않게 그림마다 번호를 붙인다
const u = k => `url(#${k}${U})`;
const sx = (side, d) => (side === 'R' ? 80 + d : side === 'L' ? 80 - d : 80);
// 얼굴 위 위치 (그림 왼쪽 = 내 왼쪽)
const AT = {
  brow: [21, 65], forehead: [18, 55], midbrow: [0, 66], eye: [21, 85], mouthCorner: [13, 118], mouthLow: [15, 127], mouthSide: [35, 119], cheek: [30, 107],
  jaw: [34, 121], temple: [45, 70], chin: [0, 137], nose: [6, 102],
};
const MARK = { eye: [37, 84], brow: [22, 59], lip: [18, 117], tilt: [23, 127], nose: [10, 102], chin: [12, 138] }; // 결과 지도에서 점을 찍는 자리
const pt = (side, at) => { const [d, y] = AT[at]; return [sx(side, d), y]; };

const both = f => ['L', 'R'].map(sd => f(sd, sd === 'R' ? 1 : -1)).join('');
const line = (d, c = LINE, w = 1.8, o = 1) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const area = (d, c, s = LINE, w = 1.8) => `<path d="${d}" fill="${c}"${s ? ` stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ''}/>`;
const oval = (x, y, rx, ry, c, o = 1, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}/>`;
const mirror = (k, body) => `<g${k > 0 ? ' transform="translate(160 0) scale(-1 1)"' : ''}>${body}</g>`; // 왼쪽을 그려 오른쪽에 뒤집는다

const defs = () => `<defs><linearGradient id="ir${U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2440"/><stop offset=".5" stop-color="#74508f"/><stop offset="1" stop-color="#c9a3e6"/></linearGradient>`
  + `<linearGradient id="vf${U}" gradientUnits="userSpaceOnUse" x1="0" y1="152" x2="0" y2="164"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>`
  + `<radialGradient id="gl${U}"><stop offset="0" stop-color="${GLOW}" stop-opacity=".85"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></radialGradient>`
  + `<mask id="sm${U}" maskUnits="userSpaceOnUse" x="-20" y="0" width="200" height="180"><rect x="-20" y="0" width="200" height="180" fill="${u('vf')}"/></mask></defs>`;
const fade = body => `<g mask="${u('sm')}">${body}</g>`; // 어깨·팔 끝은 아래에서 자연스럽게 사라진다

function arrow(x, y, dir) {
  const head = (x2, y2, ang) => [ang + 2.6, ang - 2.6].map(a => `M${x2},${y2} L${(x2 + 7 * Math.cos(a)).toFixed(1)},${(y2 + 7 * Math.sin(a)).toFixed(1)}`).join(' ');
  const L = (x1, y1, x2, y2) => `M${x1},${y1} L${x2},${y2} ` + head(x2, y2, Math.atan2(y2 - y1, x2 - x1));
  const d = dir === 'up' ? L(x, y - 2, x, y - 22) : dir === 'down' ? L(x, y - 22, x, y - 2)
    : dir === 'upOut' ? L(x, y, x + (x < 80 ? -10 : 10), y - 18)
    : dir === 'in' ? L(x + (x < 80 ? -18 : 18), y, x + (x < 80 ? -4 : 4), y)
    : dir === 'back' ? L(x, y, x - 22, y)
    : dir === 'toL' ? L(x + 11, y, x - 13, y) // 그림 왼쪽 = 내 왼쪽
    : dir === 'toR' ? L(x - 11, y, x + 13, y)
    : dir === 'circle' ? `M${x + 9},${y} A9,9 0 1,1 ${x},${y - 9} ` + head(x, y - 9, Math.PI) : '';
  return d && line(d, '#fff', 6.4) + line(d, ARW, 3); // 흰 테두리: 얼굴 위에서도 또렷하게
}

// 검지로 짚은 손: 손끝이 (0,0), 아래로 뻗은 모양을 그린 뒤 얼굴 바깥 아래쪽으로 돌린다
function finger(side, at) {
  const [x, y] = pt(side, at), out = side === 'R' ? 1 : -1;
  const curl = (a, b) => `<rect x="${a - 4.6}" y="${b - 8}" width="9.2" height="19" rx="4.6" fill="${SKIN}" stroke="${LINE}" stroke-width="1.6"/>`;
  return fade(`<g transform="translate(${x} ${y}) rotate(${-out * 42.5}) scale(${out * .92} .92)">`
    + area('M-3.4,62 L21,62 L25,130 L-7,130Z', TOP) + area('M-5.2,30 C-7,42 -5.6,54 -3,64 L20.6,64 C25,54 26,42 23,33 C17,27 2,26 -5.2,30Z', SKIN)
    + curl(20.4, 38) + curl(13.8, 35) + `<path d="M-4.9,42 L-4.4,3 C-4.2,-4.4 4.2,-4.4 4.4,3 L5.1,42" fill="${SKIN}" stroke="${LINE}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`
    + `<path d="M-2.4,1.4 C-2.4,-3 2.4,-3 2.4,1.4 L2.2,4.6 Q0,6 -2.2,4.6Z" fill="#ffb9c0"/>` + '</g>');
}

// 눈 하나: x = 눈동자 자리, k = 바깥쪽 방향(+1 = 그림 오른쪽)
function eye(x, k, how, n) {
  const p = (a, b) => `${(x + k * a).toFixed(1)},${b}`;
  if (how === 'closed') return line(`M${p(-10.5, 85)} Q${p(0, 94)} ${p(11, 84.4)}`, HAIRD, 2.8) + line(`M${p(8, 88)} L${p(11.6, 91)} M${p(11, 84.6)} L${p(15, 86.2)} M${p(3.6, 90)} L${p(5.2, 93.6)}`, HAIRD, 1.8);
  if (how === 'tight') return line(`M${p(9.5, 78)} L${p(-8, 85.6)} L${p(9.5, 92.4)}`, HAIRD, 3);
  const shape = `M${p(-10, 87)} C${p(-9, 74)} ${p(5, 70.6)} ${p(11, 82)} C${p(11.4, 91)} ${p(6, 96.6)} ${p(.4, 96.6)} C${p(-5.6, 96.6)} ${p(-9.6, 93)} ${p(-10, 87)}Z`;
  return `<clipPath id="e${n}${U}"><path d="${shape}"/></clipPath><path d="${shape}" fill="#fff"/><g clip-path="${u('e' + n)}">${oval(x + k * .4, 85.6, 8.3, 10.8, u('ir'))}${oval(x + k * .4, 84.6, 4, 5.8, '#2a1830')}<path d="M${p(-13, 70)} H${x + k * 14} V77 Q${p(0, 73.6)} ${p(-13, 82)}Z" fill="#6b5a86" opacity=".28"/></g>`
    + oval(x - 2.8, 80.8, 3.1, 3.6, '#fff') + oval(x + 3.4, 90.4, 1.8, 2, '#fff', .9)
    + area(`M${p(-11.4, 86)} C${p(-9.6, 71.6)} ${p(5.6, 67)} ${p(12.4, 79.2)} L${p(16, 77.4)} C${p(15, 81)} ${p(13.4, 83)} ${p(11.2, 83.6)} C${p(6, 73.4)} ${p(-6, 74.4)} ${p(-11.4, 86)}Z`, HAIRD, HAIRD, .6)
    + line(`M${p(5, 96)} Q${p(8.4, 94.4)} ${p(10, 91)}`, HAIRD, 1.2, .7);
}

function lips(m) {
  const yl = 116 + (m.L || 0) * .8, yr = 116 + (m.R || 0) * .8, shape = m.shape || 'line';
  if (shape === 'o' && m.to) return `<g transform="translate(${m.to === 'R' ? 9 : -9} 0)">${lips({ shape: 'o' })}</g>`; // 모은 입술을 옆으로
  if (shape === 'o') return oval(80, 119, 7.6, 8.4, LIP) + oval(80, 119.4, 3.8, 4.6, '#7c2c3c') + line('M77,125 Q80,126.4 83,125', '#fff', 1.3, .7);
  if (shape === 'open') return `<clipPath id="mo${U}"><ellipse cx="80" cy="123.4" rx="10" ry="12.6"/></clipPath><g clip-path="${u('mo')}"><rect x="66" y="108" width="28" height="30" fill="#8c3346"/>${oval(80, 135.4, 8.4, 7.4, '#ff9aa5')}<path d="M68,108 H92 V114.6 Q80,117.6 68,114.6Z" fill="#fff"/></g><ellipse cx="80" cy="123.4" rx="10" ry="12.6" fill="none" stroke="${LIP}" stroke-width="2.8"/>`;
  if (shape === 'e') { // 이: 옆으로 벌려 이가 보인다
    const d = `M62,${yl} C70,113.6 90,113.6 98,${yr} C95,126.6 88,128.6 80,128.6 C72,128.6 65,126.6 62,${yl}Z`;
    return area(d, '#fff', LIP, 2.8) + line(`M64.4,${yl + 4} Q80,121.8 95.6,${yr + 4}`, '#d9c9d2', 1.1);
  }
  const sm = shape === 'smile', al = sm && m.L ? 14.5 : 10, ar = sm && m.R ? 14.5 : 10, mid = sm ? (m.L && m.R ? 120.8 : 119.6) : 118.4;
  const cl = sm && !m.L ? 119.4 : yl, cr = sm && !m.R ? 119.4 : yr; // 올리지 않는 쪽 입꼬리는 가운데와 같은 높이 // 다문 입술: 입꼬리 높이가 한눈에 보이게 선을 굵게
  const seam = `M${80 - al},${cl} C${80 - al * .5},${mid} 77,${mid} 80,${mid - .4} C83,${mid} ${80 + ar * .5},${mid} ${80 + ar},${cr}`;
  const ql = al * .66, qr = ar * .66;
  return `<path d="M${80 - ql},${(cl + mid) / 2 + .6} C75,${mid - 3.2} 78,${mid - 3.6} 80,${mid - 2.6} C82,${mid - 3.6} 85,${mid - 3.2} ${80 + qr},${(cr + mid) / 2 + .6} C${80 + qr * .8},${mid + 4.6} 84,${mid + 5.6} 80,${mid + 5.6} C76,${mid + 5.6} ${80 - ql * .8},${mid + 4.6} ${80 - ql},${(cl + mid) / 2 + .6}Z" fill="${LIP}" opacity=".72"/>`
    + line('M' + `77.4,${mid + 3} Q80,${mid + 4} 82.6,${mid + 3}`, '#fff', 1.4, .75) + line(seam, LIPD, 2);
}

// 묶은 머리 + 세안 머리띠 (앞모습)
const HEAD = 'M33.6,86 C27,46 50,21 80,21 C110,21 133,46 126.4,86';
const bun = `<circle cx="80" cy="16" r="13.4" fill="${HAIR}" stroke="${HAIRD}" stroke-width="1.8"/>` + line('M70.6,14 Q79,6 89,12 M71.6,20.4 Q81,12 90,19', SHINE, 1.6, .8);
function cap() {
  return area('M33.6,86 C27,46 50,21 80,21 C110,21 133,46 126.4,86 C124,72 117,61 106,56 C97,52 88,51 80,51 C72,51 63,52 54,56 C43,61 36,72 33.6,86Z', HAIR, HAIRD)
    + line('M62,28.6 Q72,25 80,25', SHINE, 2.6, .7) + line('M70,51 Q71,46 74,42 M90,51 Q89,46 86,42 M52,57 Q52,51 55,47 M108,57 Q108,51 105,47', HAIRD, 1.1, .55)
    + `<clipPath id="hd${U}"><path d="${HEAD}Z"/></clipPath><g clip-path="${u('hd')}"><path d="M28,72 C37,45 57,35 80,35 C103,35 123,45 132,72" stroke="${BANDD}" stroke-width="12.4" fill="none"/><path d="M28,72 C37,45 57,35 80,35 C103,35 123,45 132,72" stroke="${BAND}" stroke-width="9.4" fill="none"/></g>` + line(HEAD, HAIRD) + line('M46,49.4 C55,41 66,36.6 78,35.4', '#e4deff', 2, .9)
    + `<g transform="translate(106 38) rotate(26)">${area('M0,0 C-5,-10 -17,-12 -17,-3 C-17,7 -6,6 0,0Z', BAND, BANDD, 1.6)}${area('M0,0 C5,-10 17,-12 17,-3 C17,7 6,6 0,0Z', BAND, BANDD, 1.6)}${line('M-4,-2 L-11,-4 M4,-2 L11,-4', BANDD, 1.2)}<circle r="3.8" fill="${BAND}" stroke="${BANDD}" stroke-width="1.6"/></g>`;
}

function front(s) {
  const b = s.brow || {}, m = s.mouth || {}, out = [];
  const j = m.shape === 'open' ? 6 : m.shape === 'o' ? 1 : 0, smile = m.shape === 'smile' || m.shape === 'e'; // 입을 벌리면 턱이 내려간다
  const FACE = `M80,40 C108,40 125,58 125,84 C125,102 ${121},${113 + j / 2} 111,${123.6 + j} C102,${133 + j} 91,${140 + j} 80,${140 + j} C69,${140 + j} 58,${133 + j} 49,${123.6 + j} C${39},${113 + j / 2} 35,102 35,84 C35,58 52,40 80,40Z`;
  const puffs = ['L', 'R'].filter(sd => s.puff === sd || s.puff === 'both');
  // 어깨와 목
  out.push(fade(area('M69,128 L69,146 C66,152 46,152 32,170 L128,170 C114,152 94,152 91,146 L91,128Z', SKIN) + `<path d="M69.8,${138 + j / 2} Q80,${152 + j / 2} 90.2,${138 + j / 2} L90.2,132 L69.8,132Z" fill="${SHADE}"/>` + area('M50,154 C58,164 102,164 110,154 C118,156.4 125,162 130,172 L30,172 C35,162 42,156.4 50,154Z', TOP, BANDD, 1.6)));
  out.push(bun, both((sd, k) => mirror(k, area('M37,82 C27,77 25,95 35,102 C38,103 40,100 40,97Z', SKIN) + line('M34.6,87.6 C31,87 31,94 35,96', LINE, 1.2, .7))));
  for (const sd of puffs) out.push(`<ellipse cx="${sx(sd, 29.6)}" cy="107" rx="22.6" ry="20" fill="${SKIN}" stroke="${LINE}" stroke-width="3.4"/>`);
  out.push(area(FACE, SKIN)); for (const sd of puffs) out.push(oval(sx(sd, 29.6), 107, 22.6, 20, SKIN));
  // 볼의 발그레함
  out.push(both((sd, k) => { const x = sx(sd, puffs.includes(sd) ? 34 : 31), y = smile ? 104.6 : 106, w = puffs.includes(sd) ? 1.35 : 1; return oval(x, y, 9.4 * w, 5.4 * w, BLUSH, .46) + line(`M${x - 4},${y + 1.6} l2,-3.4 M${x + .4},${y + 1.6} l2,-3.4 M${x + 4.8},${y + 1.6} l2,-3.4`, '#f07f88', 1.1, .6); }));
  for (const sd of puffs) { const k = sd === 'R' ? 1 : -1, x = sx(sd, 31); out.push(oval(x + k * 8, 97, 5, 2.8, '#fff', .9, k * 24) + line(`M${x + k * 25},98 l${k * 6},-3 M${x + k * 27},107 h${k * 6.6} M${x + k * 25},116 l${k * 6},3`, ARW, 2)); }
  out.push(line('M81.6,99.6 Q83.4,102.6 80,103.4', LINE, 1.6, .8)); // 코: 작은 선 하나
  if (s.nose) out.push(line('M74,92 Q80,89.4 86,92 M73.4,96.4 Q80,93.4 86.6,96.4', LINE, 1.5, .8));
  out.push(cap());
  for (const g of s.glow || []) { const [x, y] = pt(g.side, g.at); out.push(oval(x, y, 16, 16, u('gl'))); }
  out.push(both((sd, k) => {
    const x = sx(sd, 21), dy = b[sd] || 0, p = (a, c) => `${x + k * a},${c + dy}`;
    return line(`M${p(-8, 64)} Q${p(2, 60)} ${p(11, 64.4)}`, '#8d6668', 2.5) + eye(x, k, s.eyes === sd ? 'closed' : s.eyes, sd);
  }), lips(m));
  if (s.airLip) out.push(oval(80, 109.6, 12.5, 6.4, '#fff4ec') + line('M68.6,113 C65.4,109.6 66.4,105 70.6,103.6 M91.4,113 C94.6,109.6 93.6,105 89.4,103.6', LINE, 1.5, .75) + oval(75.4, 107.4, 3.2, 1.6, '#fff') + line('M61,103.4 l-6.4,-2.6 M60,109.4 h-7 M99,103.4 l6.4,-2.6 M100,109.4 h7', ARW, 2.2));
  if (!puffs.length) out.push(both((sd, k) => mirror(k, line('M37.6,76 C34.6,86 35.4,97 39.4,107', HAIR, 2.6)))); // 귀 앞 잔머리
  if (s.level) out.push(line('M14,99 H146', '#fff', 5, .8) + `<path d="M14,99 H146" stroke="${ARW}" stroke-width="2.2" stroke-dasharray="5 4"/>`);
  if (s.chinLine) out.push(`<path d="M80,102 V164" stroke="${ARW}" stroke-width="2" stroke-dasharray="4 4"/>`);
  if (s.guide) out.push(['M80,54 V150', 'M42,85 H118', 'M62,117 H98'].map(d => line(d, '#fff', 2.4, .5) + `<path d="${d}" stroke="#C99A2C" stroke-width="1.4" stroke-dasharray="4 3.4" fill="none"/>`).join(''));
  for (const k of s.marks || []) { const [d, y] = MARK[k.key], x = sx(k.side, d); out.push(`<circle cx="${x}" cy="${y}" r="${k.big ? 10 : 7.6}" fill="${k.c}" opacity=".22"/><circle cx="${x}" cy="${y}" r="${k.big ? 5 : 3.8}" fill="${k.c}" stroke="#fff" stroke-width="1.6"/>`); }
  for (const f of s.finger || []) out.push(finger(f.side, f.at));
  for (const a of s.arrow || []) { const [x, y] = a.at === 'chin' ? [80, 164] : pt(a.side, a.at); out.push(arrow(x, y, a.dir)); }
  return out.join('');
}

// 옆모습: 혀 자리(tongue) / 턱 당기기(tuck)
const EDGE = 'M97,42 C105,48 109.6,58 109.6,68 C109.4,74 109.4,78 111,82 C113,87 117.4,91.4 119.4,94.6 C120.6,97.4 117,99.2 113.6,99.8 C114,102 116.6,103.8 116.4,106.4 C116.3,108.6 115,109.4 114.2,110.2 C116.8,111.6 117,114.6 115.2,116.4 C113.2,118.4 112.6,121 113.2,125 C114,133 106,140 97,140';
// 고개 들기(up)와 쇄골에 손 얹기(chest): 몸은 그대로, 고개만 뒤로
const HANDS = area('M22,178 C28,168 38,162 50,160.4 L70,156 C74,155.4 75,159.4 71.6,160.8 L64,163.4 C70,163.6 70.4,168 65.6,168.8 C62,174 54,177 46,178Z', SKIN) + line('M56,164.6 L65,163 M56,169.2 L64.6,168.8', LINE, 1.2, .7);
const lifted = s => { const all = side({}), body = all.match(/^<g mask[\s\S]*?<\/g>/)[0], head = all.slice(body.length), g = body + (s.up ? area('M66,112 L86,120 L78,152 L52,150Z', SKIN, null) + `<g transform="rotate(-24 60 122)">${head}</g>` : head) + HANDS; return `<g transform="translate(${s.up ? 18 : 6} 14) scale(.9)">${g}</g>` + (s.up ? arrow(140, 62, 'up') : ''); };
function side(s) {
  if (s.up || s.chest) return lifted(s);
  const out = [];
  if (s.tuck) out.push(`<path d="${EDGE}" stroke="${ARW}" stroke-width="2" stroke-dasharray="5 4" fill="none" opacity=".75" transform="translate(13,0)"/>`);
  out.push(fade(area('M44,112 L42,146 C38,154 28,158 20,172 L104,172 C98,160 74,158 71,146 L71,126Z', SKIN) + area('M38,152 C48,162 66,162 76,153 C90,157 100,163 105,174 L18,174 C23,163 30,156 38,152Z', TOP, BANDD, 1.6)));
  out.push(`<circle cx="42" cy="22" r="13.4" fill="${HAIR}" stroke="${HAIRD}" stroke-width="1.8"/>` + line('M33,20 Q41,11 51,17 M34,27 Q43,18 53,24', SHINE, 1.6, .8));
  out.push('<path d="M70.4,124 L70.6,141 C63,138 57,130 55,118Z" fill="' + SHADE + '"/>' + area(`${EDGE} C84,140 72,132 66,120 C56,104 54,60 70,46 C80,38 90,38 97,42Z`, SKIN));
  out.push(oval(94, 106, 9, 5.4, BLUSH, .46) + line('M89,107.6 l2,-3.4 M93.4,107.6 l2,-3.4 M97.8,107.6 l2,-3.4', '#f07f88', 1.1, .6) + line('M111,97.4 Q112.4,99.6 114.4,98.8', LINE, 1.2, .8));
  const SH = 'M98,43 C96,28 78,20 60,23 C38,27 24,48 26,74 C27,96 38,114 52,118 C61,116 66,108 65,98 C62,84 66,68 78,60 C88,54 96,51 98,43Z';
  out.push(`<clipPath id="sh${U}"><path d="${SH}"/></clipPath>` + area(SH, HAIR, HAIRD) + line('M44,38 Q36,48 34,60', SHINE, 2.8, .7) + line('M62,110 C52,108 42,100 37,90 M64,100 C56,96 48,88 45,78', HAIRD, 1.2, .55)
    + `<path d="M88,20 C78,38 62,50 60,82" stroke="${BANDD}" stroke-width="12.4" fill="none" clip-path="${u('sh')}"/><path d="M88,20 C78,38 62,50 60,82" stroke="${BAND}" stroke-width="9.4" fill="none" clip-path="${u('sh')}"/>` + line('M80,32 C72,44 63,54 60.6,70', '#e4deff', 1.8, .9) + line(SH, HAIRD));
  out.push(area('M66,84 C57,79 52,93 61,104 C67,103 69,91 66,84Z', SKIN) + line('M63.6,88 C59.4,88 58.6,95 62,98.6', LINE, 1.2, .7) + line('M73,72 C69,84 69.4,96 73,107', HAIR, 2.6));
  out.push(line('M93,65 Q100,60.6 106.4,64', '#8d6668', 2.5));
  const e = 'M94,86 C94.6,76 101,72.4 106.6,76.4 C108,84 106.6,92 103.4,95 C98.4,95.6 94.6,91.6 94,86Z';
  out.push(`<clipPath id="se${U}"><path d="${e}"/></clipPath><path d="${e}" fill="#fff"/><g clip-path="${u('se')}">${oval(103.4, 85, 4.8, 9.6, u('ir'))}${oval(104.4, 84.6, 2.2, 5, '#2a1830')}</g>` + oval(101.8, 80.8, 1.8, 2.5, '#fff')
    + area('M92.6,85.6 C93,74 101,69.4 107.4,74 L110.8,71.6 C110.4,75.4 109,77.4 107,78.2 C102,74.4 95.6,76.8 92.6,85.6Z', HAIRD, HAIRD, .6));
  out.push(area('M107,110.4 C110,107.4 112.6,104.6 115,104 C117,105.4 117,108.4 114.2,110.2 C117.2,111.8 117,114.8 114.6,116.4 C111.4,116 108.6,113.6 107,110.4Z', LIP, null) + line('M106.4,110.4 Q111,111.2 114.6,110.2', LIPD, 1.6));
  if (s.tongue) {
    out.push(`<g transform="translate(0 3)"><rect x="63" y="94" width="52" height="39" rx="11" fill="#fff" stroke="${ARW}" stroke-width="2"/>` + area('M67,99 Q90,92 110,98 L108,101 Q90,97.6 69,107Z', '#ffc4bd', null)); // 입천장
    out.push(area('M70,117 Q84,101 103,102.4 Q106,105 103,108 Q88,112 73,121Z', '#ff93a0', '#d9626f', 1.2) + line('M79,111 Q88,105.8 98,105.2', '#fff', 1.4, .7)); // 혀
    out.push('<path d="M104,99.6 h5 q.6,5 -2.4,8.6 q-2.8,-3 -2.6,-8.6Z M104.4,112.4 q2.4,-3.4 4.6,0 l-.4,7.4 h-3.8Z" fill="#fff" stroke="#c9b6c4" stroke-width="1"/>'); // 이(살짝 뗌)
    out.push('<text x="70" y="129.6" font-size="8.5" font-weight="600" fill="#6D6780">혀는 위로</text></g>');
  }
  if (s.tuck) out.push(arrow(118, 132, 'back'));
  return out.join('');
}

// 목 옆으로 기울이기(neck): 어깨는 그대로, 고개만 그림 왼쪽(내 왼쪽)으로
const neck = s => s.turn ? turned(s) : fade(area('M70,108 L69.4,134 C66,145 28,142 14,172 L146,172 C132,142 94,145 90.6,134 L90,108Z', SKIN) + area('M44,146 C58,162 102,162 116,146 C130,150 140,160 146,174 L14,174 C20,160 30,150 44,146Z', TOP, BANDD, 1.6))
  + (s.tilt ? oval(s.tilt === 'R' ? 63 : 97, 122, 16, 16, u('gl')) : '') + `<g transform="translate(80 118) rotate(${s.tilt === 'R' ? 20 : s.tilt ? -20 : 0}) scale(.66) translate(-80 -142)">${front({ eyes: s.eyes }).replace(/^<g mask[\s\S]*?<\/g>/, '')}</g>${s.tilt === 'R' ? arrow(38, 34, 'toR') : s.tilt ? arrow(122, 34, 'toL') : ''}`;
// 고개 돌리기: 어깨는 앞을 보고 얼굴만 옆모습. 그림 오른쪽을 보면 내 오른쪽
const turned = s => { const k = s.turn === 'R' ? 1 : -1; return fade(area('M70,108 L69.4,134 C66,145 28,142 14,172 L146,172 C132,142 94,145 90.6,134 L90,108Z', SKIN) + area('M44,146 C58,162 102,162 116,146 C130,150 140,160 146,174 L14,174 C20,160 30,150 44,146Z', TOP, BANDD, 1.6))
  + `<g transform="translate(80 118) scale(${.7 * k} .7) translate(-74 -134)">${side({}).replace(/^<g mask[\s\S]*?<\/g>/, '')}</g>` + arrow(80 + k * 48, 30, k > 0 ? 'toR' : 'toL'); };
// 뒷모습(back): 양쪽 날개뼈를 가운데로 모으기
const back = s => {
  const d = s.squeeze ? 9 : 0, blade = (x, k) => `<path d="M${x},96 Q${x + 12 * k},94 ${x + 21 * k},101 Q${x + 15 * k},120 ${x + 5 * k},133 Q${x - 1 * k},115 ${x},96Z" fill="${s.squeeze ? '#ffe39a' : '#fff'}" fill-opacity="${s.squeeze ? 1 : .6}" stroke="${LINE}" stroke-width="1.8" stroke-linejoin="round"/>`;
  return fade(area('M69,54 L69,72 C66,82 30,78 22,106 L18,172 L142,172 L138,106 C130,78 94,82 91,72 L91,54Z', SKIN) + `<path d="M69.8,64 L69.8,71 Q80,78 90.2,71 L90.2,64Z" fill="${SHADE}"/>` + area('M46,83 C50,104 50,126 36,136 L34,174 L126,174 L124,136 C110,126 110,104 114,83 L104,81 C102,98 92,106 80,106 C68,106 58,98 56,81Z', TOP, BANDD, 1.6) + line('M80,110 V166', BANDD, 1.6, .5))
    + `<circle cx="80" cy="13" r="10.4" fill="${HAIR}" stroke="${HAIRD}" stroke-width="1.8"/>` + `<ellipse cx="80" cy="42" rx="26" ry="25" fill="${HAIR}" stroke="${HAIRD}" stroke-width="1.8"/>` + line('M66,62 Q74,48 78,22 M94,62 Q86,48 82,22 M80,64 V26', HAIRD, 1.2, .55) + line('M60,34 Q64,26 70,23', SHINE, 2.8, .7)
    + `<path d="M55,34 Q80,20 105,34" stroke="${BANDD}" stroke-width="9.6" fill="none"/><path d="M55,34 Q80,20 105,34" stroke="${BAND}" stroke-width="6.8" fill="none"/>`
    + blade(62 + d, -1) + blade(98 - d, 1) + (s.squeeze ? arrow(46, 148, 'in') + arrow(114, 148, 'in') : '');
};

export function figSVG(spec = {}) {
  U++;
  const body = spec.view === 'side' ? side(spec) : spec.view === 'neck' ? neck(spec) : spec.view === 'back' ? back(spec) : front(spec);
  const t = (x, s) => `<text x="${x}" y="174" font-size="11" fill="#6D6780" text-anchor="middle">${s}</text>`;
  const labels = spec.bare || spec.view === 'side' ? '' : spec.view === 'back' ? t(80, '뒷모습') : t(28, '내 왼쪽') + t(131, '내 오른쪽');
  return `<svg viewBox="0 0 160 178" class="fig" role="img" aria-label="동작 그림">${defs()}${body}${labels}</svg>`;
}
