// 개인 맞춤 운동 (2026-12-14 사장님 요청: 결과 화면과 운동 화면을 나누고, 초등학생도 따라 할 수 있게)
// 입력: 3장 평균 값(부호 있음, + = 본인 왼쪽이 높음/치우침) + 안전 질문 답.
// 운동마다: 그림이 붙은 짧은 단계(pics) + "같이 하기" 재생 순서(play: 준비 → 반복 동작 × 횟수 × 세트).
// 그림은 core/exfig.js (직접 그린 그림, 거울 기준: 그림 왼쪽 = 내 왼쪽).
// ⚠ 전문가(물리치료사) 감수 전 초안. 문구: 교정·치료·개선 보장 금지, 좌우는 본인 기준.
import { TH, KEYS, grade } from './measure.js';
import { STAGES } from './progress.js';
import { nearSame } from './display.js';

const ko = s => (s === 'L' ? '왼쪽' : '오른쪽');
const opp = s => (s === 'L' ? 'R' : 'L');
const P = (say, fig = {}, sec = 3) => ({ say, fig, sec });
const H = (say, fig, sec, cue) => ({ say, fig, sec, hold: true, ...(cue ? { cue } : {}) }); // 버티는 동작: 적힌 초와 똑같이 재생. cue = 두 번째부터 읽을 짧은 말

