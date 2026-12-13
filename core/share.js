// 기록 공유 이미지 — 얼굴 사진 없이 숫자만 담은 카드(SVG 문자열). 화면에서 PNG로 바꿔 공유·저장한다.
// 서버로 보내지 않는다. 공유할지는 사용자가 정한다(휴대폰 공유 창).
const W = 1080, H = 1080;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FONT = "-apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif";

// rows: [{ name, value(숫자, 크기), unit, word, color }], date: 'YYYY-MM-DD', count: 측정 횟수
export function shareSVG({ appName = '이브나', date = '', count = 1, rows = [] } = {}) {
  const top = 300, rowH = 96;
  const p = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="#f6f7f9"/>`,
    `<rect x="60" y="60" width="${W - 120}" height="${H - 120}" rx="40" fill="#ffffff"/>`,
    `<circle cx="140" cy="150" r="14" fill="#f5c451"/>`,
    `<text x="170" y="166" font-family="${FONT}" font-size="48" font-weight="700" fill="#3b5bdb">${esc(appName)}</text>`,
    `<text x="${W - 120}" y="166" text-anchor="end" font-family="${FONT}" font-size="32" fill="#667085">${esc(date)} · ${count}회째 측정</text>`,
    `<text x="120" y="250" font-family="${FONT}" font-size="40" font-weight="700" fill="#101828">내 얼굴 좌우 차이 기록</text>`];
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    p.push(`<line x1="120" x2="${W - 120}" y1="${y}" y2="${y}" stroke="#e4e7ec" stroke-width="2"/>`,
      `<text x="120" y="${y + 62}" font-family="${FONT}" font-size="38" fill="#101828">${esc(r.name)}</text>`,
      `<text x="${W - 360}" y="${y + 62}" text-anchor="end" font-family="${FONT}" font-size="40" font-weight="700" fill="#101828">${Number(r.value).toFixed(1)}${esc(r.unit)}</text>`,
      `<text x="${W - 120}" y="${y + 62}" text-anchor="end" font-family="${FONT}" font-size="34" font-weight="600" fill="${esc(r.color || '#667085')}">${esc(r.word)}</text>`);
  });
  const by = top + rows.length * rowH + 60;
  p.push(`<text x="120" y="${by}" font-family="${FONT}" font-size="28" fill="#667085">같은 조건으로 찍은 3장 평균 · 정도는 앱 기준이에요(의료적 판단 아님)</text>`,
    `<text x="120" y="${by + 44}" font-family="${FONT}" font-size="28" fill="#667085">사진 없이 숫자만 담았어요</text>`, `</svg>`);
  return p.join('');
}

// 화면 색 변수(var(--goodT) 등)는 이미지 안에서 쓸 수 없어 고정 색으로 바꾼다
export const SHARE_COLORS = { 'var(--goodT)': '#067647', 'var(--warnT)': '#b54708', 'var(--badT)': '#b42318', 'var(--sub)': '#667085' };
