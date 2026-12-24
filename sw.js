// 공개판 전용 서비스 워커 (tools/build-site.ps1 이 사이트 맨 위에 복사, 20261224163001 을 빌드 시각으로 바꾼다).
// 목적: 두 번째부터 빨리 열리고, 인터넷이 끊겨도 촬영·측정이 되게. 사진·기록은 캐시하지 않는다(파일만).
// - vendor(얼굴 인식 모델·wasm, 약 14MB): 처음 한 번 받고 캐시 우선
// - 화면·코드(html/js/css/manifest): 네트워크 우선 → 끊기면 캐시 (수정이 바로 반영되게)
const CACHE = 'symm-20261224163001';
const CORE = ['camera/', 'camera/index.html', 'camera/manifest.webmanifest', 'camera/icon-192.png',
  'core/engine.js', 'core/measure.js', 'core/guide.js', 'core/program.js', 'core/change.js', 'core/session.js', 'core/backup.js', 'core/chart.js', 'core/remind.js', 'core/mydays.js', 'core/help.js', 'core/coach.js', 'core/display.js', 'core/demo.js', 'core/schedule.js', 'core/share.js', 'core/journey.js', 'core/adapt.js', 'core/daycard.js', 'core/exercise.js', 'core/progress.js', 'core/exfig.js', 'core/motion.js', 'core/beta.js', 'core/betaui.js', 'core/trialcond.js', 'core/motionsim.js', 'core/livecheck.js', 'core/handcheck.js', 'core/overlay.js', 'core/faceview.js', 'core/photos.js', 'core/agree.js',
  'legal/privacy.html', 'legal/terms.html', 'legal/licenses.html', 'legal/LICENSE-Apache-2.0.txt'];
const VENDOR = ['vendor/vision_bundle.mjs', 'vendor/vision_wasm_internal.js', 'vendor/vision_wasm_internal.wasm', 'vendor/face.b64.txt'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...CORE, ...VENDOR])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('symm-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/vendor/')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; })));
    return;
  }
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
