// 얼굴 랜드마크 인식 엔진 (MediaPipe Face Landmarker). 사진은 브라우저 안에서만 처리하고 전송하지 않는다.
// 라이브러리(@mediapipe/tasks-vision 0.10.14)·모델·wasm 모두 ../vendor 에서 받는다 — 외부 CDN에 접속하지 않는다(출시 준비, 12/9).
const own = n => new URL('../vendor/' + n, import.meta.url).href;
const models = {}, loading = {};
export const progress = { face: 0 }; // 얼굴 분석 파일을 받은 비율(0~1)

function modelBuf(name = 'face.b64.txt') {
  models[name] ??= (async () => {
    const r = await fetch(own(name));
    if (!r.ok) throw new Error('model ' + r.status);
    const all = +r.headers.get('content-length') || 0, rd = r.body?.getReader(), parts = []; let got = 0;
    if (!rd) return Uint8Array.from(atob(await r.text()), c => c.charCodeAt(0));
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (all && name === 'face.b64.txt') progress.face = Math.min(1, got / all); }
    return Uint8Array.from(atob(await new Blob(parts).text()), c => c.charCodeAt(0));
  })().catch(e => { models[name] = null; throw e; });
  return models[name];
}

// 손 인식 (마사지 확인용). 파일이 커서(약 10MB) 마사지를 거울로 할 때만 받는다.
export function loadHands() {
  loading.HAND ??= (async () => {
    const { HandLandmarker } = await import(own('vision_bundle.mjs'));
    return HandLandmarker.createFromOptions(
      { wasmLoaderPath: own('vision_wasm_internal.js'), wasmBinaryPath: own('vision_wasm_internal.wasm') },
      { baseOptions: { modelAssetBuffer: await modelBuf('hand.b64.txt') }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.3, minHandPresenceConfidence: 0.3 });
  })().catch(e => { loading.HAND = null; throw e; });
  return loading.HAND;
}
// 실시간 프레임의 손 점 묶음 [[21점], ...] (0~1, 화면 전체 기준)
// 손 인식은 화면을 작게 줄여서 보기 때문에 얼굴이 작게 나오면 손을 놓친다. face(얼굴 점)를 주면 얼굴 둘레만 잘라 크게 보여 준다.
let box = null, cut = null;
export async function detectHands(source, ts, face = null) {
  const lm = await loadHands(), W = source.videoWidth || source.width, H = source.videoHeight || source.height;
  if (face) {
    const xs = [234, 454].map(i => face[i].x * W), ys = [10, 152].map(i => face[i].y * H), fw = Math.abs(xs[1] - xs[0]), fh = Math.abs(ys[1] - ys[0]), cx = (xs[0] + xs[1]) / 2, cy = (ys[0] + ys[1]) / 2;
    // 자르는 자리가 장면마다 바뀌면 손을 따라가지 못한다. 얼굴이 크게 움직였을 때만 다시 정한다
    if (!box || box.W !== W || box.H !== H || Math.hypot(cx - box.cx, cy - box.cy) > 0.25 * fw || Math.abs(fw / box.fw - 1) > 0.2) {
      const x = Math.max(0, Math.round(cx - 1.15 * fw)), y = Math.max(0, Math.round(cy - 1.0 * fh)), r = Math.min(W, Math.round(cx + 1.15 * fw)), b = Math.min(H, Math.round(cy + 1.15 * fh));
      box = { W, H, cx, cy, fw, x, y, w: r - x, h: b - y };
    }
    if (box.w * box.h < 0.7 * W * H && box.w > 40 && box.h > 40) {
      cut ??= document.createElement('canvas'); if (cut.width !== box.w || cut.height !== box.h) { cut.width = box.w; cut.height = box.h; }
      cut.getContext('2d').drawImage(source, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
      return (lm.detectForVideo(cut, ts).landmarks || []).map(h => h.map(p => ({ ...p, x: (box.x + p.x * box.w) / W, y: (box.y + p.y * box.h) / H })));
    }
  }
  return lm.detectForVideo(source, ts).landmarks || [];
}

function load(mode) {
  loading[mode] ??= (async () => {
    const { FaceLandmarker } = await import(own('vision_bundle.mjs'));
    return FaceLandmarker.createFromOptions(
      { wasmLoaderPath: own('vision_wasm_internal.js'), wasmBinaryPath: own('vision_wasm_internal.wasm') },
      { baseOptions: { modelAssetBuffer: await modelBuf() }, runningMode: mode, numFaces: mode === 'IMAGE' ? 2 : 1, /* 사진은 두 명 이상인지 확인 */ outputFacialTransformationMatrixes: true, outputFaceBlendshapes: true });
  })().catch(e => { loading[mode] = null; throw e; });
  return loading[mode];
}

// 표정 점수(blendshape, 0~1) → { 이름: 점수 }
function shapesOf(r) {
  const c = r.faceBlendshapes?.[0]?.categories;
  return c ? Object.fromEntries(c.map(x => [x.categoryName, x.score])) : null;
}

// 사진 1장 분석용 / 카메라 실시간 가이드용 (가이드는 빠르게, 측정은 사진 모드로 따로 한다)
export const loadFace = () => load('IMAGE');
export const loadFaceVideo = () => load('VIDEO');

// 실시간 프레임: video 또는 canvas, ts = 단조 증가 시각(ms)
export async function detectVideo(source, ts) {
  const r = (await loadFaceVideo()).detectForVideo(source, ts);
  const face = r.faceLandmarks?.[0];
  return face ? { face, pose: poseOf(r), shapes: shapesOf(r), matrix: matrixOf(r) } : null;
}

// 얼굴 변환 행렬(4×4, 열 우선) 복사본 — 고개 각도 보정(measure.js frontalize)에 쓴다
const matrixOf = r => { const M = r.facialTransformationMatrixes?.[0]?.data; return M ? Array.from(M) : null; };

function poseOf(r) {
  const M = r.facialTransformationMatrixes?.[0]?.data;
  if (!M) return null;
  const R = (i, j) => M[j * 4 + i]; // 열 우선 저장
  const deg = x => x * 180 / Math.PI;
  return { pitch: deg(Math.atan2(R(2, 1), R(2, 2))), yaw: deg(Math.asin(Math.max(-1, Math.min(1, -R(2, 0))))), roll: deg(Math.atan2(R(1, 0), R(0, 0))) };
}

// 파일 → '남이 보는 모습'으로 맞춘 캔버스. mirrored = 거울처럼 저장된 사진이면 좌우를 뒤집는다.
export async function toCanvas(file, mirrored, max = 1600) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const x = c.getContext('2d');
  if (mirrored) { x.translate(c.width, 0); x.scale(-1, 1); }
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c;
}

export function flipped(canvas) {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(canvas, 0, 0);
  return c;
}

// 얼굴 랜드마크 + 고개 자세(도). pitch: 위아래 숙임/젖힘, yaw: 좌우 돌림, roll: 기울임. 크기만 믿을 것(부호 규칙은 미검증).
export async function detect(canvas) {
  const lm = await loadFace();
  const r = lm.detect(canvas);
  const face = r.faceLandmarks?.[0];
  if (!face) return null;
  return { face, faces: r.faceLandmarks.length, pose: poseOf(r), shapes: shapesOf(r), matrix: matrixOf(r) };
}
