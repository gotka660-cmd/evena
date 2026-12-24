// 측정 결과 → 오늘의 관리 루틴. 근거: docs/exercise-evidence.md
// ⚠ 전문가 감수 전 초안. 베타(G4) 전에 감수 필수 (OWNER_TODO 8).
// 원칙: 구조 항목(눈 높이·코끝·턱끝)은 운동을 붙이지 않고 기록만 한다. 근육·습관 항목만 루틴을 제안한다.
// 문구: "교정·치료·개선 보장" 금지. 좌우는 항상 본인 기준.
import { TH, KEYS, grade } from './measure.js';

export const KIND = { eye: 'structure', nose: 'structure', chin: 'structure', brow: 'muscle', lip: 'muscle', tilt: 'muscle' };
export const MAX_SEC = 300; // 하루 5분 이내 (바쁜 직장인 대상, 앱 설계값)

const sideKo = s => (s === 'L' ? '왼쪽' : '오른쪽');
const other = s => (s === 'L' ? 'R' : 'L');

// 운동 목록. sec = 한 세트 기준 소요 시간(준비 포함 대략값)
export const EX = {
  browLift: { title: '눈썹 고르게 올리기', sec: 60, for: ['brow'],
    steps: low => [`거울 앞에서 양쪽 눈썹을 천천히 같은 높이로 올려요. 본인 ${sideKo(low)} 눈썹이 같이 올라오는지 봐요.`, '3초 유지하고 천천히 내려요. 5번.', '이마에 힘을 세게 주지 않아요. 주름이 깊게 잡히면 멈춰요.'] },
  smileHold: { title: '입꼬리 같은 높이로 미소', sec: 60, for: ['lip', 'tilt'],
    steps: low => [low ? `입을 다문 채 양쪽 입꼬리를 살짝 올려요. 본인 ${sideKo(low)} 입꼬리가 덜 올라가면 그쪽을 조금 더 의식해요.` : '입을 다문 채 양쪽 입꼬리를 같은 높이로 살짝 올려요.', '5초 유지하고 풀어요. 5번.', '세게 웃지 않아요. 편안한 미소 정도면 충분해요.'] },
  cheekAir: { title: '양쪽 볼에 공기 고르게', sec: 45, for: ['tilt', 'lip'],
    steps: () => ['입술을 다물고 양쪽 볼에 공기를 똑같이 채워요.', '10초 유지하고 내쉬어요. 3번.'] },
  jawRelease: { title: '턱 긴장 풀기 (셀프 마사지)', sec: 60, for: [], kind: 'massage',
    steps: () => ['이를 살짝 떼고 입술은 다물어요. 혀는 윗니 뒤에 가볍게 대요.', '양쪽 광대 아래, 이를 꽉 물면 볼록해지는 턱 근육에 손가락 2~3개를 대요.', '아프지 않은 힘으로 작은 원을 그리며 30초씩 양쪽을 똑같이 풀어요.', '아프거나 딸깍 소리가 나면 멈춰요.'] },
  chinTuck: { title: '턱 당기기 (목 자세)', sec: 45, for: [],
    steps: () => ['허리를 펴고 앉아 턱을 뒤로 살짝 당겨요. 고개를 숙이지 않아요.', '3초 유지하고 풀어요. 10번.', '목이 아프면 멈춰요.'] },
};

// 생활 습관 점검 (근거는 관찰 수준이지만 해가 없고 비용이 없다)
export const HABITS = [
  { id: 'chew', text: '음식을 양쪽으로 번갈아 씹었나요?' },
  { id: 'chin', text: '턱을 괴지 않았나요?' },
  { id: 'sleep', text: '한쪽으로만 눕지 않았나요?' },
  { id: 'bag', text: '가방을 양쪽 어깨에 번갈아 멨나요?' },
];

// 루틴 전에 묻는 안전·습관 질문 (답은 기기에만 저장)
export const ASK = [
  { id: 'recentInjection', text: '최근 2주 안에 얼굴에 필러나 보톡스 시술을 받았나요?' },
  { id: 'jawPain', text: '턱이 아프거나 걸리나요? 입이 잘 안 벌어지거나, 벌릴 때 딸깍 소리가 계속 나나요?' },
  { id: 'neckPain', text: '목이 아프거나, 고개를 움직일 때 팔이 저리거나 어지러운가요?' },
  { id: 'shoulderPain', text: '어깨가 아픈가요?' },
  { id: 'skinWound', text: '얼굴 피부에 상처나 염증이 있나요?' },
  { id: 'mouthSore', text: '입안에 상처나 염증이 있거나, 치아 장치를 끼고 있나요?' },
  { id: 'eyeCare', text: '최근에 눈 수술을 받았거나, 눈병이나 눈 통증이 있나요?' },
  { id: 'clench', text: '평소 이를 꽉 무는 습관이 있거나, 자고 나면 턱이 뻐근한가요?' },
];

