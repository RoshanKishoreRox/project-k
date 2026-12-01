/* Project K — tiny dependency-free SVG charts */
'use strict';
const cEsc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function niceTicks(min, max, count) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min, raw = span / Math.max(count, 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks = []; for (let v = lo; v <= hi + step * 1e-6; v += step) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks };
}

/**
 * lineChart({series:[{name,color,points:[[x,y]],dash,dots}], hlines:[{y,label,color}],
 *            xMin,xMax,xFmt,yFmt,height,yPad})
 */
function lineChart(o) {
  const W = 640, H = o.height || 220, L = 44, R = 14, T = 12, B = 26;
  const pts = o.series.flatMap(s => s.points);
  if (!o.series.some(s => s.points.length && !s.ghost)) return `<div class="empty">${cEsc(o.empty || 'No data yet — log some entries to see the chart.')}</div>`;
  const ys = pts.map(p => p[1]).concat((o.hlines || []).map(h => h.y));
  let yMin = Math.min(...ys), yMax = Math.max(...ys);
  const padY = (yMax - yMin) * 0.08 || 1; yMin -= padY; yMax += padY;
  const nt = niceTicks(yMin, yMax, 4); yMin = nt.lo; yMax = nt.hi;
  const xs = pts.map(p => p[0]);
  let xMin = o.xMin !== undefined ? o.xMin : Math.min(...xs), xMax = o.xMax !== undefined ? o.xMax : Math.max(...xs);
  if (xMin === xMax) { xMin -= 1; xMax += 1; }
  const sx = x => L + (x - xMin) / (xMax - xMin) * (W - L - R);
  const sy = y => T + (1 - (y - yMin) / (yMax - yMin)) * (H - T - B);
  const yFmt = o.yFmt || (v => v), xFmt = o.xFmt || (v => v);
  let g = '';
  nt.ticks.forEach(t => { g += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${L - 6}" y="${sy(t) + 4}" text-anchor="end">${cEsc(yFmt(t))}</text>`; });
  const nx = Math.min(5, Math.round(xMax - xMin) + 1);
  for (let i = 0; i < nx; i++) {
    const x = xMin + (xMax - xMin) * (nx === 1 ? 0 : i / (nx - 1));
    g += `<text x="${sx(x)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === nx - 1 ? 'end' : 'middle'}">${cEsc(xFmt(Math.round(x)))}</text>`;
  }
  (o.hlines || []).forEach(h => {
    g += `<line x1="${L}" x2="${W - R}" y1="${sy(h.y)}" y2="${sy(h.y)}" stroke="${h.color || '#d9d6cf'}" stroke-width="1" stroke-dasharray="4 5" opacity=".7"/>`;
    g += `<text x="${W - R - 2}" y="${sy(h.y) - 5}" text-anchor="end" style="fill:${h.color || '#d9d6cf'}">${cEsc(h.label)}</text>`;
  });
  o.series.forEach(s => {
    const p = s.points.slice().sort((a, b) => a[0] - b[0]);
    if (!p.length) return;
    const d = p.map((q, i) => (i ? 'L' : 'M') + sx(q[0]).toFixed(1) + ' ' + sy(q[1]).toFixed(1)).join(' ');
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.2}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} class="ln${s.ghost ? ' ghost' : ''}" stroke-linejoin="round" stroke-linecap="round" opacity="${s.opacity || 1}"/>`;
    if (s.dots !== false) p.forEach(q => { g += `<circle cx="${sx(q[0])}" cy="${sy(q[1])}" r="3.2" fill="${s.color}"><title>${cEsc(xFmt(q[0]) + ': ' + yFmt(q[1]))}</title></circle>`; });
  });
  const legend = o.series.filter(s => s.name).map(s => `<span><i style="background:${cEsc(s.color)}"></i>${cEsc(s.name)}</span>`)
    .concat((o.hlines || []).filter(h => h.legend).map(h => `<span><i style="background:${cEsc(h.color)}"></i>${cEsc(h.legend)}</span>`)).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>${legend ? `<div class="legend">${legend}</div>` : ''}`;
}

/** barChart({bars:[{label,value,color,title}], hline:{y,label,color}, height, yFmt}) */
function barChart(o) {
  const W = 640, H = o.height || 200, L = 34, R = 10, T = 12, B = 24;
  if (!o.bars.length) return `<div class="empty">${cEsc(o.empty || 'No data yet.')}</div>`;
  const vals = o.bars.map(b => b.value || 0).concat(o.hline ? [o.hline.y] : []);
  const nt = niceTicks(0, Math.max(...vals) * 1.1, 4);
  const yMax = nt.hi;
  const sy = y => T + (1 - y / yMax) * (H - T - B);
  const bw = (W - L - R) / o.bars.length;
  const yFmt = o.yFmt || (v => v);
  let g = '';
  nt.ticks.forEach(t => { g += `<line class="grid-l" x1="${L}" x2="${W - R}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${L - 5}" y="${sy(t) + 4}" text-anchor="end">${cEsc(yFmt(t))}</text>`; });
  const every = Math.ceil(o.bars.length / 10);
  o.bars.forEach((b, i) => {
    const x = L + i * bw + bw * 0.15, w = bw * 0.7, v = b.value || 0;
    g += `<rect x="${x.toFixed(1)}" y="${sy(v).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(0, sy(0) - sy(v)).toFixed(1)}" rx="2" fill="${b.color || '#ff6a3d'}"><title>${cEsc(b.title || b.label + ': ' + yFmt(v))}</title></rect>`;
    if (i % every === 0) g += `<text x="${(x + w / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${cEsc(b.label)}</text>`;
  });
  if (o.hline) {
    g += `<line x1="${L}" x2="${W - R}" y1="${sy(o.hline.y)}" y2="${sy(o.hline.y)}" stroke="${o.hline.color || '#d9d6cf'}" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${W - R - 2}" y="${sy(o.hline.y) - 5}" text-anchor="end" style="fill:${o.hline.color || '#d9d6cf'}">${cEsc(o.hline.label)}</text>`;
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
}