// make가 title을 돌려주면 그 이름을 쓴다: 양쪽을 같이 할 때와 한쪽만 할 때 이름이 달라야 헷갈리지 않는다(12/22 사장님)
// 각 운동: make(hi, lo) — hi = 높은(더 쓰는) 쪽 'L'|'R', lo = 낮은 쪽. 둘 다 null이면 양쪽 고르게.
// 반환: { goal, prep:[P], loop:[P], reps, sets, feel, mistakes:[[실수, 이렇게]], easier, harder }
export const EXDB = {
  tongueRest: { title: '혀 자리 잡기', kind: 'base',
    make: () => ({
      goal: '얼굴 힘을 빼는 기본자세예요.',
      // 준비(입술·혀 자리)는 처음 한 번만, 숨쉬기만 되풀이한다(12/22 사장님)
      prep: [P('거울을 보고 허리를 쭉 펴고 앉아요.', {}, 4),
        P('입술은 살짝 닫고, 위아래 이는 서로 닿지 않게 살짝 떼요.', { view: 'side', tongue: true }, 5),
        P('혀를 입천장에 착 붙여요. 혀끝은 윗니 바로 뒤에 둬요.', { view: 'side', tongue: true }, 5)],
      loop: [P('그대로 코로 천천히 숨 쉬어요.', { view: 'side', tongue: true }, 10)],
      reps: 3, sets: 1,
      feel: '볼과 턱이 말랑말랑해져요.',
      mistakes: [['이를 꽉 물고 있어요', '위아래 이를 살짝 떼요'], ['혀로 앞니를 밀어요', '혀는 입천장으로 올려요']],
    }) },
  browBalance: { title: '눈썹 똑같이 올리기', kind: 'muscle',
    make: (hi, lo) => {
      if (!lo) return {
        goal: '양쪽 눈썹을 똑같은 높이로 올리는 연습이에요.',
        prep: [P('거울을 보고 혀 자리를 잡아요.', {}, 3)],
        loop: [P('양쪽 눈썹을 위로 쭉 올려요.', { brow: { L: -9, R: -9 }, arrow: [{ side: 'L', at: 'brow', dir: 'up' }, { side: 'R', at: 'brow', dir: 'up' }] }, 3),
          H('그대로 멈춰요. 하나, 둘, 셋.', { brow: { L: -9, R: -9 } }, 3), P('천천히 내려요.', { arrow: [{ side: 'L', at: 'brow', dir: 'down' }, { side: 'R', at: 'brow', dir: 'down' }] }, 3)],
        reps: 8, sets: 2, feel: '이마 양쪽이 똑같이 당겨져요.',
        mistakes: [['눈만 크게 떠요', '눈썹이 올라가는지 거울로 봐요']],
      };
      const hold = { spot: 'brow', finger: [{ side: hi, at: 'forehead' }] }; // spot: 얼굴 위 동그라미는 잡아 줄 쪽 눈썹 바로 위
      return {
        title: `${ko(lo)} 눈썹 따로 올리기`, goal: `덜 올라가는 ${ko(lo)} 눈썹만 따로 써 보는 연습이에요.`,
        prep: [P(`손가락 두 개를 ${ko(hi)} 눈썹 위 이마에 살짝 올려요. 그쪽 눈썹이 못 움직이게 잡아 주는 거예요.`, hold, 6)],
        loop: [P(`${ko(lo)} 눈썹만 위로 쭉 올려요.`, { ...hold, brow: { [lo]: -9 }, arrow: [{ side: lo, at: 'brow', dir: 'up' }], glow: [{ side: lo, at: 'forehead' }] }, 3),
          H('그대로 멈춰요. 하나, 둘, 셋.', { ...hold, brow: { [lo]: -9 }, glow: [{ side: lo, at: 'forehead' }] }, 3),
          P('천천히 내려요.', { ...hold, arrow: [{ side: lo, at: 'brow', dir: 'down' }] }, 3)],
        reps: 8, sets: 2,
        feel: `${ko(lo)} 이마가 위로 당겨져요(그림의 노란 곳).`,
        mistakes: [['눈만 크게 떠요', '눈썹이 올라가는지 거울로 봐요'], ['빠르게 튕겨요', '셋을 세며 천천히'], ['이마에 주름이 깊게 생길 만큼 세게 해요', '반만 힘을 줘요']],
        easier: '손가락 없이 양쪽을 같이 올리며 거울로만 봐요.',
      };
    } },
  browRelax: { title: '이마 풀기', kind: 'massage',
    make: hi => {
      const on = (at, x) => (hi ? [hi] : ['L', 'R']).map(side => ({ side, at, ...x }));
      return {
        goal: hi ? `힘이 더 들어간 ${ko(hi)} 이마를 부드럽게 풀어요.` : '이마와 미간을 부드럽게 풀어요.',
        prep: [P('손을 깨끗이 하고, 눈을 살짝 감아요.', { eyes: 'closed' }, 3)],
        loop: [P(`${hi ? ko(hi) : '양쪽'} 눈썹 위에 손끝을 대고 작은 동그라미를 그려요.`, { eyes: 'closed', finger: on('brow'), arrow: on('brow', { dir: 'circle' }) }, 20),
          P('눈썹 사이(미간)도 작은 동그라미를 그려요.', { eyes: 'closed', finger: [{ side: 'R', at: 'midbrow' }], arrow: [{ side: 'R', at: 'midbrow', dir: 'circle' }] }, 20),
          P('손을 내리고 눈썹 힘을 쭉 빼요.', { eyes: 'closed' }, 10)],
        reps: 1, sets: 1,
        feel: '이마가 가벼워지고 미간이 펴져요.',
        mistakes: [['빨개질 만큼 세게 문질러요', '피부가 살짝 움직일 만큼만']],
      };
    } },
  smileIso: { title: '입꼬리 똑같이 올리기', kind: 'muscle',
    make: (hi, lo) => {
      if (!lo) return {
        goal: '양쪽 입꼬리를 똑같은 높이로 올리는 연습이에요.',
        prep: [P('거울을 보고 혀 자리를 잡아요. 입술은 살짝 닫아요.', {}, 3)],
        loop: [P('양쪽 입꼬리를 귀 쪽으로 똑같이 올려요. 살짝 웃듯이요.', { mouth: { shape: 'smile', L: -6, R: -6 }, arrow: [{ side: 'L', at: 'mouthCorner', dir: 'upOut' }, { side: 'R', at: 'mouthCorner', dir: 'upOut' }] }, 3),
          H('그대로 멈춰요. 다섯까지 세요.', { mouth: { shape: 'smile', L: -6, R: -6 } }, 5), P('천천히 내려요.', {}, 3)],
        reps: 8, sets: 2, feel: '양쪽 볼이 똑같이 올라가요.',
        mistakes: [['입술을 옆으로만 당겨요', '귀 쪽 위로 올려요']],
      };
      const hold = { spot: 'mouthBeside', finger: [{ side: hi, at: 'mouthCorner' }] };
      return {
        title: `${ko(lo)} 입꼬리 따로 올리기`, goal: `덜 올라가는 ${ko(lo)} 입꼬리만 따로 써 보는 연습이에요.`,
        prep: [P(`검지 손가락으로 ${ko(hi)} 입꼬리 옆을 살짝 눌러요. 그쪽이 못 움직이게 잡아 주는 거예요.`, hold, 6)],
        loop: [P(`${ko(lo)} 입꼬리만 귀 쪽으로 올려요. 살짝 웃듯이요.`, { ...hold, mouth: { shape: 'smile', [lo]: -7 }, arrow: [{ side: lo, at: 'mouthCorner', dir: 'upOut' }], glow: [{ side: lo, at: 'cheek' }] }, 3),
          H('그대로 멈춰요. 다섯까지 세요.', { ...hold, mouth: { shape: 'smile', [lo]: -7 }, glow: [{ side: lo, at: 'cheek' }] }, 5),
          P('천천히 내려요.', hold, 3)],
        reps: 8, sets: 2,
        feel: `${ko(lo)} 광대 아래 볼이 위로 올라가요(그림의 노란 곳).`,
        mistakes: [['입술을 옆으로만 당겨요', '귀 쪽 위로 올려요'], ['눈을 찡그려요', '눈은 편하게 떠요'], ['턱이 같이 돌아가요', '턱은 가만히']],
        easier: '손가락 없이 양쪽을 같이 올리며 거울로만 봐요.',
      };
    } },
  oe: { title: '"오–이" 입 모양', kind: 'muscle', per: '"오"와 "이"를 이어서 하면 1번이에요',
    make: () => ({
      goal: '입 둘레를 양쪽 똑같이 써요.',
      prep: [P('거울을 보고, 코 바로 아래에 입 가운데를 맞춰요.', { chinLine: true }, 4)],
      loop: [H('"오~" 하고 입술을 앞으로 쭉 모아요.', { mouth: { shape: 'o' } }, 2, '오'),
        H('"이~" 하고 양쪽 입꼬리를 옆으로 똑같이 당겨요.', { mouth: { shape: 'e' } }, 2, '이')],
      reps: 10, sets: 2,
      feel: '입 둘레가 따뜻해져요.',
      mistakes: [['소리를 크게 내요', '소리 없이 입 모양만'], ['입을 크게 벌려요', '입술만 움직여요']],
      easier: '다섯 번만 천천히 해요.',
    }) },
  cheekShift: { title: '볼 바람 옮기기', kind: 'muscle', per: '왼쪽과 오른쪽을 다 하면 1번이에요',
    make: (hi, lo) => ({
      goal: lo ? `${ko(lo)} 볼을 조금 더 써 보는 연습이에요.` : '양쪽 볼을 고르게 써요.',
      prep: [P('입술을 꼭 다물어요.', {}, 2)],
      loop: [P('볼에 바람을 가득 넣어요.', { puff: 'both' }, 2),
        H(`바람을 ${lo ? ko(lo) : '내 왼쪽'} 볼로 옮겨서 버텨요.`, { puff: lo || 'L' }, 5),
        P(hi ? `이번엔 ${ko(hi)} 볼로 가볍게 옮겨요. 여기서는 버티지 않아요.` : '이번엔 내 오른쪽 볼로 옮겨서 똑같이 버텨요.', { puff: hi || 'R' }, 3),
        P('후~ 하고 내쉬어요.', { mouth: { shape: 'o' } }, 2)],
      reps: 6, sets: 1,
      feel: lo ? `${ko(lo)} 볼과 입꼬리 옆이 단단해져요.` : '양쪽 볼이 번갈아 단단해져요.',
      mistakes: [['바람이 입술 사이로 새요', '입술을 더 꼭 다물어요']],
    }) },
  // 아래 3개: NHS 얼굴 운동 안내서(University Hospital Southampton) 순서·방법 참고 (docs/exercise-evidence.md)
  warmup: { title: '얼굴 전체 풀기 (준비 마사지)', kind: 'massage',
    make: () => ({
      goal: '운동 전에 얼굴 전체를 따뜻하게 풀어요. 병원 얼굴 운동 안내서도 마사지로 시작해요.',
      prep: [P('손을 깨끗이 하고, 로션을 조금 발라요. 이는 살짝 떼요.', {}, 4)],
      loop: [P('양쪽 관자놀이(눈꼬리 옆)에 손가락을 대고 작은 동그라미를 그려요.', { spot: 'temple', finger: [{ side: 'L', at: 'brow' }, { side: 'R', at: 'brow' }], arrow: [{ side: 'L', at: 'brow', dir: 'circle' }, { side: 'R', at: 'brow', dir: 'circle' }] }, 15),
        P('앞머리를 넘기고 이마를 손가락으로 지그재그로 가볍게 쓸어요.', { finger: [{ side: 'L', at: 'forehead' }], arrow: [{ side: 'L', at: 'forehead', dir: 'toR' }] }, 15),
        P('양쪽 볼을 아래 방향으로 동그라미를 그리며 쓸어내려요.', { finger: [{ side: 'L', at: 'cheek' }, { side: 'R', at: 'cheek' }], arrow: [{ side: 'L', at: 'cheek', dir: 'down' }, { side: 'R', at: 'cheek', dir: 'down' }] }, 15),
        P('턱선과 턱끝을 작은 동그라미로 풀어요.', { spot: 'jawLine', finger: [{ side: 'L', at: 'jaw' }, { side: 'R', at: 'jaw' }], arrow: [{ at: 'chin', dir: 'circle' }] }, 15)],
      reps: 1, sets: 1,
      feel: '얼굴이 따뜻하고 가벼워져요.',
      mistakes: [['세게 문질러요', '피부가 살짝 움직일 만큼만'], ['빨리 해요', '천천히 숨 쉬며']],
    }) },
  smileSteps: { title: '작은 미소 3단계', kind: 'muscle', per: '한쪽씩, 그다음 양쪽까지 하면 1번이에요',
    make: (hi, lo) => {
      const good = hi || 'L', weak = lo || 'R', mid = { chinLine: true }; // 고른 편이면 '잘 되는 쪽'을 정하지 않고 왼쪽 → 오른쪽 → 양쪽 (검수 12/21)
      return {
        goal: `${lo ? '잘 되는 쪽 → 덜 되는 쪽 → 양쪽' : '왼쪽 → 오른쪽 → 양쪽'} 순서로 작은 미소를 지어요. 인중(코 밑 홈)이 가운데에 있게 해요.`,
        prep: [P('거울 앞에서 코 밑 인중을 가운데 선에 맞춰요.', mid, 5)],
        loop: [P(`먼저 ${lo ? '잘 되는 ' : '내 '}${ko(good)}으로만 작게 미소 지어요.`, { ...mid, mouth: { shape: 'smile', [good]: -5 }, arrow: [{ side: good, at: 'mouthCorner', dir: 'upOut' }] }, 4),
          P('힘을 빼요.', mid, 3),
          P(`이번엔 ${lo ? '' : '내 '}${ko(weak)}으로만 작게 미소 지어요.`, { ...mid, mouth: { shape: 'smile', [weak]: -5 }, arrow: [{ side: weak, at: 'mouthCorner', dir: 'upOut' }], ...(lo ? { glow: [{ side: weak, at: 'cheek' }] } : {}) }, 4),
          P('힘을 빼요.', mid, 3),
          H('양쪽 같이 작게 미소 지어요. 인중은 가운데 그대로.', { ...mid, mouth: { shape: 'smile', L: -5, R: -5 }, arrow: [{ side: 'L', at: 'mouthCorner', dir: 'upOut' }, { side: 'R', at: 'mouthCorner', dir: 'upOut' }] }, 5),
          P('천천히 풀어요.', mid, 3)],
        reps: 4, sets: 1,
        feel: '미소를 지어도 인중이 한쪽으로 끌려가지 않아요.',
        mistakes: [['크게 활짝 웃어요', '입꼬리만 살짝, 작게'], ['인중이 한쪽으로 끌려가요', '그쪽 힘을 빼고 더 작게']],
        easier: '양쪽 같이 하기만 해요.',
      };
    } },
  lipSounds: { title: '소리 내며 입술 쓰기', kind: 'muscle', per: '파·마·우·이를 다 하면 1번이에요',
    make: () => ({
      goal: '말할 때처럼 입술을 양쪽 고르게 써요. 인중이 가운데에 있게 해요.',
      prep: [P('거울 앞에서 인중을 가운데 선에 맞춰요.', { chinLine: true }, 4)],
      loop: [P('"파, 파, 파, 파" — 입술을 붙였다 떼요.', { chinLine: true, mouth: { shape: 'open' } }, 5),
        P('"마, 마, 마, 마" — 입술을 꼭 붙였다 떼요.', { chinLine: true }, 5),
        P('"우, 우, 우, 우" — 입술을 앞으로 모아요.', { chinLine: true, mouth: { shape: 'o' } }, 5),
        P('"이, 이, 이, 이" — 양쪽 입꼬리를 똑같이 옆으로.', { chinLine: true, mouth: { shape: 'e' } }, 5)],
      reps: 2, sets: 1,
      feel: '입술 양쪽이 같이 움직이고, 인중이 가운데에 있어요.',
      mistakes: [['소리를 크게 내요', '작게, 입 모양에 집중'], ['인중이 한쪽으로 가요', '천천히, 더 작게']],
    }) },
  cheekRelax: { title: '볼 풀기', kind: 'massage',
    make: hi => {
      const on = (at, x) => (hi ? [hi] : ['L', 'R']).map(side => ({ side, at, ...x }));
      return {
        goal: hi ? `더 당겨진 ${ko(hi)} 볼을 부드럽게 풀어요.` : '볼을 부드럽게 풀어요.',
        prep: [P('손을 깨끗이 하고, 이를 살짝 떼요.', {}, 3)],
        loop: [P(`손가락 세 개를 ${hi ? ko(hi) : '양쪽'} 볼(광대뼈 바로 아래)에 대고 작은 동그라미를 그려요.`, { finger: on('cheek'), arrow: on('cheek', { dir: 'circle' }) }, 30),
          P('입꼬리 옆에서 귀 쪽으로 쓸어 올려요.', { finger: on('mouthCorner'), arrow: on('mouthCorner', { dir: 'upOut' }) }, 15)],
        reps: 1, sets: 1,
        feel: '볼이 따뜻하고 말랑해져요.',
        mistakes: [['멍이 들 만큼 세게 눌러요', '아프지 않게 살살']],
      };
    } },
  jawOpen: { title: '턱 가운데로 입 벌리기', kind: 'muscle',
    make: () => ({
      goal: '입을 벌릴 때 턱이 가운데로 내려가게 연습해요.',
      prep: [P('거울 앞에 바로 앉아요. 코 아래로 가운데 선이 있다고 생각해요.', { chinLine: true }, 4),
        P('혀끝을 입천장에 붙여요.', { view: 'side', tongue: true }, 3)],
      loop: [P('혀를 붙인 채 입을 천천히 벌려요. 턱이 가운데 선을 따라 내려가요.', { mouth: { shape: 'open' }, chinLine: true, arrow: [{ at: 'chin', dir: 'down' }] }, 3),
        P('천천히 다물어요.', { chinLine: true }, 3)],
      reps: 10, sets: 1,
      feel: '턱 양쪽이 같이 움직여요.',
      mistakes: [['입을 크게 벌려요', '혀가 떨어지지 않을 만큼만'], ['딸깍 소리가 나는데 계속해요', '멈추고 쉬어요']],
      easier: '거울만 보며 세 번.',
    }) },
  masseter: { title: '씹는 근육 풀기', kind: 'massage',
    make: () => ({
      goal: '이를 꽉 물 때 쓰는 턱 옆 근육을 양쪽 똑같이 풀어요.',
      prep: [P('이를 한 번 꽉 물어 봐요. 귀 앞 볼에 볼록 나오는 곳이 있어요.', { glow: [{ side: 'L', at: 'jaw' }, { side: 'R', at: 'jaw' }] }, 4),
        P('이제 힘을 빼고 이를 살짝 떼요.', {}, 3)],
      loop: [P('그 볼록한 곳에 손가락을 대고 작은 동그라미를 그려요. 먼저 내 왼쪽.', { finger: [{ side: 'L', at: 'jaw' }], arrow: [{ side: 'L', at: 'jaw', dir: 'circle' }] }, 30),
        P('이번엔 내 오른쪽도 똑같이.', { finger: [{ side: 'R', at: 'jaw' }], arrow: [{ side: 'R', at: 'jaw', dir: 'circle' }] }, 30)],
      reps: 1, sets: 1,
      feel: '턱 옆이 말랑해져요.',
      mistakes: [['한쪽만 세게 해요', '양쪽 같은 힘으로'], ['아픈데 계속해요', '바로 멈춰요']],
    }) },
  // ↓ 움직임 검사(core/motion.js) 결과로만 고르는 운동 (2026-12-14)
  eyeClose: { title: '눈 부드럽게 감기', kind: 'muscle',
    make: (hi, lo) => ({
      goal: lo ? `덜 감기는 ${ko(lo)} 눈을 힘 빼고 끝까지 감는 연습이에요.` : '눈을 감을 때 입은 가만히 두고 눈만 감는 연습이에요.',
      prep: [P('거울을 보고 혀 자리를 잡아요. 얼굴 힘을 쭉 빼요.', {}, 3)],
      loop: [P('잠자듯이 눈을 아주 천천히 감아요. 셋을 세며 감아요.', { eyes: 'closed', glow: lo ? [{ side: lo, at: 'eye' }] : [] }, 3),
        H('감은 채로 멈춰요. 하나, 둘, 셋.', { eyes: 'closed' }, 3),
        P('천천히 눈을 떠요.', {}, 3)],
      reps: 8, sets: 2,
      feel: lo ? `${ko(lo)} 눈꺼풀이 부드럽게 끝까지 닫혀요.` : '눈만 닫히고 입가는 편해요.',
      mistakes: [['눈을 꽉 찡그려요', '힘은 반만, 잠자듯이'], ['입꼬리가 같이 당겨져요', '입은 가만히, 거울로 확인해요']],
      easier: '다섯 번만 천천히 해요.',
    }) },
  smileEyeOpen: { title: '눈은 그대로, 입만 웃기', kind: 'muscle',
    make: hi => {
      const s = hi || 'R';
      return {
        goal: hi ? `웃을 때 ${ko(hi)} 눈이 같이 감기지 않게, 입만 따로 웃는 연습이에요.` : '웃을 때 눈은 그대로 두고 입만 웃는 연습이에요.',
        prep: [P(`손가락 하나를 ${hi ? ko(hi) : '한쪽'} 눈꼬리 옆에 살짝 대요. 눈이 감기면 손끝에 느껴져요.`, { finger: [{ side: s, at: 'eye' }] }, 5)],
        loop: [P('눈은 동그랗게 뜬 채로, 입꼬리만 천천히 올려요.', { finger: [{ side: s, at: 'eye' }], mouth: { shape: 'smile', L: -5, R: -5 }, arrow: [{ side: 'L', at: 'mouthCorner', dir: 'upOut' }, { side: 'R', at: 'mouthCorner', dir: 'upOut' }] }, 3),
          H('눈이 그대로인지 거울로 보며 멈춰요. 하나, 둘, 셋.', { finger: [{ side: s, at: 'eye' }], mouth: { shape: 'smile', L: -5, R: -5 }, glow: [{ side: s, at: 'eye' }] }, 3),
          P('천천히 내려요.', { finger: [{ side: s, at: 'eye' }] }, 3)],
        reps: 8, sets: 2,
        feel: '입 옆만 움직이고 눈가는 편해요.',
        mistakes: [['웃을 때 눈이 같이 작아져요', '웃는 크기를 반으로 줄여요'], ['눈을 억지로 크게 떠요', '눈은 편하게 뜬 그대로']],
        easier: '아주 작게 웃는 것부터 해요.',
      };
    } },
  jawSlide: { title: '아래턱 옆으로 밀기', kind: 'muscle', per: '양옆으로 다 밀면 1번이에요',
    make: (hi, lo) => {
      const w = lo || 'L', o = opp(w), dir = s => (s === 'L' ? 'toL' : 'toR');
      return {
        goal: lo ? `아래턱이 덜 가는 ${ko(lo)}쪽 움직임을 부드럽게 연습해요.` : '아래턱을 양옆으로 똑같이 움직여요.',
        prep: [P('입술을 살짝 벌리고, 위아래 이를 살짝 떼요.', { chinLine: true }, 3)],
        loop: [P(`아래턱을 ${ko(w)}으로 천천히 밀어요. 아프지 않을 만큼만.`, { chinLine: true, jaw: w, arrow: [{ at: 'chin', dir: dir(w) }] }, 3),
          H('그대로 멈춰요. 하나, 둘, 셋.', { chinLine: true, jaw: w }, 3),
          P('가운데로 천천히 돌아와요.', { chinLine: true }, 2),
          P(`${ko(o)}으로도 한 번 밀어요.`, { chinLine: true, jaw: o, arrow: [{ at: 'chin', dir: dir(o) }] }, 3),
          P('가운데로 돌아와요.', { chinLine: true }, 2)],
        reps: 6, sets: 1,
        feel: '귀 앞 턱 관절 쪽이 부드럽게 움직여요.',
        mistakes: [['고개가 같이 돌아가요', '고개는 가만히, 턱만'], ['딸깍 소리나 통증이 있어요', '바로 멈춰요']],
        easier: '세 번만 아주 조금씩.',
      };
    } },
  headLevel: { title: '고개 수평 맞추기', kind: 'posture',
    make: () => ({
      goal: '휴대폰을 볼 때 고개가 기우는 버릇을 알아차려요.',
      // 자세 잡기는 처음 한 번만, 눈 감고 버티기와 확인만 되풀이한다(12/22 사장님)
      prep: [P('거울 앞에 바르게 앉아요.', {}, 3), P('양쪽 귀 높이가 같은지 봐요.', { level: true }, 4),
        P('머리 꼭대기를 실로 위로 당기는 느낌으로 서요.', { level: true }, 10)],
      loop: [H('눈을 감고 그대로 버텨요.', { level: true, eyes: 'closed' }, 10),
        P('눈을 뜨고 귀 높이를 다시 봐요. 기울었으면 똑바로 맞춰요.', { level: true }, 4)],
      reps: 3, sets: 1,
      feel: '목 양옆이 똑같이 늘어나요.',
      mistakes: [['어깨가 같이 올라가요', '어깨는 툭 내려요']],
    }) },
  chinTuck: { title: '턱 당기기', kind: 'posture',
    make: () => ({
      goal: '앞으로 나온 목 자세를 바로 해요.',
      prep: [P('허리를 펴고 앉아요.', { view: 'side' }, 3)],
      loop: [P('고개는 숙이지 말고, 턱을 뒤로 쏙 당겨요.', { view: 'side', tuck: true }, 3),
        H('그대로 멈춰요. 하나, 둘, 셋.', { view: 'side', tuck: true }, 3),
        P('천천히 풀어요.', { view: 'side' }, 2)],
      reps: 10, sets: 1,
      feel: '목 뒤가 길어져요.',
      mistakes: [['고개를 숙여요', '눈높이는 그대로, 턱만 뒤로'], ['숨을 참아요', '숨은 편하게']],
    }) },
  // ↓ 새 운동 7가지 (2026-12-22 사장님 확인 "그냥 넣고": 양은 docs/new-exercises-draft.md 표 그대로, 세기는 올리지 않는다)
  fishMouth: { title: '물고기 입', kind: 'muscle',
    make: () => { const f = { arrow: [{ side: 'L', at: 'cheek', dir: 'in' }, { side: 'R', at: 'cheek', dir: 'in' }] }; return {
      goal: '양쪽 볼을 안으로 똑같이 모아 보는 연습이에요.',
      prep: [P('입술을 다물고, 위아래 이를 살짝 떼요.', {}, 3)],
      loop: [P('양 볼을 안으로 쏙 빨아들여요. 양쪽을 똑같이 해요.', f, 3), H('그대로 버텨요. 다섯까지 세요.', { ...f, glow: [{ side: 'L', at: 'cheek' }, { side: 'R', at: 'cheek' }] }, 5), P('힘을 빼요.', {}, 2)],
      reps: 5, sets: 1,
      feel: '양쪽 볼이 안쪽으로 똑같이 당겨져요.',
      mistakes: [['볼 안쪽 살을 깨물어요', '이를 떼고 볼만 모아요'], ['한쪽 볼만 들어가요', '더 작게, 양쪽 같이']],
    }; } },
  lipsOnly: { title: '눈은 가만히, 입만 오므리기', kind: 'muscle',
    make: () => ({
      goal: '눈은 편하게 두고 입술만 따로 움직이는 연습이에요.',
      prep: [P('거울을 보고 눈을 편하게 떠요.', {}, 3)],
      loop: [P('입술만 앞으로 천천히 모아요. 눈은 그대로예요.', { mouth: { shape: 'o' } }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', { mouth: { shape: 'o' } }, 3), P('힘을 빼요.', {}, 2)],
      reps: 6, sets: 1,
      feel: '입술만 움직이고 눈가는 편해요.',
      mistakes: [['입을 모을 때 눈이 같이 작아져요', '입을 반만 모아요']],
    }) },
  foreStretch: { title: '이마 위아래로 늘리기', kind: 'stretch', per: '왼쪽과 오른쪽을 다 하면 1번이에요',
    make: () => { const s = side => ({ finger: [{ side, at: 'forehead', spot: 'hairline' }, { side, at: 'brow', spot: 'browLine' }], arrow: [{ side, at: 'forehead', dir: 'up' }, { side, at: 'brow', dir: 'down' }] }); return {
      goal: '이마 피부를 위아래로 살살 늘려요.',
      prep: [P('손을 깨끗이 하고, 이마 힘을 쭉 빼요.', {}, 3)],
      loop: [P('왼쪽 이마예요. 한 손가락은 머리선, 하나는 눈썹 위에 대요.', { finger: s('L').finger }, 3), H('서로 반대쪽으로 살살 밀어 늘려요.', s('L'), 5, '살살 늘려요.'),
        P('이번엔 오른쪽 이마도 똑같이 대요.', { finger: s('R').finger }, 3), H('서로 반대쪽으로 살살 밀어 늘려요.', s('R'), 5, '살살 늘려요.')],
      reps: 5, sets: 1,
      feel: '이마가 부드럽게 당겨져요. 아프지는 않아요.',
      mistakes: [['빨개질 만큼 세게 밀어요', '피부가 살짝 당겨질 만큼만']],
    }; } },
  browOnly: { title: '입은 가만히, 눈썹만 올리기', kind: 'muscle',
    make: () => { const f = { brow: { L: -5, R: -5 } }; return {
      goal: '입과 턱은 편하게 두고 눈썹만 따로 움직이는 연습이에요.',
      prep: [P('거울을 보고 입술과 턱 힘을 빼요.', {}, 3)],
      loop: [P('양쪽 눈썹만 작게 올려요. 입은 그대로예요.', { ...f, arrow: [{ side: 'L', at: 'brow', dir: 'up' }, { side: 'R', at: 'brow', dir: 'up' }] }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', f, 3), P('천천히 내려요.', {}, 3)],
      reps: 6, sets: 1,
      feel: '이마만 움직이고 입가는 편해요.',
      mistakes: [['입술에 같이 힘이 들어가요', '입을 살짝 벌리고 해요']],
    }; } },
  jawHold: { title: '턱 살짝 버티기', kind: 'muscle', per: '왼쪽·오른쪽·위를 다 하면 1번이에요',
    make: () => { const f = dir => ({ finger: [{ side: 'R', at: 'chin' }], arrow: [{ at: 'chin', dir }] }), h = d => H('턱은 그대로 버텨요. 하나, 둘.', f(d), 2); return {
      goal: '손가락으로 살짝 밀어도 턱을 가운데에 두는 연습이에요.',
      prep: [P('이를 살짝 떼고 손가락을 턱끝에 대요. 힘은 10 중 2만 써요.', { finger: [{ side: 'R', at: 'chin' }] }, 5)],
      loop: [P('손가락으로 턱을 왼쪽으로 살짝 밀어요.', f('toL'), 2), h('toL'), P('이번엔 오른쪽으로 살짝 밀어요.', f('toR'), 2), h('toR'), P('이번엔 위로 살짝 밀어요.', f('up'), 2), h('up')],
      reps: 5, sets: 1,
      feel: '턱이 움직이지 않고 턱 주변에 살짝만 힘이 들어가요.',
      mistakes: [['세게 밀어요', '10 중 2만큼만'], ['이를 꽉 물어요', '위아래 이를 살짝 떼요']],
    }; } },
  neckSide: { title: '목 옆 늘리기', kind: 'stretch', per: '왼쪽과 오른쪽을 다 하면 1번이에요',
    make: () => ({
      goal: '목 옆을 양쪽 똑같이 부드럽게 늘려요.',
      prep: [P('바르게 앉아 어깨 힘을 툭 빼요.', { view: 'neck' }, 3)],
      loop: [P('왼쪽 귀를 왼쪽 어깨로 천천히 내려요.', { view: 'neck', tilt: true }, 3), H('편하게 숨 쉬며 그대로 있어요.', { view: 'neck', tilt: true }, 15), P('천천히 가운데로 돌아와요.', { view: 'neck' }, 3),
        P('오른쪽 귀를 오른쪽 어깨로 천천히 내려요.', { view: 'neck', tilt: 'R' }, 3), H('편하게 숨 쉬며 그대로 있어요.', { view: 'neck', tilt: 'R' }, 15), P('천천히 가운데로 돌아와요.', { view: 'neck' }, 3)],
      reps: 3, sets: 1,
      feel: '내린 쪽 반대편 목 옆이 부드럽게 늘어나요.',
      mistakes: [['어깨가 같이 올라가요', '어깨는 툭 내려요'], ['손으로 머리를 당겨요', '머리 무게로만 늘려요']],
    }) },
  shoulderSet: { title: '날개뼈 모으기', kind: 'posture',
    make: () => ({
      goal: '앞으로 말린 어깨를 펴고 바르게 앉아요.',
      prep: [P('바르게 앉아 팔을 편하게 내려요.', { view: 'back' }, 3)],
      loop: [P('양쪽 날개뼈를 뒤로 모아요.', { view: 'back', squeeze: true }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', { view: 'back', squeeze: true }, 3), P('천천히 풀어요.', { view: 'back' }, 2)],
      reps: 6, sets: 1,
      feel: '가슴이 펴지고 등 가운데가 모여요.',
      mistakes: [['어깨를 으쓱 올려요', '어깨는 내리고 뒤로만'], ['허리를 젖혀요', '허리는 그대로']],
    }) },
};

// ↓ 새 운동 4가지 (2026-12-22 사장님 확인 "넣어", docs/exercise-28-plan.md)
Object.assign(EXDB, {
  winkSoft: { title: '한쪽 눈씩 부드럽게 감기', kind: 'muscle', per: '왼쪽, 오른쪽, 양쪽을 다 감으면 1번이에요',
    make: () => ({
      goal: '볼과 입은 편하게 두고 눈만 하나씩 감아 보는 연습이에요.',
      prep: [P('거울을 보고 얼굴 힘을 쭉 빼요.', {}, 3)],
      loop: [P('왼쪽 눈만 천천히 감아요. 볼과 입은 그대로예요.', { eyes: 'L' }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', { eyes: 'L' }, 3), P('천천히 떠요.', {}, 2),
        P('이번엔 오른쪽 눈만 천천히 감아요.', { eyes: 'R' }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', { eyes: 'R' }, 3), P('천천히 떠요.', {}, 2),
        P('양쪽 눈을 같이 부드럽게 감아요.', { eyes: 'closed' }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', { eyes: 'closed' }, 3), P('천천히 눈을 떠요.', {}, 2)],
      reps: 3, sets: 1,
      feel: '눈꺼풀만 닫히고 볼과 입가는 편해요.',
      mistakes: [['볼을 끌어올려 찡그려요', '다 안 감겨도 괜찮아요. 힘은 반만'], ['입꼬리가 같이 움직여요', '눈에 힘을 더 빼고 살며시 덮어요']],
      easier: '양쪽 눈을 같이 감는 것만 해요.',
    }) },
  tonguePush: { title: '혀로 볼 밀기', kind: 'muscle', per: '왼쪽과 오른쪽을 다 하면 1번이에요',
    make: () => { const f = side => ({ puff: side, glow: [{ side, at: 'cheek' }] }); return {
      goal: '입 안에서 혀로 양쪽 볼을 하나씩 부드럽게 밀어 봐요.',
      prep: [P('입술을 다물고, 위아래 이를 살짝 떼요.', {}, 3)],
      loop: [P('혀끝으로 왼쪽 볼 안쪽을 부드럽게 밀어요.', f('L'), 3), H('그대로 버텨요. 다섯까지 세요.', f('L'), 5), P('힘을 빼요.', {}, 2),
        P('이번엔 오른쪽 볼 안쪽을 부드럽게 밀어요.', f('R'), 3), H('그대로 버텨요. 다섯까지 세요.', f('R'), 5), P('힘을 빼요.', {}, 2)],
      reps: 5, sets: 1,
      feel: '볼 바깥에 손가락을 살짝 대면 혀가 미는 게 느껴져요. 턱은 편해요.',
      mistakes: [['턱이 옆으로 같이 가요', '턱은 가운데, 혀만 움직여요'], ['이를 꽉 물어요', '위아래 이를 살짝 떼요']],
      easier: '버티지 말고 볼 안쪽에 혀를 살짝 대기만 해요.',
    }; } },
  neckTurn: { title: '고개 천천히 돌리기', kind: 'stretch', per: '왼쪽과 오른쪽을 다 하면 1번이에요',
    make: () => ({
      goal: '목을 양쪽 똑같이 부드럽게 돌려요.',
      prep: [P('바르게 앉아 어깨 힘을 툭 빼요.', { view: 'neck' }, 3)],
      loop: [P('고개를 왼쪽으로 편한 만큼만 돌려요.', { view: 'neck', turn: 'L' }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', { view: 'neck', turn: 'L' }, 3), P('천천히 가운데로 돌아와요.', { view: 'neck' }, 3),
        P('고개를 오른쪽으로 편한 만큼만 돌려요.', { view: 'neck', turn: 'R' }, 3), H('그대로 멈춰요. 하나, 둘, 셋.', { view: 'neck', turn: 'R' }, 3), P('천천히 가운데로 돌아와요.', { view: 'neck' }, 3)],
      reps: 5, sets: 1,
      feel: '돌린 쪽 반대편 목이 부드럽게 늘어나요.',
      mistakes: [['어깨가 같이 돌아가요', '어깨는 앞을 보고 고개만'], ['빠르게 휙 돌려요', '셋을 세며 천천히']],
    }) },
  mouthStretch: { title: '입가 안쪽에서 늘리기', kind: 'stretch', per: '왼쪽과 오른쪽을 다 하면 1번이에요',
    make: () => { const f = side => ({ finger: [{ side, at: 'mouthCorner', spot: 'mouthIn' }], arrow: [{ side, at: 'mouthCorner', dir: side === 'L' ? 'toL' : 'toR' }] }); return {
      goal: '입가와 볼을 안쪽에서 바깥으로 살살 늘려요.',
      prep: [P('손을 깨끗이 씻고 손톱이 길지 않은지 봐요.', {}, 4)],
      loop: [P('손가락을 왼쪽 입가 안쪽에 살짝 넣어요.', { finger: f('L').finger }, 3), H('바깥으로 살살 늘려요.', f('L'), 5), P('이번엔 오른쪽 입가 안쪽에 넣어요.', { finger: f('R').finger }, 3), H('바깥으로 살살 늘려요.', f('R'), 5)],
      reps: 5, sets: 1,
      feel: '입가가 부드럽게 당겨져요. 아프지는 않아요.',
      mistakes: [['세게 잡아당겨요', '살짝 당겨지는 느낌까지만'], ['이를 꽉 물어요', '이를 살짝 떼요']],
    }; } },
});

// ↓ 새 운동 2가지 (2026-12-22 사장님 확인 "넣고", docs/exercise-28-plan.md 6장: 물리치료사 계정들이 함께 다루는 동작)
Object.assign(EXDB, {
  templeRelax: { title: '관자 근육 풀기', kind: 'massage',
    make: () => { const on = more => ['L', 'R'].map(side => ({ side, at: 'temple', ...more })); return {
      goal: '씹을 때 같이 쓰는 관자놀이 근육을 양쪽 똑같이 풀어요.',
      prep: [P('이를 한 번 꽉 물어 봐요. 관자놀이에서 움직이는 곳이 있어요.', { glow: on() }, 4),
        P('이제 힘을 빼고 이를 살짝 떼요.', {}, 3)],
      loop: [P('양쪽 관자놀이에 손끝을 대고 작은 동그라미를 그려요.', { finger: on(), arrow: on({ dir: 'circle' }) }, 30)],
      reps: 1, sets: 1,
      feel: '관자놀이가 편안해져요.',
      mistakes: [['세게 꾹 눌러요', '피부가 살짝 움직일 만큼만'], ['이를 물고 해요', '이를 살짝 떼요']],
    }; } },
  pressOpen: { title: '씹는 근육 누르고 입 벌리기', kind: 'massage',
    make: () => { const f = { finger: ['L', 'R'].map(side => ({ side, at: 'jaw' })) }; return {
      goal: '턱 옆 근육에 손을 댄 채 입을 천천히 여닫아요.',
      prep: [P('이를 한 번 꽉 물어 봐요. 귀 앞 볼에 볼록 나오는 곳이 있어요.', { glow: f.finger }, 4),
        P('힘을 빼고, 그 볼록한 곳을 양손 끝으로 살짝 눌러요.', f, 4)],
      loop: [P('누른 채 입을 천천히 벌려요. 편한 만큼만.', { ...f, mouth: { shape: 'open' }, arrow: [{ at: 'chin', dir: 'down' }] }, 3),
        P('누른 채 천천히 다물어요.', f, 3)],
      reps: 10, sets: 1,
      feel: '손끝 아래에서 근육이 부드럽게 움직여요.',
      mistakes: [['아프게 꾹 눌러요', '가볍게 닿는 힘으로만'], ['턱에서 소리가 나는데 계속해요', '바로 멈춰요']],
      easier: '손은 대기만 하고 입을 작게 벌려요.',
    }; } },
});

// 모든 운동: 부위와 "이럴 때 해요" (12/22 사장님: "이 운동들이 어떨 때 하는지 알아야 해"). 효과를 약속하지 않고 상황만 말한다. 물리치료사 확인 전 초안.
// ↓ 새 운동 5가지 (2026-12-23 사장님 "5가지를 넣는데 어느 경우에 넣을건지 생각하고 넣어"). 방법은 물리치료사 릴스 영상, 어느 경우인지는 docs/exercise-28-plan.md 7장
Object.assign(EXDB, {
  neckFront: { title: '목 앞 늘리기', kind: 'stretch',
    make: () => { const up = { view: 'side', up: true }; return {
      goal: '고개를 숙이고 있던 목 앞을 천천히 늘려요.',
      prep: [P('바르게 앉아 두 손을 쇄골 위에 살짝 얹어요.', { view: 'side', chest: true }, 4)],
      loop: [P('고개를 천천히 뒤로 들어 천장을 봐요. 편한 만큼만.', up, 4), H('편하게 숨 쉬며 그대로 있어요.', up, 15), P('천천히 고개를 내려요.', { view: 'side', chest: true }, 4)],
      reps: 2, sets: 1,
      feel: '턱 아래부터 쇄골까지 부드럽게 당겨져요.',
      mistakes: [['고개를 뒤로 툭 젖혀요', '천천히, 편한 만큼만'], ['어지러운데 계속해요', '바로 고개를 내리고 쉬어요']],
      easier: '턱만 살짝 들어요.',
    }; } },
  cornerRelax: { title: '입꼬리 아래 풀기', kind: 'massage',
    make: () => { const f = side => ({ finger: [{ side, at: 'mouthLow' }], arrow: [{ side, at: 'mouthLow', dir: 'circle' }] }); return {
      goal: '입꼬리를 아래로 당기는 근육을 양쪽 똑같이 풀어요.',
      prep: [P('손을 깨끗이 하고, 이를 살짝 떼요.', {}, 3)],
      loop: [P('왼쪽 입꼬리 바로 아래에 손끝을 대고 작은 동그라미를 그려요.', f('L'), 30), P('이번엔 오른쪽 입꼬리 아래도 똑같이.', f('R'), 30)],
      reps: 1, sets: 1,
      feel: '입꼬리 아래가 말랑해져요.',
      mistakes: [['잇몸이 아프게 꾹 눌러요', '피부가 살짝 움직일 만큼만'], ['입에 힘을 줘요', '입술을 편하게 둬요']],
    }; } },
  cheekLift: { title: '볼 올리기', kind: 'muscle',
    make: () => { const f = { mouth: { shape: 'smile', L: -5, R: -5 }, arrow: ['L', 'R'].map(side => ({ side, at: 'cheek', dir: 'upOut' })) }; return {
      goal: '눈은 편하게 두고 양쪽 볼을 똑같이 올려요.',
      prep: [P('입술을 다물고 눈을 편하게 떠요.', {}, 3)],
      loop: [P('입을 다문 채 양쪽 볼을 눈 쪽으로 천천히 올려요.', f, 3), H('그대로 버텨요. 다섯까지 세요.', { ...f, glow: ['L', 'R'].map(side => ({ side, at: 'cheek' })) }, 5), P('천천히 풀어요.', {}, 2)],
      reps: 5, sets: 1,
      feel: '광대 앞 볼이 위로 모여요.',
      mistakes: [['눈을 찡그려요', '눈은 그대로, 볼만'], ['한쪽 볼만 올라가요', '더 작게, 양쪽 같이']],
    }; } },
  lipAir: { title: '인중에 바람 넣기', kind: 'muscle',
    make: () => ({
      goal: '윗입술과 인중(코 밑)을 안쪽에서 부드럽게 늘려요.',
      prep: [P('입술을 다물고, 위아래 이를 살짝 떼요.', {}, 3)],
      loop: [P('윗입술 안쪽에 바람을 넣어 인중을 볼록하게 해요.', { airLip: true }, 3), H('코로 숨 쉬며 그대로 버텨요.', { airLip: true }, 7), P('후~ 하고 내쉬어요.', { mouth: { shape: 'o' } }, 2)],
      reps: 5, sets: 1,
      feel: '코 밑과 윗입술이 안에서 밖으로 펴져요.',
      mistakes: [['볼까지 크게 부풀려요', '바람을 윗입술 쪽에만 모아요'], ['숨을 참아요', '코로 편하게 숨 쉬어요']],
      easier: '바람을 조금만 넣어요.',
    }) },
  lipSide: { title: '입술 좌우로 보내기', kind: 'muscle', per: '왼쪽과 오른쪽을 다 보내면 1번이에요',
    make: () => { const f = s => ({ mouth: { shape: 'o', to: s }, arrow: [{ side: s, at: 'mouthSide', dir: s === 'L' ? 'toL' : 'toR' }] }); return {
      goal: '입술을 왼쪽과 오른쪽으로 똑같이 움직여 봐요.',
      prep: [P('거울을 보고, 위아래 이를 살짝 떼요.', {}, 3)],
      loop: [P('입술을 앞으로 살짝 모아요.', { mouth: { shape: 'o' } }, 2), P('모은 입술을 왼쪽으로 보내요. 턱은 가만히.', f('L'), 3), P('이번엔 입술을 오른쪽으로 보내요.', f('R'), 3), P('힘을 빼요.', {}, 2)],
      reps: 5, sets: 1,
      feel: '입술 옆과 볼이 번갈아 당겨져요.',
      mistakes: [['턱이 같이 움직여요', '턱은 가운데, 입술만'], ['한쪽만 크게 보내요', '덜 가는 쪽에 맞춰 작게']],
      easier: '입술을 모으지 말고 살짝만 보내요.',
    }; } },
});

export const GUIDE = [
  { part: '자세·목·어깨', ex: {
    tongueRest: '다른 운동을 하기 전, 나도 모르게 입에 힘이 들어가 있을 때',
    chinTuck: '화면을 오래 봐서 고개가 앞으로 나왔을 때',
    headLevel: '사진을 찍으면 고개가 한쪽으로 기울어 있을 때',
    neckSide: '한 자세로 오래 앉아 목 옆이 뻣뻣할 때',
    neckTurn: '화면을 오래 봐서 목이 뻣뻣할 때',
    neckFront: '고개를 숙이고 오래 있어서 목 앞이 당길 때',
    shoulderSet: '어깨가 앞으로 말리고 등이 굽었다고 느낄 때' } },
  { part: '얼굴 전체', ex: { warmup: '얼굴이 굳은 느낌일 때, 다른 운동을 하기 전' } },
  { part: '눈썹·이마', ex: {
    browBalance: '눈썹을 올리면 한쪽이 덜 올라가는 것 같을 때',
    browRelax: '집중할 때 미간이나 이마에 힘을 주는 편일 때',
    foreStretch: '눈썹을 자주 치켜떠서 이마가 뻐근할 때',
    browOnly: '눈썹을 올리면 입이나 턱에도 힘이 들어갈 때' } },
  { part: '눈', ex: { winkSoft: '양쪽 눈이 감기는 느낌이 서로 다를 때', eyeClose: '눈을 감을 때 얼굴을 찡그리거나 입가가 같이 당겨질 때', smileEyeOpen: '웃을 때 눈이 많이 감길 때' } },
  { part: '입', ex: {
    smileIso: '사진 속 양쪽 입꼬리 높이가 달라 보일 때',
    smileSteps: '웃으면 입이 한쪽으로 끌려가는 것 같을 때',
    oe: '말을 적게 해서 입 주변이 굳은 느낌일 때',
    lipSounds: '발표나 통화 전에 입을 풀고 싶을 때',
    lipsOnly: '입을 오므리면 눈도 같이 작아질 때',
    mouthStretch: '입가에 힘을 줘서 뻐근할 때',
    cornerRelax: '입을 꾹 다물고 있어서 입꼬리 아래가 뻐근할 때',
    lipSide: '입을 왼쪽과 오른쪽으로 똑같이 움직여 보고 싶을 때',
    lipAir: '말을 많이 해서 윗입술과 인중이 굳은 느낌일 때' } },
  { part: '볼', ex: {
    cheekShift: '한쪽 볼을 더 많이 쓰는 것 같을 때',
    cheekRelax: '한쪽으로만 씹어서 볼이 뻐근할 때',
    fishMouth: '양쪽 볼을 같이 써 보고 싶을 때',
    cheekLift: '웃을 때 볼이 잘 안 올라가는 것 같을 때',
    tonguePush: '양쪽 볼을 하나씩 써 보고 싶을 때' } },
  { part: '턱', ex: {
    jawOpen: '입을 벌리면 턱이 한쪽으로 가는 것 같을 때',
    masseter: '이를 꽉 물거나, 자고 나서 턱 옆이 뻐근할 때',
    templeRelax: '이를 꽉 물거나 관자놀이가 뻐근할 때',
    pressOpen: '턱 옆이 단단하고 뻣뻣하게 느껴질 때',
    jawSlide: '턱을 옆으로 밀면 한쪽이 덜 가는 것 같을 때',
    jawHold: '턱 운동이 익숙해진 뒤, 턱을 가운데에 두는 연습을 할 때' } },
];
export const whenOf = id => GUIDE.find(g => g.ex[id])?.ex[id] || '';

export const REST_SEC = 20; // 세트 사이 쉬기
export const SAFETY_NOTE = '의료 행위가 아닌 습관·셀프 운동 안내예요. 아프거나 저리면 멈추고, 갑작스러운 변화가 있으면 병원 진료를 받아 주세요.';

const doseOf = e => {
  const hold = Math.max(0, ...e.loop.filter(p => p.hold).map(p => p.sec));
  return e.reps > 1 ? `${e.reps}번${e.sets > 1 ? ` × ${e.sets}세트` : ''}${hold ? ` · ${hold}초 버티기` : ''}` : `${e.loop.reduce((s, p) => s + p.sec, 0)}초`;
};
const secOf = e => Math.round(playSequence(e).reduce((a, s) => a + stepSec(s), 0)); // "같이 하기" 실제 재생 시간과 같게

// 한 번의 운동 순서와 기간별 단계 (근거: docs/exercise-evidence.md, 2026-12-15)
// 순서: 자세 잡기 → 풀기(더 쓰는 쪽 이완) → 깨우기(덜 쓰는 쪽 작고 느린 분리 운동) → 함께 고르게(양쪽 협응)
export const PHASES = [
  { id: 'ready', name: '자세 잡기', why: '바른 자세와 혀 자리에서 시작해야 좌우를 같은 조건으로 움직여요.' },
  { id: 'relax', name: '풀기', why: '더 쓰는 쪽을 먼저 풀어 두면 덜 쓰는 쪽만 따로 움직이기 쉬워져요.' },
  { id: 'wake', name: '깨우기', why: '덜 쓰는 쪽을 작게, 천천히, 힘 2~3할로 따로 움직여요. 거울로 보며 버텨요.' },
  { id: 'together', name: '함께 고르게', why: '마지막에 양쪽을 같이, 고르게 쓰는 연습을 해요.' },
];
export const PHASE_OF = { tongueRest: 'ready', headLevel: 'ready', chinTuck: 'ready', warmup: 'relax', browRelax: 'relax', cheekRelax: 'relax', masseter: 'relax', templeRelax: 'relax', pressOpen: 'relax', smileSteps: 'together', lipSounds: 'together',
  neckFront: 'ready', cornerRelax: 'relax', cheekLift: 'together', lipAir: 'together', lipSide: 'together',
  neckSide: 'ready', neckTurn: 'ready', shoulderSet: 'ready', foreStretch: 'relax', mouthStretch: 'relax', winkSoft: 'wake', tonguePush: 'wake', browOnly: 'together', lipsOnly: 'together', fishMouth: 'together', jawHold: 'together',
  browBalance: 'wake', smileIso: 'wake', eyeClose: 'wake', smileEyeOpen: 'wake', jawSlide: 'wake', oe: 'together', cheekShift: 'together', jawOpen: 'together' };

// ── 단계별 횟수와 버티는 시간 (2026-12-21 사장님 확인, docs/exercise-progression-draft.md 3장)
// 핵심 5가지만 세기를 올린다: 2단계 = 횟수만, 3단계 = 버티는 시간만. hold = { 동작 번호: 초 }
const COUNT = { 6: '여섯', 2: '둘', 3: '셋', 4: '넷', 5: '다섯', 7: '일곱', 8: '여덟' };
const keepSay = n => `그대로 버텨요. ${COUNT[n]}까지 세요.`;
const holdSay = n => `그대로 멈춰요. ${COUNT[n]}까지 세요.`;
export const CORE = {
  browBalance: [{ reps: 5, sets: 2 }, { reps: 8, sets: 2 }, { reps: 8, sets: 2, hold: { 1: 5 }, say: holdSay }],
  smileIso: [{ reps: 5, sets: 2 }, { reps: 8, sets: 2 }, { reps: 8, sets: 2, hold: { 1: 7 }, say: holdSay }],
  smileSteps: [{ reps: 3, sets: 1 }, { reps: 4, sets: 1 }, { reps: 4, sets: 1, hold: { 4: 8 } }],
  oe: [{ reps: 6, sets: 2 }, { reps: 10, sets: 2 }, { reps: 10, sets: 2, hold: { 0: 4, 1: 4 } }],
  jawOpen: [{ reps: 6, sets: 1 }, { reps: 10, sets: 1 }, { reps: 10, sets: 1, open: 2 }],
  // 12/22 핵심으로 더한 5가지(사장님 "넣어", docs/exercise-28-plan.md)
  fishMouth: [{ reps: 5, sets: 1 }, { reps: 6, sets: 1 }, { reps: 6, sets: 1, hold: { 1: 7 }, say: keepSay }],
  browOnly: [{ reps: 6, sets: 1 }, { reps: 8, sets: 1 }, { reps: 8, sets: 1, hold: { 1: 5 }, say: holdSay }],
  lipsOnly: [{ reps: 6, sets: 1 }, { reps: 8, sets: 1 }, { reps: 8, sets: 1, hold: { 1: 5 }, say: holdSay }],
  winkSoft: [{ reps: 3, sets: 1 }, { reps: 4, sets: 1 }, { reps: 4, sets: 1, hold: { 1: 5, 4: 5, 7: 5 }, say: holdSay }],
  tonguePush: [{ reps: 5, sets: 1 }, { reps: 8, sets: 1 }, { reps: 8, sets: 1, hold: { 1: 7, 4: 7 }, say: keepSay }],
};
const BOTH = ['smileSteps', 'oe', 'jawOpen', 'fishMouth', 'browOnly', 'lipsOnly']; // 양쪽을 같이 쓰는 핵심
const half = n => Math.max(1, Math.ceil(n / 2));
// level 1~3 (0 이하 = 1단계 횟수의 반). 보조 운동은 단계와 상관없이 그대로, 내릴 때만 반으로
export function doseFor(id, e, level = 2, drop = 0) {
  const spec = CORE[id]?.[Math.max(1, Math.min(3, level - drop)) - 1];
  if (!spec) return !drop ? e : e.reps > 1 ? { ...e, reps: half(e.reps) } : { ...e, loop: e.loop.map(p => ({ ...p, sec: Math.max(10, half(p.sec)) })) };
  const loop = e.loop.map((p, i) => (spec.hold?.[i] ? { ...p, sec: spec.hold[i], ...(spec.say ? { say: spec.say(spec.hold[i]) } : {}) } : p));
  if (spec.open) loop.splice(1, 0, H('벌린 채 멈춰요. 하나, 둘.', { mouth: { shape: 'open' }, chinLine: true }, spec.open));
  return { ...e, loop, sets: spec.sets, reps: level - drop < 1 ? half(spec.reps) : spec.reps };
}

const CORE_OF = { brow: ['browBalance', 'browOnly'], lip: ['smileIso', 'smileSteps', 'lipsOnly', 'oe'], tilt: ['smileIso', 'oe', 'tonguePush', 'smileSteps'], chin: ['jawOpen', 'tonguePush'], eye: [], nose: [] };
// 눈·코 높이와 위치는 뼈 모양의 영향이 커서 자세만 챙긴다. eyeClose·smileEyeOpen·jawSlide는 움직임 검사 결과로만 나온다(사장님 확인 12/21)
const AID_OF = { brow: ['browRelax', 'foreStretch'], lip: ['mouthStretch', 'cornerRelax', 'lipSide', 'cheekRelax', 'lipSounds'], tilt: ['lipSide', 'cheekRelax', 'cheekShift', 'cornerRelax', 'mouthStretch', 'lipSounds'], chin: ['masseter', 'chinTuck', 'pressOpen', 'shoulderSet', 'templeRelax', 'jawHold'], eye: ['headLevel', 'neckSide', 'neckTurn'], nose: ['chinTuck', 'neckTurn', 'shoulderSet', 'headLevel'] };
const JAW = ['jawOpen', 'jawSlide', 'jawHold', 'fishMouth', 'tonguePush', 'mouthStretch'], LATER = { jawHold: 3 }, CHEEK = ['fishMouth', 'tonguePush', 'cheekShift', 'cheekLift', 'lipAir']; // LATER: 이 단계부터 자동으로 고른다(모든 운동 보기에서는 늘 고를 수 있다)
// 거의 같은 동작은 하루에 하나만: 입꼬리 올리기를 하는 날은 볼 올리기를 빼고, 바람 넣기는 둘 중 하나(12/23)
// 입 쪽 차이가 여섯 곳 중 3위 안에 드는 얼굴에만 결과로 고른다. 고민으로 고르면 순위와 상관없이 나온다(12/23)
const TOP3 = ['cornerRelax', 'lipSide'];
const TWIN = [['smileIso', 'smileSteps', 'cheekLift'], ['cheekShift', 'lipAir']];
// 하지 않을 때: 안전 질문(core/program.js ASK) 답 하나에 규칙 하나. 화면의 "이럴 땐 쉬어요"도 여기서 나온다
const isMassage = id => EXDB[id].kind === 'massage';
const REST_WHEN = [
  { ask: 'recentInjection', on: id => isMassage(id) || ['fishMouth', 'lipsOnly', 'foreStretch', 'browOnly', 'winkSoft', 'tonguePush', 'mouthStretch', 'cheekLift', 'lipAir', 'lipSide', 'neckFront'].includes(id), text: '최근 2주 안에 얼굴 시술', say: () => '시술 후 2주 동안은 빼 두었어요' },
  { ask: 'jawPain', on: id => isMassage(id) || JAW.includes(id), text: '턱 통증이나 걸림', say: id => (isMassage(id) ? '턱 통증이 있어 빼 두었어요' : '턱 통증이 있어 빼 두었어요. 치과(구강내과) 진료를 먼저 권해요') },
  { ask: 'neckPain', on: id => ['neckSide', 'neckTurn', 'neckFront', 'chinTuck', 'headLevel'].includes(id), text: '목 통증, 팔 저림, 어지러움', say: () => '목이 불편해서 빼 두었어요. 계속되면 진료를 먼저 권해요' },
  { ask: 'shoulderPain', on: id => id === 'shoulderSet', text: '어깨 통증', say: () => '어깨가 아파서 빼 두었어요' },
  { ask: 'skinWound', on: id => isMassage(id) || ['foreStretch', 'mouthStretch'].includes(id), text: '얼굴 피부 상처나 염증', say: () => '피부가 나을 때까지 빼 두었어요' },
  { ask: 'mouthSore', on: id => ['tonguePush', 'mouthStretch', 'lipAir'].includes(id), text: '입안 상처나 염증, 치아 장치', say: () => '입안이 불편해서 빼 두었어요' },
  { ask: 'eyeCare', on: id => ['winkSoft', 'eyeClose'].includes(id), text: '최근 눈 수술, 눈병, 눈 통증', say: () => '눈이 불편해서 빼 두었어요. 안과에서 괜찮다고 하면 다시 해요' },
];
export const restWhen = id => REST_WHEN.filter(r => r.on(id)).map(r => r.text);
export const blockedBy = (id, opts = {}) => REST_WHEN.find(r => opts[r.ask] && r.on(id))?.say(id) || null;
// 사람마다 다르게(2026-12-22 사장님: 대부분 고른 편이라 결과만으로는 비슷해진다): 신경 쓰이는 곳(2개까지) + 자주 하는 습관(2개까지) + 날마다 번갈아. 둘 다 먼저 누른 것을 더 챙긴다.
export const CARE = [
  { id: 'mouth', text: '입꼬리·미소', core: ['smileSteps', 'smileIso', 'lipsOnly', 'oe'], aid: ['lipSounds', 'cornerRelax', 'lipAir', 'mouthStretch', 'lipSide', 'cheekRelax'] },
  { id: 'brow', text: '눈썹·이마', core: ['browBalance', 'browOnly'], aid: ['browRelax', 'foreStretch'] },
  { id: 'eye', text: '눈', core: ['winkSoft', 'browOnly'], aid: ['foreStretch', 'browRelax'] },
  { id: 'cheek', text: '볼', core: ['fishMouth', 'tonguePush', 'oe'], aid: ['cheekShift', 'cheekLift', 'mouthStretch', 'cheekRelax'] },
  { id: 'jaw', text: '턱', core: ['jawOpen', 'tonguePush'], aid: ['masseter', 'pressOpen', 'templeRelax', 'jawHold', 'shoulderSet'] },
  { id: 'neck', text: '목·어깨', core: [], aid: ['neckSide', 'neckFront', 'neckTurn', 'shoulderSet', 'chinTuck'] },
];
export const HABITS = [
  { id: 'clench', text: '이를 꽉 물어요', ex: ['masseter', 'templeRelax', 'pressOpen'] },
  { id: 'phone', text: '고개 숙이고 화면을 오래 봐요', ex: ['chinTuck', 'neckTurn', 'neckFront'] },
  { id: 'headTilt', text: '고개를 한쪽으로 기울여요', ex: ['headLevel', 'neckSide'] },
  { id: 'hunch', text: '어깨를 말고 앉아요', ex: ['shoulderSet', 'neckFront', 'chinTuck'] },
  { id: 'frown', text: '이마·미간에 힘을 줘요', ex: ['browRelax', 'foreStretch'] },
  { id: 'chewOne', text: '한쪽으로만 씹어요', ex: ['cheekRelax', 'cheekShift'] },
];
const turnTo = (list, n) => (list.length ? [...list.slice(n % list.length), ...list.slice(0, n % list.length)] : []);
const zip = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);

// values: 처음 잰 값(부호 있음) — 측정 흔들림으로 운동이 바뀌지 않게 부르는 쪽이 첫 측정을 넘긴다.
// opts: { care: [CARE id], habit: [HABITS id](하나면 글자도 됨), turn: 지금까지 운동한 날 수(보조 운동을 번갈아), only: 이 운동 하나만, recentInjection, jawPain, neckPain, shoulderPain, skinWound, clench, stopNumb, stopStroke, motion, short, prog: progressOf(), state: id => exState(), keep: [고른 id] }
// first: 처음 잰 값, change: core/adapt.js adaptOf() — 2주마다 확인한 변화. 이때 values에는 오차를 넘은 항목만 바뀐 값을 넘긴다
// 핵심 2~3가지 + 보조 3~4가지: 챙길 곳 수로 정한다(sizeOf). 유지 단계는 핵심 3 + 보조 1. 짧게 = 핵심 2가지 1세트 + 보조 2가지. 혀 자리는 늘 하지 않고 시작할 때 10초 준비로만 한다(calmStep, 12/24 사장님).
// 반환: { items, totalSec, focus, skipped, paused, stage, choose, short, cut, stopped }
const DAILY = '날마다 번갈아 하는 보조 운동';
// 전체 개수(2026-12-24 사장님 확인): 챙길 곳 = 차이가 보이는 곳 + 고른 고민·습관. 힘쓰는 핵심은 3가지를 넘기지 않고, 챙길 곳이 많으면 보조를 더한다
export const sizeOf = (places, tired = false) => ({ core: places < 2 ? 2 : 3, aid: (places < 4 ? 3 : 4) - (tired ? 1 : 0) });
export function planExercises(values, opts = {}) {
  const m = Object.fromEntries(KEYS.map(k => [k, { v: Math.abs(values[k]), side: values[k] >= 0 ? 'L' : 'R' }]));
  const focus = KEYS.filter(k => grade(k, m[k].v) !== 'good').sort((a, b) => m[b].v / TH[b].t - m[a].v / TH[a].t)
    .map(k => ({ key: k, name: TH[k].n, hiS: m[k].side, loS: opp(m[k].side), hi: ko(m[k].side), lo: ko(opp(m[k].side)) }));
  const prog = opts.prog || { stage: 1, work: 1 }, state = opts.state || (() => ({ drop: 0, n: 0 })), maintain = prog.stage === 4;
  const skipped = [], paused = [], items = [], ch = opts.change || null;
  const chosen = new Set([...(opts.care || []).filter(id => CARE.some(c => c.id === id)), ...[].concat(opts.habit || [], opts.clench ? 'clench' : []).filter(id => HABITS.some(h => h.id === id))]).size;
  const amount = maintain ? null : { ...sizeOf(focus.length + chosen, opts.tired), spots: focus.length, chosen, tired: !!opts.tired };
  const known = ch && opts.first ? planExercises(opts.first, { ...opts, change: null, only: null }).items.filter(e => e.core).map(e => e.id) : null; // 변화 전의 핵심
  // 모두 고른 편이면 결과 화면이 알려 주는 '가장 큰 차이' 한 곳에 맞춘다. 고른 범위 안이라 한쪽만 시키지 않고 양쪽을 똑같이 한다
  // 여섯 곳을 모두 본다: 차이가 큰 만큼 자리를 더 준다(12/22 사장님: 만 명이 다 다른 얼굴이니 운동도 달라야 한다)
  const size = k => m[k].v / TH[k].t, order6 = [...KEYS].sort((a, b) => size(b) - size(a));
  const seen = order6.filter(k => !nearSame(k, values[k])), topKey = focus.length ? null : seen[0];
  const picks = seen.map((key, i) => focus.find(f => f.key === key) || { key, soft: true, near: ['가장 커요', '두 번째로 커요', '세 번째로 커요'][i] || '조금 있어요' });
  // 자리 나누기: 이미 받은 자리 수 + 1로 나눈 값이 가장 큰 곳에 다음 자리를 준다. 한 곳이 유독 크면 그곳 운동이 연달아 나온다
  const share = (keys, map) => { const got = {}, l = []; for (;;) { const k = keys.filter(x => map[x][got[x] || 0]).sort((a, b) => size(b) / ((got[b] || 0) + 1) - size(a) / ((got[a] || 0) + 1))[0]; if (!k) return l.filter(([key, id]) => !TOP3.includes(id) || order6.indexOf(key) < 3); l.push([k, map[k][got[k] || 0]]); got[k] = (got[k] || 0) + 1; } };
  const why = f => f.soft ? `${TH[f.key].n}${/침$/.test(TH[f.key].n) ? '이' : '가'} ${f.near} (고른 범위 안)` : ['chin', 'nose'].includes(f.key) ? `${f.name}: 본인 ${f.hi}으로 치우침` : f.key === 'eye' ? `${f.name}: 본인 ${f.hi}이 높아요` : `${f.name}: 본인 ${f.lo}이 낮아요`;
  // 차이가 큰 곳부터 하나씩 돌아가며 후보를 만든다
  const fromFocus = map => share(picks.map(f => f.key), map).map(([k, id]) => { const f = picks.find(x => x.key === k), both = f.soft || ['eye', 'nose', 'chin'].includes(k) || ['farther', 'flipped'].includes(ch?.state?.[k]) || !!(opts.sure && !opts.sure[k]); // 커 보이거나 쪽이 바뀌어 보이면 한쪽만 시키지 않는다. sure = 여러 날 모두 같은 쪽으로 나온 곳(core/adapt.js)
    return { id, reason: why(f), hi: both ? null : f.hiS, lo: both ? null : f.loS, from: 'focus' }; });
  const even = (ids, reason) => ids.map(id => ({ id, reason, hi: null, lo: null, from: 'base' }));
  const mo = (opts.motion?.findings || []).flatMap(f => f.ex.filter(x => EXDB[x.id]).map(x => ({ id: x.id, reason: `움직임 검사: ${f.text}`, hi: x.hi ?? null, lo: x.lo ?? null, from: 'motion' })));
  // 신경 쓰이는 곳: 분명한 차이(focus)가 있으면 결과와 번갈아. 모두 고른 편이면 고른 곳을 먼저 하나씩, 그다음 내 얼굴에서 가장 큰 차이와 번갈아
  const cares = (opts.care || []).map(id => CARE.find(c => c.id === id)).filter(Boolean);
  const fromCare = k => { const out = []; for (let i = 0; i < 6; i++) for (const c of cares) if (c[k][i]) out.push({ id: c[k][i], reason: `고르신 곳: ${c.text}`, hi: null, lo: null, from: 'care' }); return out; };
  const mix = (map, k) => { const f = fromFocus(map), c = fromCare(k); return focus.length ? zip(f, c) : [...c.slice(0, cares.length), ...zip(f, c.slice(cares.length))]; };
  const habits = [...new Set([].concat(opts.habit || [], opts.clench ? 'clench' : []))].map(id => HABITS.find(h => h.id === id)).filter(Boolean).map(h => h.ex.map(id => ({ id, reason: `평소 습관: ${h.text}`, hi: null, lo: null, from: 'habit' }))).reduce(zip, []);
  const uniq = list => list.filter((c, i) => list.findIndex(x => x.id === c.id) === i);
  const blocked = id => blockedBy(id, opts); // 못 하는 이유가 있으면 문장, 없으면 null
  // 후보에서 n가지. 잠깐 쉬는 운동은 자리를 지킨다(다른 운동으로 바꾸지 않는다)
  const take = (cands, n) => { const got = []; for (const c of uniq(cands)) { if (got.length >= n) break; const no = blocked(c.id); if (no) { skipped.push(`${EXDB[c.id].title}: ${no}`); continue; } got.push(c); } return got; };

  // 여섯 곳이 모두 거의 비슷한 얼굴: 작은 값은 '차이'라고 말하지 않고, 사람마다 다른 순서를 정하는 데만 쓴다(12/22 사장님: 다 다른 사람인데 왜 같은 운동인가)
  const tiny = order6.filter(k => values[k] && nearSame(k, values[k])), spread = (map, reason) => even(share(tiny, map).map(x => x[1]), reason);
  let cores = uniq([...mo.filter(c => CORE[c.id]), ...mix(CORE_OF, 'core'), ...spread(CORE_OF, '양쪽을 고르게 쓰는 연습'), ...even(picks[0]?.key === 'chin' ? ['oe', 'smileSteps', 'smileIso'] : ['smileSteps', 'oe', 'smileIso'], '양쪽을 고르게 쓰는 연습'), ...even(['browBalance', 'jawOpen'], '양쪽을 고르게 쓰는 연습')]), choose = null;
  // 이를 꽉 무는 사람은 볼 힘쓰는 운동을 핵심·보조 합쳐 하루 한 가지만(얼굴 요가 연구에서 볼 근육 긴장이 늘었다, program-map.md)
  const tense = opts.clench || [].concat(opts.habit || []).includes('clench'), oneCheek = list => (tense ? list.filter((c, i) => !CHEEK.includes(c.id) || list.findIndex(x => CHEEK.includes(x.id)) === i) : list);
  cores = oneCheek(cores);
  if (maintain) {
    // 유지 단계(8장): 최근 4주 불편했던 것 빼기 → 차이가 가장 컸던 곳 하나 → 양쪽 같이 쓰는 것 하나 → 가장 많이 한 것. 같으면 사용자가 고른다
    const keep = opts.keep || [], st = Object.fromEntries(cores.map(c => [c.id, state(c.id)]));
    const rank = id => { const i = keep.indexOf(id); return i < 0 ? 99 : i; };
    const pool = cores.filter(c => !st[c.id].pain28 && !st[c.id].out && !blocked(c.id)), most = [...pool].sort((a, b) => st[b.id].n - st[a.id].n || rank(a.id) - rank(b.id) || pool.indexOf(a) - pool.indexOf(b));
    const got = [], top = pool.find(c => c.from !== 'base') || most[0]; if (top) got.push(top);
    if (top && !BOTH.includes(top.id)) { const b = most.find(c => BOTH.includes(c.id)); if (b) got.push(b); }
    const rest = most.filter(c => !got.includes(c)), slots = 3 - got.length, edge = rest[slots - 1];
    if (edge && rest[slots] && st[rest[slots].id].n === st[edge.id].n) choose = rest.filter(c => st[c.id].n === st[edge.id].n).slice(0, 4).map(c => ({ id: c.id, title: EXDB[c.id].title, on: rest.indexOf(c) < slots }));
    cores = [...got, ...rest.slice(0, slots)];
  } else {
    const line = cores; cores = take(line, opts.short || !amount ? 3 : amount.core); // 짧게는 전처럼 3가지를 고른 뒤 앞의 2가지만 한다
    // 확인해 보니 달라진 곳이 없으면: 가장 맞는 핵심은 이어 가고 1가지만 다음 후보로 바꾼다
    const left = ch?.stuck ? uniq(line).filter(c => !cores.some(x => x.id === c.id) && !blocked(c.id)) : [];
    if (left.length) cores[Math.min(opts.short ? 1 : 2, cores.length - 1)] = { ...left[(ch.stuck - 1) % left.length], reason: `${ch.week}주차에 비슷해서 다른 동작으로 바꿔 봐요`, hi: null, lo: null, from: 'change' };
  }
  // 보조: 내 결과와 고른 것에 맞춘 것 → 남으면 얼굴 전체 풀기, 턱 당기기 (2026-12-21, 12-24 사장님 요청: 사람마다 다르게)
  const aids = [];
  {
    const slots = maintain ? 1 : opts.short ? 2 : amount.aid;
    // 핵심은 자세를 익히게 그대로 두고, 나에게 맞는 보조 후보(고른 것 최대 9가지, 얼굴 결과 최대 10가지 — 12/23 사장님 결정)를 운동한 날마다 쓴 만큼 밀어 가며 번갈아 한다
    // 고른 고민·습관(mineAids)과 내 얼굴 결과(faceAids)에 자리를 나눈다. 홀수면 분명한 차이가 있는 사람은 결과에, 나머지는 고른 것에 하나 더. 한 자리(유지)면 하루씩 번갈아
    const oneTwin = list => list.filter((c, i) => !TWIN.some(g => g.includes(c.id) && list.findIndex(x => g.includes(x.id)) < i));
    const twinCore = id => TWIN.some(g => g.includes(id) && cores.some(x => g.includes(x.id)));
    const can = list => uniq(list).filter(c => !twinCore(c.id)).filter(c => (LATER[c.id] || 1) <= prog.work && !blocked(c.id) && !(tense && CHEEK.includes(c.id) && cores.some(x => CHEEK.includes(x.id)))), turn = opts.turn || 0;
    const mineAids = can([...habits.slice(0, 1), ...zip(fromCare('aid'), habits.slice(1))]).slice(0, 9), faceAids = can([...fromFocus(AID_OF), ...spread(AID_OF, DAILY)]).filter(c => !mineAids.some(x => x.id === c.id)).slice(0, 10); // 고른 것과 겹치면 이틀 연속 같은 보조가 나온다
    const both = mineAids.length && faceAids.length, na = !both ? (mineAids.length ? slots : 0) : slots === 1 ? turn % 2 : focus.length ? Math.floor(slots / 2) : Math.ceil(slots / 2), nb = slots - na;
    const day = both && slots === 1 ? turn >> 1 : turn, roll = (l, n) => turnTo(l, n > 1 && l.length % n === 0 ? day * n + Math.floor(day * n / l.length) : day * n), A = roll(mineAids, na || 1), B = roll(faceAids, nb || 1), order = [...zip(A.slice(0, na), B.slice(0, nb)), ...zip(A.slice(na), B.slice(nb))];
    // 짧게에는 2분 넘는 보조를 하루 하나만: 두 번째 긴 것은 뒤로 미룬다(짧은 날이 길어지지 않게)
    const oneLong = list => { const late = list.filter(c => secOf(EXDB[c.id].make(null, null)) > 120).slice(1); return [...list.filter(c => !late.includes(c)), ...late]; };
    const calm = (l => (opts.short ? oneLong(l) : l))(oneTwin(oneCheek(order)));
    for (const c of uniq([...habits, ...mix(AID_OF, 'aid')])) if (blocked(c.id)) skipped.push(`${EXDB[c.id].title}: ${blocked(c.id)}`);
    const own = take([...mo.filter(c => !CORE[c.id]), ...calm], slots);
    aids.push(...own, ...take([...(mineAids.length || faceAids.length ? [] : turnTo(can([...spread(AID_OF, DAILY), ...even(['warmup', 'chinTuck', 'cheekRelax', 'neckTurn', 'browRelax', 'shoulderSet', 'lipSounds', 'headLevel'], DAILY)]).slice(0, 8), turn)), ...even(['warmup'], '운동 전 얼굴 전체 풀기'), ...even(['chinTuck', 'headLevel'], '자세 습관'), ...even(['browRelax', 'lipSounds', 'cheekRelax', 'foreStretch'], '얼굴을 가볍게 풀기')].filter(c => !own.some(a => a.id === c.id)), slots - own.length));
  }
  const total = opts.short && amount ? amount.core + amount.aid : cores.length + aids.length;
  const alone = opts.only && (uniq([...mix(CORE_OF, 'core'), ...mix(AID_OF, 'aid')]).find(c => c.id === opts.only) || even([opts.only], '직접 고른 운동')[0]);
  if (alone) { skipped.length = paused.length = 0; choose = null; }
  const list = alone ? take([{ ...alone, core: !!CORE[alone.id] }], 1) : opts.short ? [...cores.slice(0, 2).map(c => ({ ...c, core: true })), ...aids] : [...cores.map(c => ({ ...c, core: true })), ...aids];
  for (const { id, reason, hi, lo, from, core } of list) {
    const ex = EXDB[id], s = state(id);
    if (s.out || s.until) { paused.push({ id, title: ex.title, until: s.until || null, out: !!s.out }); continue; }
    // 유지 단계에서, 또는 변화에 맞춰 새로 들어와 처음 만나는 핵심은 1단계부터
    const level = maintain && !prog.eased ? (s.n < 10 ? 1 : s.n < 20 ? 2 : 3) : core && known && !known.includes(id) ? Math.min(prog.work, s.n < 10 ? 1 : s.n < 20 ? 2 : 3) : prog.work, e = doseFor(id, ex.make(hi, lo), level, s.drop);
    if (opts.short) e.sets = 1;
    const note = s.easy && e.easier ? `힘들었다고 하셔서 → 이렇게 쉽게 해 봐요: ${e.easier}` : s.drop ? '힘들거나 불편했던 운동이라 한 단계 내렸어요. 3번 괜찮게 하면 되돌아가요.' : null;
    items.push({ id, title: ex.title, kind: ex.kind, per: ex.per || null, phase: PHASE_OF[id], core: !!core, reason, from, linked: from !== 'base', hi, lo, note, when: whenOf(id), rest: restWhen(id), ...e, dose: doseOf(e), work: e.reps * e.sets * e.loop.length, sec: secOf(e), steps: [...e.prep, ...e.loop].map(p => p.say) });
  }
  const rank = id => PHASES.findIndex(p => p.id === id);
  items.sort((a, b) => rank(a.phase) - rank(b.phase) || b.linked - a.linked);
  const nowCore = items.filter(e => e.core).map(e => e.id), names = l => l.map(id => EXDB[id].title), swap = known ? { in: names(nowCore.filter(id => !known.includes(id))), out: names(known.filter(id => !nowCore.includes(id) && !paused.some(x => x.id === id))) } : null;
  const stopped = ['stopStroke', 'stopNumb', 'inCare'].find(id => opts[id]) || null;
  if (stopped) items.length = 0;
  return { short: !!opts.short, amount: alone ? null : amount, cut: total - list.length, items, totalSec: items.reduce((a, e) => a + e.sec, 0), focus, skipped, paused, choose, near: topKey ? { key: topKey, name: TH[topKey].n } : null, stopped, swap, week: ch?.week || 0, motion: !!opts.motion, stage: STAGES[prog.stage - 1] };
}

// "같이 하기" 재생 순서: [{say, fig, sec, label, work}] — label 예: "3/8번 · 1/2세트", work = 완료를 세는 동작
// 속도(2026-12-15 사장님: "너무 급하다"): 움직이는 동작은 1.5배, 그리고 안내 문장을 다 읽고 2초 여유(한국어 음성 약 5자/초)
// 버티는 동작과 10초 이상 문지르는 동작은 적힌 초 그대로(12/21: 5초 버티기가 8초로 나오던 것)
// 두 번째 반복부터는 첫 문장만 읽어 준다(화면에는 전체 문장).
const shortSay = s => (s.match(/^[^.!?。]+[.!?]?/)?.[0] || s).trim();
const readSec = s => Math.ceil(s.length / 5) + 2;
export const paceSec = (p, say = p.say) => Math.max(p.sec >= 10 ? p.sec : Math.round(p.sec * 1.5), readSec(say));
// 되풀이할 때는 짧게 말한다(12/22: 같은 긴 문장을 8~16번 읽었음). 첫 번째는 늘 설명을 다 읽는다. $1 = 왼쪽/오른쪽
const CUES = [
  [/잘 되는 (왼쪽|오른쪽)으로만|이번엔 (왼쪽|오른쪽)으로만/, '$1$2만 살짝.'], [/내 (왼쪽|오른쪽)으로만/, '$1만 살짝.'], [/눈은 동그랗게/, '입꼬리만 올려요.'],
  [/눈썹.*올려요/, '눈썹 올려요.'], [/입꼬리.*올려요/, '입꼬리 올려요.'], [/천천히 내려요/, '내려요.'], [/힘을 빼요/, '힘 빼요.'], [/천천히 풀어요/, '풀어요.'],
  [/혀를 붙인 채/, '입 벌려요.'], [/천천히 다물어요/, '다물어요.'], [/잠자듯이/, '천천히 감아요.'], [/천천히 눈을 떠요/, '떠요.'], [/턱을 뒤로 쏙/, '턱 당겨요.'],
  [/아래턱을 (왼쪽|오른쪽)으로/, '$1으로 밀어요.'], [/^(왼쪽|오른쪽)으로도/, '$1으로도.'], [/^가운데로/, '가운데로.'], [/볼에 바람/, '바람 넣어요.'], [/^이번엔 (왼쪽|오른쪽) 볼로/, '$1 볼로 살짝.'],
  [/(왼쪽|오른쪽) 눈만/, '$1 눈 감아요.'], [/양쪽 눈을 같이/, '양쪽 감아요.'], [/(왼쪽|오른쪽) 볼 안쪽을/, '$1 볼 밀어요.'], [/고개를 (왼쪽|오른쪽)으로/, '$1으로 돌려요.'], [/고개를 천천히 뒤로/, '고개 들어요.'], [/고개를 내려요/, '천천히 내려요.'], [/양쪽 볼을 눈 쪽/, '볼 올려요.'], [/윗입술 안쪽에 바람/, '바람 넣어요.'], [/입술을 (왼쪽|오른쪽)으로/, '$1으로 보내요.'], [/입술을 앞으로 살짝/, '입술 모아요.'], [/가운데로 돌아와요/, '가운데로.'], [/(왼쪽|오른쪽) 입가 안쪽/, '$1 입가.'],
  [/빨아들여요/, '볼을 모아요.'], [/입술만 앞으로/, '입술 모아요.'], [/^(왼쪽|오른쪽) 이마예요/, '$1 이마.'], [/^이번엔 (왼쪽|오른쪽) 이마/, '$1 이마.'], [/턱을 왼쪽으로 살짝/, '왼쪽으로.'], [/^이번엔 (오른쪽|위)으?로 살짝/, '$1.'], [/(왼쪽|오른쪽) 귀를/, '$1으로 내려요.'], [/날개뼈를/, '날개뼈 모아요.'],
  [/^후~/, '내쉬어요.'], [/^"(.+?)"/, '$1'],
];
export const cueOf = say => { for (const [re, to] of CUES) { const m = say.match(re); if (m) return to.replace(/\$(\d)/g, (_, i) => m[i] || ''); } return shortSay(say); };
const NUM = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열하나', '열둘'];
// 몇 번째인지 말로 센다. 한 번이 아주 짧은 "오–이"는 세지 않는다
const countWord = (r, reps) => (r < 2 ? '' : r === reps ? '마지막이에요. ' : NUM[r] ? `${NUM[r]}. ` : '');

// 한자리에서 이어서 할 때: 앉기·거울·손 씻기는 맨 처음 한 번만 하고 운동마다 되풀이하지 않는다(12/22 사장님)
export function inSession(e) {
  const prep = e.prep.map(p => ({ ...p, say: p.say.replace(/^거울 앞에 바로 앉아요\. /, '').replace(/^(손을 깨끗이 하고|거울을 보고),? /, '').replace(/^거울 앞에서 /, '') })).filter(p => !/^(허리를 (쭉 )?펴고 앉아요|거울 앞에 바르게 앉아요)/.test(p.say));
  return { ...e, prep };
}
export function setupStep(items) {
  const hands = items.some(e => e.kind === 'massage' || [...e.prep, ...e.loop].some(p => p.fig?.finger));
  return { say: `휴대폰을 눈높이에 세우고 편하게 앉아요. 앞머리는 넘겨요.${hands ? ' 얼굴을 만지는 동작이 있으니 손을 씻고 와요.' : ''}`, fig: {}, sec: 20, label: '시작 준비', intro: true, setup: true };
}

// 시작할 때 한 번만 하는 10초 준비(12/24): 얼굴 힘을 빼고 혀 자리를 잡는다. 운동으로 세지 않는다
export const calmStep = () => ({ say: '입술은 살짝 닫고, 이는 살짝 떼요. 혀는 입천장에 붙이고 코로 숨 쉬어요.', fig: { view: 'side', tongue: true }, sec: 10, label: '힘 빼기', intro: true, calm: true });

// 버티기와 긴 마사지는 안내를 다 말한 뒤부터 적힌 초를 센다. 올리기·내리기는 말하는 동안 움직여도 된다
export const afterTalk = s => !!s.work && (!!s.hold || s.base >= 10);
// 한 단계에 실제로 걸리는 초(어림)
export const talkSec = say => 0.6 + say.length / 5.5;
export const stepSec = s => (afterTalk(s) ? s.base + talkSec(s.short || s.say) : s.sec);
export function playSequence(e) {
  const seq = e.prep.map(p => ({ ...p, sec: Math.max(6, paceSec(p)), label: '준비' }));
  for (let s = 1; s <= e.sets; s++) {
    for (let r = 1; r <= e.reps; r++) for (const p of e.loop) {
      const again = r > 1 || s > 1, slow = !e.loop[0].hold || e.loop[0].sec >= 5, n = p === e.loop[0] && slow ? countWord(r, e.reps) : '';
      const base = p.hold ? p.cue ? (again ? p.cue : null) : (p.say.length > 18 && p.sec < 5 ? '그대로 멈춰요.' : shortSay(p.say)) : again ? cueOf(p.say) : null, short = base && n + base;
      // 버티는 동작은 늘 적힌 초. "오–이"는 첫 번째만 설명을 다 읽을 시간을 준다
      const sec = p.hold && (again || !p.cue) ? p.sec : paceSec(p, short || p.say);
      seq.push({ ...p, sec, base: p.sec, work: true, ...(short ? { short } : {}), label: e.reps > 1 ? `${r}/${e.reps}번${e.sets > 1 ? ` · ${s}/${e.sets}세트` : ''}` : '' });
    }
    if (s < e.sets) seq.push({ say: `잠깐 쉬어요. 얼굴 힘을 쭉 빼요. 곧 ${s + 1}세트를 시작해요.`, fig: { eyes: 'closed' }, sec: REST_SEC, label: '쉬기' });
  }
  return seq;
}