// ── 맞춤 코칭 (2026-12-14 사장님 요청: 화면의 비대칭 정보에 맞춰 자세히 알려 주기) ──
// 입력: 3장 평균 값(부호 있음, + = 본인 왼쪽이 높음/치우침). 항목마다 "내 결과 → 왜 생길 수 있나 → 오늘 할 일 → 다음 측정에서 볼 것".
// 원인은 단정하지 않는다("~와 관련 있을 수 있어요"). 구조 항목은 운동 없이 습관·기록만.
export const toM = values => Object.fromEntries(KEYS.map(k => [k, { v: Math.abs(values[k]), side: values[k] >= 0 ? 'L' : 'R' }]));

const FOCUS = {
  lip: (s, low) => ({
    found: `본인 ${sideKo(s)} 입꼬리가 ${sideKo(low)}보다 높아요.`,
    why: ['한쪽으로만 씹거나, 한쪽으로만 웃는 습관과 관련 있을 수 있어요.', '피곤하거나 잠이 부족한 날에도 조금씩 달라져요.'],
    todo: [`미소 연습 때 ${sideKo(low)} 입꼬리를 조금 더 의식해서 같은 높이까지 올려요.`, '음식을 양쪽으로 번갈아 씹어요.'],
    check: `다음 측정에서 입꼬리 막대의 점이 가운데(균형) 쪽으로 오는지 봐요.`,
  }),
  tilt: (s, low) => ({
    found: `입꼬리를 이은 선이 눈 선보다 한쪽으로 기울어 있어요(본인 ${sideKo(low)} 쪽이 낮음).`,
    why: ['입 주변 근육을 한쪽으로 더 쓰는 습관(한쪽 씹기, 한쪽으로 말하기)과 관련 있을 수 있어요.'],
    todo: [`볼 공기 채우기 때 양쪽 볼이 똑같이 부풀게, ${sideKo(low)} 볼을 더 의식해요.`, '말하거나 웃을 때 입이 한쪽으로 당겨지는지 거울로 한 번 봐요.'],
    check: '다음 측정에서 입 기울기 숫자가 0에 가까워지는지 봐요.',
  }),
  brow: (s, low) => ({
    found: `본인 ${sideKo(s)} 눈썹이 ${sideKo(low)}보다 높아요.`,
    why: ['화면을 볼 때 한쪽 눈을 찡그리거나 한쪽 눈썹만 올리는 습관과 관련 있을 수 있어요.', '한쪽으로 엎드려 자면 아침에 차이가 커 보일 수 있어요.'],
    todo: [`눈썹 올리기 때 ${sideKo(low)} 눈썹이 같이 올라오는지 거울로 보며 해요.`, `일할 때 ${sideKo(s)} 눈썹에 힘이 들어가 있는지 가끔 확인하고 풀어 줘요.`],
    check: '다음 측정에서 눈썹 막대의 점이 가운데 쪽으로 오는지 봐요.',
  }),
  eye: s => ({
    found: `본인 ${sideKo(s)} 눈이 조금 높아요.`,
    why: ['눈 높이는 얼굴 뼈 모양의 영향이 커요. 운동으로 바뀐다는 근거는 없어요.', '찍을 때 고개가 기울면 차이가 커 보여요.'],
    todo: ['휴대폰·모니터를 볼 때 고개가 한쪽으로 기울지 않게 해요.', '측정할 때 양쪽 귀 높이를 맞춘다고 생각해요.'],
    check: '변화보다 "같은 조건으로 잘 찍혔는지"를 보는 항목이에요.',
  }),
  nose: s => ({
    found: `코끝이 얼굴 가운데선에서 본인 ${sideKo(s)}으로 조금 치우쳐 있어요.`,
    why: ['코 모양은 뼈·연골 구조의 영향이 커서 운동으로 바뀌지 않아요.'],
    todo: ['기록만 해요. 엎드려 자는 습관이 있다면 바로 눕기를 해 봐요.'],
    check: '같은 조건에서 비슷하게 나오면 정상적인 기록이에요.',
  }),
  chin: s => ({
    found: `턱끝이 얼굴 가운데선에서 본인 ${sideKo(s)}으로 치우쳐 있어요.`,
    why: ['턱 모양은 뼈 구조의 영향이 커요.', '턱 괴기, 한쪽으로만 씹기, 이 악물기 습관과 관련 있을 수 있어요.'],
    todo: ['거울 앞에서 입을 천천히 벌릴 때 턱이 가운데로 내려오는지 한 번 봐요(억지로 맞추지 않아요).', '턱 괴기와 이 악물기를 줄여 봐요.'],
    check: '턱이 아프거나 입을 벌릴 때 딸깍 소리가 계속 나면 치과(구강내과) 진료를 먼저 받아요.',
  }),
};

