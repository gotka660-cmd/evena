// 항목별 변화 그래프 (작은 그래프 6개, 항목당 1개 — 단위가 달라 한 축에 겹치지 않는다).
// 값 = 좌우 차이의 크기 |v|. 회색 띠 = 기준 측정 ± 변화 판단 기준(MDC): 띠 안의 움직임은 측정 오차로 본다.
// 순수 함수: SVG 문자열을 돌려준다(시험 가능). 숫자 표는 변화 기록 표가 대신한다(표 보기).
const W = 300, H = 96, L = 30, R = 52, T = 10, B = 20; // R: 끝값 글자("10.5mm")가 잘리지 않을 여백

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 깔끔한 축 최댓값 (0.5 / 1 / 2 / 2.5 / 5 × 10^n)
export function niceMax(v) {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p;
  return [1, 2, 2.5, 5, 10].find(s => m <= s) * p;
}

// points: [{ date, v }] (시간순, 첫 번째 = 기준), band: MDC(없으면 띠 없음), unit: 'mm' | '°'
export function itemChart({ name, unit, points, band = null, numbers = true, color = 'var(--series, #3b5bdb)' }) {
  if (!points?.length) return '';
  const base = points[0].v;
  const top = niceMax(Math.max(...points.map(p => p.v), band != null ? base + band : 0) * 1.1);
  // 가로 위치 = 실제 날짜 간격(하루 간격과 일주일 간격이 다르게 보이게). 날짜를 못 읽거나 모두 같은 날이면 순서대로.
  const ts = points.map(p => Date.parse(String(p.date).slice(0, 10)));
  const span = Math.max(...ts) - Math.min(...ts), byTime = ts.every(Number.isFinite) && span > 0;
  const x = i => points.length === 1 ? L + (W - L - R) / 2
    : L + (W - L - R) * (byTime ? (ts[i] - ts[0]) / span : i / (points.length - 1));
  const y = v => T + (H - T - B) * (1 - Math.min(v, top) / top);
  const f = v => (numbers ? v.toFixed(1) : ''); if (!numbers) unit = ''; // numbers=false: 모양만 보여 준다(근거 전 숫자 금지, MEASUREMENT.md 5·6장)
  const parts = [`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(name)} 변화 그래프${numbers ? `: 기준 ${f(base)}${esc(unit)}, 최근 ${f(points[points.length - 1].v)}${esc(unit)}` : ''}">`];
  // 축: 0과 최댓값 가로선(1px, 실선, 흐리게)
  for (const v of [0, top]) parts.push(`<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--grid, #e4e7ec)" stroke-width="1"/>`,
    `<text x="${L - 4}" y="${y(v) + 4}" text-anchor="end" font-size="10" style="fill:var(--sub, #667085)">${numbers ? (v === 0 ? 0 : +top.toPrecision(2)) : v === 0 ? '고름' : '차이'}</text>`);
  if (band != null) {
    const lo = Math.max(0, base - band), hi = base + band;
    parts.push(`<rect x="${L}" y="${y(hi)}" width="${W - L - R}" height="${Math.max(1, y(lo) - y(hi))}" style="fill:var(--band, #98a2b3)" opacity=".18"><title>측정 오차 범위${numbers ? ` (기준 ${f(base)} ± ${f(band)}${esc(unit)})` : ''}</title></rect>`);
  }
  if (points.length > 1) parts.push(`<polyline points="${points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')}" fill="none" style="stroke:${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
  points.forEach((p, i) => parts.push(`<g><circle cx="${x(i)}" cy="${y(p.v)}" r="10" fill="transparent"/><circle cx="${x(i)}" cy="${y(p.v)}" r="4" style="fill:${color};stroke:var(--card, #fff)" stroke-width="2"/><title>${esc(String(p.date).slice(0, 10))}${i === 0 ? ' (기준)' : ''}${numbers ? `: ${f(p.v)}${esc(unit)}` : ''}</title></g>`));
  // 끝값만 직접 표시(모든 점에 숫자를 달지 않는다)
  const last = points[points.length - 1];
  parts.push(`<text x="${x(points.length - 1) + 8}" y="${y(last.v) + 4}" font-size="11" font-weight="600" style="fill:var(--ink, #101828)">${f(last.v)}${esc(unit)}</text>`);
  // x축: 첫 날짜와 마지막 날짜
  parts.push(`<text x="${L}" y="${H - 5}" font-size="10" style="fill:var(--sub, #667085)">${esc(String(points[0].date).slice(5, 10))}</text>`);
  if (points.length > 1) parts.push(`<text x="${W - R}" y="${H - 5}" text-anchor="end" font-size="10" style="fill:var(--sub, #667085)">${esc(String(last.date).slice(5, 10))}</text>`);
  parts.push('</svg>');
  return parts.join('');
}
