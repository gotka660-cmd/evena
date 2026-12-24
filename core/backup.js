// 기록 백업·복원. 사진은 넣지 않는다 — 측정 숫자·촬영 조건·루틴 답변·움직임 검사 숫자·운동 기록만(개인정보 처리방침 1번과 같은 범위).
// 기록이 이 기기 브라우저에만 있으므로, 기기를 바꿀 때 이용자가 직접 파일로 옮기게 한다(서버 없음).
import { isLog } from './progress.js';
export const BACKUP_KEYS = ['symm.sessions', 'symm.guide.log', 'symm.guide.base', 'symm.ask', 'symm.motion', 'symm.exfb', 'symm.beta', 'symm.exlog'];
// 촬영 기준(고개 각도·얼굴 크기)은 카메라마다 달라서 새 기기로 옮기지 않는다 — 새 기기에서 첫 촬영이 새 기준이 된다.
const DEVICE_ONLY = ['symm.guide.base'];
export const BACKUP_FORMAT = 'symm-backup';
export const BACKUP_VERSION = 1;

// store: getItem/setItem/removeItem 을 가진 저장소(localStorage)
export function makeBackup(store, now = new Date()) {
  const data = {};
  for (const k of BACKUP_KEYS) { if (DEVICE_ONLY.includes(k)) continue; const v = store.getItem(k); if (v != null) data[k] = JSON.parse(v); }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), data };
}

// 파일 내용(문자열) → 검사 결과. 틀린 파일이면 { ok:false, error }.
export function parseBackup(text) {
  let o;
  try { o = JSON.parse(text); } catch { return { ok: false, error: '저장한 기록을 읽지 못했어요 (형식이 달라요)' }; }
  if (!o || o.format !== BACKUP_FORMAT || typeof o.data !== 'object' || !o.data) return { ok: false, error: '이브나에서 저장한 기록이 아니에요' };
  if (o.version > BACKUP_VERSION) return { ok: false, error: '더 새 버전 앱에서 만든 백업이에요. 앱을 새로고침해 주세요' };
  const unknown = Object.keys(o.data).filter(k => !BACKUP_KEYS.includes(k));
  if (unknown.length) return { ok: false, error: '알 수 없는 항목이 들어 있어요' };
  const s = o.data['symm.sessions'];
  if (s != null && (!Array.isArray(s) || s.some(x => !x || typeof x.values !== 'object' || !x.date))) return { ok: false, error: '측정 기록 형식이 맞지 않아요' };
  const l = o.data['symm.guide.log'];
  if (l != null && !Array.isArray(l)) return { ok: false, error: '촬영 기록 형식이 맞지 않아요' };
  const x = o.data['symm.exlog'];
  if (x != null && !isLog(x)) return { ok: false, error: '운동 기록 형식이 맞지 않아요' };
  return { ok: true, backup: o, sessions: s?.length ?? 0, shots: l?.length ?? 0 };
}

// 복원 = 지금 기록을 백업 내용으로 바꾼다(합치지 않음 — 기준 측정이 섞이면 변화 판단이 틀어진다)
export function restoreBackup(store, backup) {
  for (const k of BACKUP_KEYS) {
    if (k in backup.data) store.setItem(k, JSON.stringify(backup.data[k])); else store.removeItem(k);
  }
}