// 반환: { focus: [{key,name,grade,amount,found,why,todo,check}], steady: [이름], routine: buildRoutine 결과 }
export function coachPlan(values, opts = {}) {
  const m = toM(values);
  const order = KEYS.filter(k => grade(k, m[k].v) !== 'good').sort((a, b) => m[b].v / TH[b].t - m[a].v / TH[a].t);
  const focus = order.map(k => ({ key: k, name: TH[k].n, grade: grade(k, m[k].v), kind: KIND[k],
    amount: `${m[k].v.toFixed(1)}${TH[k].u}`, ...FOCUS[k](m[k].side, other(m[k].side)) }));
  const steady = KEYS.filter(k => !order.includes(k)).map(k => TH[k].n);
  return { focus, steady, routine: buildRoutine(m, opts) };
}

// m = measure() 결과, opts = ASK 답 { recentInjection, jawPain, clench }. 반환: { exercises, habits, records, totalSec, notes, measureTips }
export function buildRoutine(m, opts = {}) {
  const flagged = KEYS.filter(k => KIND[k] === 'muscle' && grade(k, m[k].v) !== 'good')
    .sort((a, b) => m[b].v / TH[b].t - m[a].v / TH[a].t); // 눈에 띄는 순
  const picked = [], seen = new Set();
  for (const k of flagged) {
    const low = other(m[k].side); // 낮은 쪽 = 높은 쪽의 반대
    for (const [id, ex] of Object.entries(EX)) {
      if (!ex.for.includes(k) || seen.has(id)) continue;
      seen.add(id); picked.push({ id, title: ex.title, sec: ex.sec, steps: ex.steps(low), reason: `${TH[k].n}: 본인 ${sideKo(m[k].side)}이 높아요` });
      break; // 항목당 운동 1개
    }
  }
  if (!picked.length) picked.push({ id: 'smileHold', title: EX.smileHold.title, sec: EX.smileHold.sec, steps: EX.smileHold.steps(null), reason: '유지 루틴' });
  // 마사지는 안전 조건을 먼저 본다: 시술 후 2주·턱 통증이면 빼고 안내만
  const noMassage = opts.recentInjection || opts.jawPain;
  if (opts.clench && !noMassage) picked.push({ id: 'jawRelease', title: EX.jawRelease.title, sec: EX.jawRelease.sec, steps: EX.jawRelease.steps(), reason: '이를 꽉 무는 습관 (턱 긴장 관리)' });
  picked.push({ id: 'chinTuck', title: EX.chinTuck.title, sec: EX.chinTuck.sec, steps: EX.chinTuck.steps(), reason: '자세 습관' });
  let total = 0; const exercises = picked.filter(e => (total + e.sec <= MAX_SEC) && (total += e.sec));

  const records = KEYS.filter(k => KIND[k] === 'structure').map(k => ({
    key: k, name: TH[k].n, grade: grade(k, m[k].v),
    note: grade(k, m[k].v) === 'bad' ? '얼굴 뼈 구조의 영향이 커서 운동으로 바뀐다는 근거는 없어요. 신경 쓰이면 전문의 상담을 고려해 보세요.' : '기록만 해요. 같은 조건으로 찍어 변화를 지켜봐요.',
  }));
  const notes = ['얼굴 운동의 효과 근거는 아직 약해요. 4주마다 같은 조건으로 측정해서 실제로 달라졌는지 함께 확인해요.'];
  if (opts.recentInjection) notes.unshift('시술 후 2주 동안은 얼굴 마사지를 빼 두었어요. 시술받은 곳의 안내를 먼저 따라 주세요.');
  if (opts.jawPain) notes.unshift('턱 통증이나 딸깍 소리가 계속되면 마사지 대신 치과(구강내과) 진료를 고려해 보세요.');
  return {
    exercises, habits: HABITS, records, totalSec: total, notes,
    measureTips: ['매번 비슷한 시간대에 재요. 자고 일어나서 30분 이상 지난 뒤가 좋아요.'],
  };
}
