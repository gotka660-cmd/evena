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
  { id: 'jawPain', text: '턱이 아프거나, 입을 벌릴 때 딸깍 소리가 계속 나나요?' },
  { id: 'clench', text: '평소 이를 꽉 무는 습관이 있거나, 자고 나면 턱이 뻐근한가요?' },
];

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
