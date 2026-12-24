// 움직임 검사 신뢰도: 앱 판정 vs 사장님(물리치료사) 판정 일치도 (2026-12-15)
// 기준은 데이터를 보기 전에 정한다(docs/decisions.md 「움직임 검사 일치도 기준」). 결과를 보고 바꾸지 않는다.
// 입력 표 열: 참가자 | 항목 | 앱 | 사장님   (마크다운 표·CSV·탭 구분, core/gate2.js parseTable)
export const AG = { minPeople: 15, minAgree: 0.8, minKappa: 0.6 };
export const ITEMS = ['눈썹', '눈', '코', '미소', '입술', '볼', '턱(벌림)', '턱(옆)', '미소 유형'];

// 답을 같은 말로 맞춘다: 왼쪽/좌/L → L, 오른쪽/우/R → R, 고름/같음/가운데/없음/- → 0
export function norm(s) {
  const x = String(s ?? '').trim().toLowerCase();
  if (!x) return '';
  if (/^(l|왼|좌|본인 ?왼)/.test(x)) return 'L';
  if (/^(r|오른|우|본인 ?오른)/.test(x)) return 'R';
  if (/^(0|고름|고르|같|가운데|없|-|ok|정상)/.test(x)) return '0';
  return x.replace(/\s+/g, '');
}

// 코헨 카파: 우연히 맞을 확률을 뺀 일치도 (1 = 완전 일치, 0 = 우연 수준)
export function kappa(pairs) {
  const n = pairs.length;
  if (!n) return NaN;
  const cats = [...new Set(pairs.flat())];
  const po = pairs.filter(([a, b]) => a === b).length / n;
  const pe = cats.reduce((s, c) => s + (pairs.filter(p => p[0] === c).length / n) * (pairs.filter(p => p[1] === c).length / n), 0);
  return pe === 1 ? (po === 1 ? 1 : 0) : (po - pe) / (1 - pe);
}

export function judgeAgree(rows) {
  const by = {};
  for (const r of rows) {
    const item = String(r['항목'] ?? '').trim(), a = norm(r['앱']), b = norm(r['사장님']);
    if (!item || !a || !b || !String(r['참가자'] ?? '').trim()) continue;
    (by[item] ||= []).push([a, b]);
  }
  const items = Object.entries(by).map(([item, pairs]) => {
    const n = pairs.length, agree = pairs.filter(([a, b]) => a === b).length / n, k = kappa(pairs);
    const verdict = n < AG.minPeople ? '보류' : agree >= AG.minAgree && k >= AG.minKappa ? '앱이 판단' : '참고용';
    return { item, n, agree, kappa: k, verdict, note: n < AG.minPeople ? `${AG.minPeople - n}명 더 필요` : '' };
  });
  items.sort((x, y) => (ITEMS.indexOf(x.item) + 99) % 99 - (ITEMS.indexOf(y.item) + 99) % 99);
  return { items, people: new Set(rows.map(r => String(r['참가자'] ?? '').trim()).filter(Boolean)).size };
}

// 움직임 검사 프로필 → 비교용 앱 판정 (항목, 답). 약한 쪽(덜 움직이는 쪽) 또는 고름.
export function appJudgments(profile) {
  const row = id => profile.rows.find(r => r.id === id);
  const side = r => (!r ? '' : r.level === 'ok' ? '고름' : r.weak === 'L' ? '왼쪽' : '오른쪽');
  const smile = ['grin', 'smile'].map(row).filter(Boolean).sort((a, b) => a.bal - b.bal)[0];
  const op = row('open');
  const out = [['눈썹', side(row('browUp'))], ['눈', side(row('eyeSoft'))], ['코', side(row('nose'))], ['미소', side(smile)],
    ['입술', side(row('pucker'))], ['볼', side(row('puff'))],
    ['턱(벌림)', !op ? '' : Math.abs(op.dev) <= 3 ? '가운데' : op.dev > 0 ? '왼쪽' : '오른쪽'],
    ['턱(옆)', side(row('jawLR'))], ['미소 유형', profile.smile?.type?.name || '']];
  return out.filter(([, v]) => v);
}

// 붙여 넣기용 표 (참가자 이름 칸은 사장님이 채운다. 사장님 칸은 비워 둔다)
export function judgmentTable(profile, who = '참가자N') {
  return ['참가자\t항목\t앱\t사장님', ...appJudgments(profile).map(([k, v]) => `${who}\t${k}\t${v}\t`)].join('\n');
}
