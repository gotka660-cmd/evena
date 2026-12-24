// 전후 사진: 사용자가 남기기로 고른 사진만 이 기기의 브라우저 안(IndexedDB)에 둔다. 전송하지 않고, 백업 파일에도 넣지 않는다.
// 2026-12-21 사장님 승인. 얼굴 크기를 숫자로 재는 방법이 불합격해서 사진을 나란히 보여 주기만 한다(docs/decisions.md).
export const PHOTO_KEY = 'symm.photo'; // '1' = 잴 때마다 한 장씩 남기기로 함

const db = () => new Promise((ok, no) => { const r = indexedDB.open('evena-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('shots', { keyPath: 'at' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('shots', mode), q = f(t.objectStore('shots')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
export const allPhotos = () => tx('readonly', s => s.getAll()); // 찍은 순서대로
export const putPhoto = x => tx('readwrite', s => s.put(x));
export const clearPhotos = () => tx('readwrite', s => s.clear());

// 두 눈 바깥 끝의 위치·간격·기울기를 똑같이 맞춰 자른다. 가로세로 비율이 같아 얼굴 모양은 바뀌지 않는다.
export const OUT = { w: 600, h: 800, eye: 220, y: 330 };
export function alignOf(lm, w, h) {
  let a = { x: lm[33].x * w, y: lm[33].y * h }, b = { x: lm[263].x * w, y: lm[263].y * h }; if (a.x > b.x) [a, b] = [b, a];
  return { k: OUT.eye / Math.hypot(b.x - a.x, b.y - a.y), rot: -Math.atan2(b.y - a.y, b.x - a.x), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
}
export function alignFace({ img, lm, w, h }) {
  const t = alignOf(lm, w, h), o = document.createElement('canvas'), x = o.getContext('2d'); o.width = OUT.w; o.height = OUT.h;
  x.fillStyle = '#E9E2F2'; x.fillRect(0, 0, OUT.w, OUT.h); x.translate(OUT.w / 2, OUT.y); x.scale(-t.k, t.k); x.rotate(t.rot); x.translate(-t.cx, -t.cy); x.drawImage(img, 0, 0); // −k: 거울에 비친 모습
  return o;
}
export async function savePhoto(face, luma, at = Date.now()) {
  const c = alignFace(face), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)); c.width = c.height = 0;
  await putPhoto({ at, luma: Number.isFinite(luma) ? luma : null, jpg: await blob.arrayBuffer() }); return at;
}

// 두 사진 아래에 붙는 한 줄. 조건이 다르면 그것부터 알린다
export function pairNote(a, b) {
  if (a.at === b.at) return '같은 사진을 골랐어요. 다른 날짜를 골라 주세요.';
  if (a.luma && b.luma && Math.abs(a.luma - b.luma) / Math.max(a.luma, b.luma) > 0.15) return '두 사진의 밝기가 달라요. 그림자 때문에 얼굴선이 달라 보일 수 있어요.';
  const h = Math.abs(new Date(a.at).getHours() - new Date(b.at).getHours());
  if (Math.min(h, 24 - h) >= 3) return '찍은 시간대가 달라요. 붓기는 아침과 저녁에 다를 수 있어요.';
  return '잠이나 음식에 따라서도 달라 보여요. 사진만으로 운동 때문인지는 알 수 없어요.';
}
export const whenOf = at => { const d = new Date(at); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

// 결과 화면의 '전후 사진' 칸. store: 저장소, take: 방금 찍은 사진을 저장하는 함수(없으면 null)
// 두 장이면 처음과 지금을 겹쳐 놓고 손으로 밀어 비교한다(12/22). 나란히 보기, 번갈아 보기도 된다
let urls = [], turn = 0;
export async function mountPhotos(box, { store, take = null, say = '' }) {
  clearInterval(turn); urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  let L; try { L = await allPhotos(); } catch (e) { console.warn('사진 저장소를 열지 못함', e); box.hidden = true; return; }
  if (!box.isConnected) return;
  const on = store.getItem(PHOTO_KEY) === '1', $ = s => box.querySelector(s), again = (o = {}) => mountPhotos(box, { store, take, ...o });
  box.hidden = !on && !L.length && !take && !say; if (box.hidden) return;
  const msg = `<p class="muted" role="status">${say}</p>`, off = '<button class="btn" data-ph="off">사진 지우고 그만 남기기</button>';
  if (L.length < 2) {
    box.innerHTML = '<h2>전후 사진</h2>' + (L.length ? `<p>${whenOf(L[0].at)}에 찍은 첫 사진이 있어요. 다음에 재면 나란히 보여 드려요.</p>${msg}${off}`
      : on ? `<p>다음에 재면 사진을 한 장 남겨요.</p>${msg}${off}`
      : take ? `<p>오늘 사진을 남겨 두면 다음에 잴 때 나란히 볼 수 있어요.</p><p class="muted">잴 때마다 한 장씩 이 휴대폰에만 저장해요. 언제든 지울 수 있어요.</p>${msg}<button class="btn" data-ph="on">사진 남기기</button>` : msg);
  } else {
    const src = L.map(s => { const u = URL.createObjectURL(new Blob([s.jpg], { type: 'image/jpeg' })); urls.push(u); return u; }), opt = k => L.map((s, i) => `<option value="${i}"${i === k ? ' selected' : ''}>${whenOf(s.at)}</option>`).join('');
    box.innerHTML = `<h2>전후 사진</h2><p class="muted">사진을 좌우로 밀어 보세요. 눈 위치와 크기를 똑같이 맞춘, 거울에 비친 모습이에요.</p><div class="phWipe"><img alt="먼저 사진"><img alt="나중 사진"><b>먼저</b><b>나중</b><i></i><input type="range" min="0" max="100" value="50" aria-label="먼저와 나중 사진의 경계"></div><div class="phTwo pick">${[0, L.length - 1].map((k, i) => `<figure${i ? '' : ' class="on"'}><img alt="${i ? '나중' : '먼저'} 사진"><select aria-label="${i ? '오른쪽' : '왼쪽'} 사진 날짜">${opt(k)}</select></figure>`).join('')}</div><p class="muted" data-ph="note"></p>${msg}<div class="phBtns"><button class="btn" data-ph="two">나란히 보기</button><button class="btn" data-ph="turn" aria-pressed="false">번갈아 보기</button>${off}</div>`;
    const S = box.querySelectorAll('select'), I = box.querySelectorAll('.phTwo img'), W = $('.phWipe'), WI = W.querySelectorAll('img'), F = box.querySelectorAll('figure');
    const show = () => { S.forEach((s, i) => { I[i].src = WI[i].src = src[+s.value]; }); $('[data-ph=note]').textContent = pairNote(L[+S[0].value], L[+S[1].value]); };
    S.forEach(s => { s.onchange = show; }); show();
    $('.phWipe input').oninput = e => W.style.setProperty('--x', e.target.value + '%');
    const mode = m => { clearInterval(turn); W.hidden = m !== 'wipe'; $('.phTwo').classList.toggle('pick', m === 'wipe'); $('.phTwo').classList.toggle('one', m === 'turn'); $('[data-ph=two]').textContent = m === 'two' ? '밀어서 보기' : '나란히 보기'; $('[data-ph=turn]').textContent = m === 'turn' ? '밀어서 보기' : '번갈아 보기'; $('[data-ph=turn]').setAttribute('aria-pressed', m === 'turn'); };
    $('[data-ph=two]').onclick = () => mode($('.phTwo').matches('.pick, .one') ? 'two' : 'wipe');
    $('[data-ph=turn]').onclick = () => { const go = !$('.phTwo').classList.contains('one'); mode(go ? 'turn' : 'wipe'); if (go) turn = setInterval(() => { if (!box.isConnected) return clearInterval(turn); F.forEach(f => f.classList.toggle('on')); }, 1200); };
  }
  const bOn = $('[data-ph=on]'), bOff = $('[data-ph=off]');
  if (bOn) bOn.onclick = async () => { bOn.disabled = true; try { await take(); store.setItem(PHOTO_KEY, '1'); navigator.storage?.persist?.().catch(() => {}); again({ take: null }); } catch (e) { console.warn(e); again({ say: '사진을 저장하지 못했어요. 휴대폰 저장 공간을 확인해 주세요.' }); } };
  if (bOff) bOff.onclick = async () => { if (!confirm('남긴 사진을 모두 지우고 앞으로도 남기지 않을까요? 지운 사진은 되돌릴 수 없어요.')) return; try { await clearPhotos(); store.removeItem(PHOTO_KEY); again({ say: '사진을 모두 지웠어요.' }); } catch (e) { console.warn(e); again({ say: '사진을 지우지 못했어요. 다시 눌러 주세요.' }); } };
}
