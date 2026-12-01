/* Project K — Sleep tracker, Daily log + weekly summary, Data backup */
'use strict';
/* ---------- Sleep ---------- */
function sleepStats(nDays) {
  const t = todayStr(), lo = addDays(t, -(nDays - 1));
  const list = state.sleep.filter(s => s.date >= lo && s.date <= t);
  const hrs = list.map(s => sleepHours(s.bed, s.wake));
  const bedN = list.map(s => bedMinNorm(s.bed)), wake = list.map(s => toMin(s.wake));
  const hit = hrs.filter(h => h >= state.profile.sleepTarget - 1e-9).length;
  const ab = avg(bedN), aw = avg(wake);
  const sdB = stdev(bedN), sdW = stdev(wake);
  const sdMax = Math.max(sdB || 0, sdW || 0);
  return { n: list.length, avg: avg(hrs), hit, rate: list.length ? hit / list.length : null, avgBed: ab === null ? null : minToHHMM(ab), avgWake: aw === null ? null : minToHHMM(aw),
    sdBed: sdB, sdWake: sdW, debt: hrs.reduce((a, h) => a + Math.max(0, state.profile.sleepTarget - h), 0),
    consistency: (sdB === null && sdW === null) ? null : sdMax <= 30 ? { label: 'Very consistent', cls: 'good' } : sdMax <= 60 ? { label: 'Fairly consistent', cls: 'warn' } : { label: 'Irregular', cls: 'bad' } };
}
function renderSleep() {
  const p = state.profile, t = todayStr();
  if (!ui.sleepDate) ui.sleepDate = t;
  const ex = sleepFor(ui.sleepDate) || {};
  const s7 = sleepStats(7), s30 = sleepStats(30);
  const n = ui.sleepRange;
  const bars = [];
  for (let i = n - 1; i >= 0; i--) {
    const ds = addDays(t, -i), e = sleepFor(ds), h = e ? sleepHours(e.bed, e.wake) : 0;
    bars.push({ label: n <= 7 ? DOW[dowOf(ds)] : String(parseYmd(ds).getDate()), value: round(h, 2), color: !e ? '#1a1a1a' : h >= p.sleepTarget ? '#ff6a3d' : h >= p.sleepTarget - 1 ? '#9a4b33' : '#4d2228', title: e ? `${fmtDate(ds, true)}: ${fmt(h, 2)} h (${e.bed}→${e.wake})` : `${fmtDate(ds, true)}: not logged` });
  }
  const statBox = (lbl, s) => `<div class="card tight"><h4>${lbl}</h4><div class="kv">
    <span>Average</span><span class="${s.avg === null ? '' : s.avg >= p.sleepTarget ? 'good' : 'bad'}">${fmt(s.avg, 2)} h</span>
    <span>Nights ≥ ${p.sleepTarget} h</span><span>${s.hit}/${s.n} ${s.rate === null ? '' : `(${Math.round(s.rate * 100)}%)`}</span>
    <span>Sleep debt</span><span>${fmt(s.debt, 1)} h</span>
    <span>Avg bedtime</span><span>${s.avgBed || '—'} <small>±${fmt(s.sdBed, 0)}m</small></span>
    <span>Avg wake time</span><span>${s.avgWake || '—'} <small>±${fmt(s.sdWake, 0)}m</small></span>
    <span>Consistency</span><span class="${s.consistency ? s.consistency.cls : ''}">${s.consistency ? s.consistency.label : '—'}</span></div></div>`;
  const rows = sleepSorted().reverse().slice(0, 60).map(e => { const h = sleepHours(e.bed, e.wake); return `<tr><td>${fmtDate(e.date, true)}</td><td>${esc(e.bed)}</td><td>${esc(e.wake)}</td><td>${fmt(h, 2)} h</td><td>${statusPill(h >= p.sleepTarget, '', '')}</td><td>${e.quality ? '★'.repeat(e.quality) : ''}</td><td style="white-space:normal">${esc(e.notes || '')}</td><td><button class="btn sm" data-action="sleep-edit" data-d="${e.date}">Edit</button> <button class="btn sm danger" data-action="sleep-del" data-d="${e.date}">✕</button></td></tr>`; }).join('');
  $('#tab-sleep').innerHTML = `
  <div class="section-head"><h2>Sleep tracker</h2><span class="pill">Target ${p.sleepTarget} h / night</span></div>
  <div class="card"><h3>${sleepFor(ui.sleepDate) ? 'Edit' : 'Log'} sleep</h3>
    <div class="form">
      <div><label>Woke up on (date)</label><input type="date" id="sl-date" value="${ui.sleepDate}"></div>
      <div><label>Bedtime (fell asleep)</label><input type="time" id="sl-bed" value="${esc(ex.bed || '23:00')}"></div>
      <div><label>Wake time</label><input type="time" id="sl-wake" value="${esc(ex.wake || '07:00')}"></div>
      <div><label>Quality (1–5)</label><select id="sl-q">${['', 1, 2, 3, 4, 5].map(q => `<option value="${q}" ${String(ex.quality || '') === String(q) ? 'selected' : ''}>${q ? '★'.repeat(q) : '—'}</option>`).join('')}</select></div>
      <div class="full"><label>Notes</label><input id="sl-notes" value="${esc(ex.notes || '')}" placeholder="Caffeine late? Screen time? Woke up at night?"></div>
    </div>
    <p id="sl-preview" style="margin:.6rem 0"></p>
    <div class="btn-row"><button class="btn primary" data-action="sleep-save">Save sleep</button><small>Bedtime after midnight or the night before are both handled.</small></div>
  </div>
  <div class="card"><div class="section-head" style="margin-top:0"><h3 style="margin:0">Hours slept</h3><div class="seg"><button class="${n === 7 ? 'on' : ''}" data-action="sleep-range" data-n="7">7 nights</button><button class="${n === 30 ? 'on' : ''}" data-action="sleep-range" data-n="30">30 nights</button></div></div>
    ${state.sleep.length ? barChart({ bars, hline: { y: p.sleepTarget, label: `${p.sleepTarget} h target` }, yFmt: v => v + 'h' }) : '<div class="empty">No nights logged yet.</div>'}
    <div class="legend"><span><i style="background:#ff6a3d"></i>≥ ${p.sleepTarget} h</span><span><i style="background:#9a4b33"></i>within 1 h</span><span><i style="background:#4d2228"></i>short</span><span><i style="background:#1a1a1a"></i>not logged</span></div></div>
  <div class="grid g2">${statBox('Last 7 nights', s7)}${statBox('Last 30 nights', s30)}</div>
  <div class="card" style="margin-top:.8rem"><h3>All nights</h3>${rows ? `<div class="table-wrap"><table><thead><tr><th>Woke</th><th>Bed</th><th>Wake</th><th>Slept</th><th>8h?</th><th>Quality</th><th>Notes</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">Nothing yet.</div>'}</div>`;
  updateSleepPreview();
}
function updateSleepPreview() {
  const b = $('#sl-bed'), w = $('#sl-wake'), el = $('#sl-preview'); if (!b || !el) return;
  const h = sleepHours(b.value, w.value);
  el.innerHTML = h === null ? '' : `Sleep: <strong>${Math.floor(h)} h ${Math.round((h % 1) * 60)} min</strong> (${fmt(h, 2)} h) ${statusPill(h >= state.profile.sleepTarget, `${state.profile.sleepTarget}h target hit`, `${fmt(state.profile.sleepTarget - h, 2)} h short`)}`;
}
function saveSleep() {
  const date = $('#sl-date').value, bed = $('#sl-bed').value, wake = $('#sl-wake').value;
  if (!DATE_RE.test(date) || !TIME_RE.test(bed) || !TIME_RE.test(wake)) { toast('Fill date, bedtime and wake time'); return; }
  const q = num($('#sl-q').value);
  const entry = { id: uid(), date, bed, wake, quality: q >= 1 && q <= 5 ? Math.round(q) : null, notes: $('#sl-notes').value.slice(0, 500), hours: round(sleepHours(bed, wake), 2) };
  const i = state.sleep.findIndex(s => s.date === date);
  if (i >= 0) { entry.id = state.sleep[i].id; state.sleep[i] = entry; } else state.sleep.push(entry);
  saveState(); toast(`Saved ${fmt(entry.hours, 2)} h`); renderSleep();
}

/* ---------- Daily log ---------- */
function renderDaily() {
  if (!profileReady()) return setupNeeded('#tab-daily', 'the daily log, charts and weekly summary');
  const p = state.profile, pl = plan();
  if (!ui.dailyDate) ui.dailyDate = todayStr();
  const d = state.daily[ui.dailyDate] || {};
  const entries = dailyEntries();
  const s0 = dayNum(pl.start), s1 = dayNum(pl.end);
  const waistPts = entries.filter(e => num(e.waist) !== null).map(e => [dayNum(e.date), num(e.waist)]);
  const bfPts = entries.filter(e => num(e.waist) !== null).map(e => [dayNum(e.date), navyBF(num(e.waist), p.neckIn, p.heightIn)]);
  const tgtBF = navyBF(p.targetWaist, p.neckIn, p.heightIn), startBF = navyBF(p.startWaist, p.neckIn, p.heightIn);
  const xr = pts => ({ xMin: Math.min(s0, ...pts.map(q => q[0])), xMax: Math.max(s1, ...pts.map(q => q[0])) });
  // last 14 days nutrition bars
  const t = todayStr(), protBars = [], calBars = [];
  for (let i = 13; i >= 0; i--) {
    const ds = addDays(t, -i), e = state.daily[ds] || {}, pr = num(e.protein), ca = num(e.calories);
    protBars.push({ label: String(parseYmd(ds).getDate()), value: pr || 0, color: pr === null ? '#1a1a1a' : pr >= p.proteinTarget ? '#ff6a3d' : '#9a4b33', title: `${fmtDate(ds)}: ${fmt(pr, 0)} g` });
    calBars.push({ label: String(parseYmd(ds).getDate()), value: ca || 0, color: ca === null ? '#1a1a1a' : Math.abs(ca - p.calTarget) <= p.calTolerance ? '#ff6a3d' : ca > p.calTarget ? '#4d2228' : '#9a4b33', title: `${fmtDate(ds)}: ${fmt(ca, 0)} kcal` });
  }
  const lw = latestValue('weight', ui.dailyDate), lwa = latestValue('waist', ui.dailyDate);
  const bases = { 'dl-weight': lw ? lw.value : p.startWeight, 'dl-waist': lwa ? lwa.value : p.startWaist, 'dl-cal': p.calTarget, 'dl-prot': p.proteinTarget, 'dl-steps': p.stepsMin };
  const f = (id, label, val, step, ph) => `<div><label>${label}</label>${stepper({ id, value: val === undefined ? '' : val, step, min: 0, base: bases[id], placeholder: ph || '', label })}</div>`;
  const rows = entries.slice().reverse().map(e => `<tr><td>${fmtDate(e.date, true)}</td><td>${fmt(num(e.weight), 1)}</td><td>${fmt(num(e.waist), 2)}</td><td>${fmt(navyBF(num(e.waist), p.neckIn, p.heightIn), 1)}</td><td>${fmt(num(e.calories), 0)}</td><td class="${num(e.protein) >= p.proteinTarget ? 'good' : ''}">${fmt(num(e.protein), 0)}</td><td>${fmt(num(e.steps), 0)}</td><td>${workoutDone(e.date) ? '✓' : ''}</td><td><button class="btn sm" data-action="daily-edit" data-d="${e.date}">Edit</button> <button class="btn sm danger" data-action="daily-del" data-d="${e.date}">✕</button></td></tr>`).join('');
  $('#tab-daily').innerHTML = `
  <div class="section-head"><h2>Daily log</h2><span class="pill">${esc(dayLabel())}</span></div>
  <div class="card"><h3>${state.daily[ui.dailyDate] ? 'Edit' : 'New'} entry</h3>
    <div class="form">
      <div><label>Date</label><input type="date" id="dl-date" value="${ui.dailyDate}"></div>
      ${f('dl-weight', 'Weight kg · morning', d.weight, 0.1, 'kg')}
      ${f('dl-waist', 'Waist in · above hip bone', d.waist, 0.25, 'in')}
      ${f('dl-cal', `Calories (target ~${p.calTarget})`, d.calories, 25, String(p.calTarget))}
      ${f('dl-prot', `Protein g (target ${p.proteinTarget})`, d.protein, 5, String(p.proteinTarget))}
      ${f('dl-steps', `Steps (${p.stepsMin}–${p.stepsMax})`, d.steps, 500, '9000')}
      <div style="display:flex;align-items:flex-end"><label class="check"><input type="checkbox" id="dl-workout" ${d.workout ? 'checked' : ''}> Workout done ${sessionsOn(ui.dailyDate).some(s => s.done) ? '<small>(session logged ✓)</small>' : ''}</label></div>
      <div class="full"><label>Notes</label><input id="dl-notes" value="${esc(d.notes || '')}" placeholder="Hunger, energy, cheat meal…"></div>
    </div>
    <p id="dl-preview" class="muted" style="margin:.6rem 0"></p>
    <div class="btn-row"><button class="btn primary" data-action="daily-save">Save day</button><small>Leave any field blank if you didn't measure it.</small></div>
  </div>
  <div class="card"><h3>Weight</h3>${weightChart(220)}</div>
  <div class="grid g2">
    <div class="card"><h3>Waist</h3>${lineChart(Object.assign(xr(waistPts), { xFmt: fmtDayNum, series: [{ name: 'Planned path', color: '#555555', dash: '5 5', dots: false, width: 1.5, ghost: true, points: [[s0, p.startWaist], [s1, p.targetWaist]] }, { name: 'Waist (in)', color: '#ff6a3d', points: waistPts }], hlines: [{ y: p.targetWaist, label: `Target ${p.targetWaist} in`, color: '#d9d6cf' }], empty: 'No waist measurements yet.' }))}</div>
    <div class="card"><h3>Body fat % (Navy)</h3>${lineChart(Object.assign(xr(bfPts), { xFmt: fmtDayNum, yFmt: v => round(v, 1), series: [{ name: 'Planned path', color: '#555555', dash: '5 5', dots: false, width: 1.5, ghost: true, points: [[s0, startBF], [s1, tgtBF]] }, { name: 'BF %', color: '#f0a020', points: bfPts }], hlines: [{ y: round(tgtBF, 1), label: `Target ${fmt(tgtBF, 1)}%`, color: '#d9d6cf' }], empty: 'Log waist to see the body-fat trend.' }))}</div>
    <div class="card"><h3>Protein · last 14 days</h3>${barChart({ bars: protBars, hline: { y: p.proteinTarget, label: `${p.proteinTarget} g` } })}</div>
    <div class="card"><h3>Calories · last 14 days</h3>${barChart({ bars: calBars, hline: { y: p.calTarget, label: `${p.calTarget} kcal` } })}</div>
  </div>
  <div class="card" style="margin-top:.8rem"><h3>Weekly summary</h3>${weeklySummary()}</div>
  <div class="card"><h3>All entries</h3>${rows ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>kg</th><th>Waist</th><th>BF%</th><th>kcal</th><th>Protein</th><th>Steps</th><th>Workout</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">No entries yet.</div>'}</div>`;
  updateDailyPreview();
}
function updateDailyPreview() {
  const el = $('#dl-preview'); if (!el) return;
  const w = num($('#dl-weight').value), wa = num($('#dl-waist').value);
  const c = composition(w, wa);
  el.innerHTML = (wa ? `Body fat at this waist: <strong>${fmt(c.bf, 1)}%</strong> (${bfCategory(c.bf).label}). ` : '') + (w ? `BMI ${fmt(c.bmi, 1)}. ` : '') + (w && wa ? `Fat ${fmt(c.fat, 1)} kg · lean ${fmt(c.lean, 1)} kg.` : '');
}
function saveDaily() {
  const date = $('#dl-date').value; if (!DATE_RE.test(date)) { toast('Pick a valid date'); return; }
  const e = { weight: num($('#dl-weight').value), waist: num($('#dl-waist').value), calories: num($('#dl-cal').value), protein: num($('#dl-prot').value), steps: num($('#dl-steps').value), workout: $('#dl-workout').checked, notes: $('#dl-notes').value.slice(0, 1000) };
  Object.keys(e).forEach(k => { if (e[k] === null || e[k] === '') delete e[k]; });
  state.daily[date] = e; saveState(); toast('Day saved'); renderDaily();
}
function weeklySummary() {
  const p = state.profile, pl = plan();
  const weeks = Math.ceil(pl.days / 7);
  let rows = '', prevW = p.startWeight;
  for (let w = 0; w < weeks; w++) {
    const a = addDays(pl.start, w * 7), b = addDays(pl.start, Math.min(w * 7 + 6, pl.days - 1));
    const days = []; for (let ds = a; ds <= b; ds = addDays(ds, 1)) days.push(ds);
    const g = k => avg(days.map(ds => num((state.daily[ds] || {})[k])));
    const aw = g('weight'), awa = g('waist');
    const sl = days.map(ds => sleepFor(ds)).filter(Boolean).map(s => sleepHours(s.bed, s.wake));
    const sess = state.sessions.filter(s => s.date >= a && s.date <= b);
    const lifts = sess.filter(s => s.type === 'lift' && (s.done || sessionStats(s).dn > 0)).length;
    const cond = sess.filter(s => s.type === 'cardio' && (s.done || num(s.cardio && s.cardio.minutes))).length;
    const vol = sess.reduce((x, s) => x + sessionStats(s).vol, 0);
    const protHit = days.filter(ds => habitStatus(ds).protein === true).length;
    const future = a > todayStr();
    rows += `<tr style="${future ? 'opacity:.45' : ''}"><td>Wk ${w + 1}</td><td>${fmtDate(a)}–${fmtDate(b)}</td><td>${fmt(aw, 1)}</td><td>${aw === null ? '—' : signed(aw - prevW, 1)}</td><td>${fmt(awa, 1)}</td><td>${fmt(navyBF(awa, p.neckIn, p.heightIn), 1)}</td><td>${fmt(g('calories'), 0)}</td><td>${fmt(g('protein'), 0)} <small>(${protHit}/${days.length})</small></td><td>${fmt(g('steps'), 0)}</td><td>${fmt(avg(sl), 1)} <small>(${sl.filter(h => h >= p.sleepTarget).length}/${days.length})</small></td><td>${lifts}/4 · ${cond}/2</td><td>${Math.round(vol).toLocaleString()}</td></tr>`;
    if (aw !== null) prevW = aw;
  }
  return `<div class="table-wrap"><table><thead><tr><th>Week</th><th>Dates</th><th>Avg kg</th><th>Δ</th><th>Waist</th><th>BF%</th><th>kcal</th><th>Protein (days hit)</th><th>Steps</th><th>Sleep h (8h+)</th><th>Lift · Cond</th><th>Volume kg</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/* ---------- Data ---------- */
function renderData() {
  const size = (localStorage.getItem(STORE_KEY) || '').length;
  const nSets = state.sessions.reduce((a, s) => a + (s.exercises || []).reduce((b, e) => b + e.sets.filter(setValid).length, 0), 0);
  $('#tab-data').innerHTML = `
  <div class="section-head"><h2>Data & backup</h2></div>
  <div class="card"><h3>What's stored</h3><div class="kv">
    <span>Daily entries</span><span>${Object.keys(state.daily).length}</span><span>Workout sessions</span><span>${state.sessions.length}</span>
    <span>Logged sets</span><span>${nSets}</span><span>Sleep nights</span><span>${state.sleep.length}</span>
    <span>Storage used</span><span>${(size / 1024).toFixed(1)} KB</span></div>
    </div>
  <div class="card"><h3>Welcome quote</h3>
    <label class="check"><input type="checkbox" id="welcome-toggle"${state.profile.welcomeQuote ? ' checked' : ''}> Show a quote when the app opens</label>
    <small class="welcome-note">Once each time you open Project K, in order, then it repeats. This switch is included in the JSON backup.</small>
  </div>
  ${noticeHTML()}
  <div class="card"><h3>Backup</h3><div class="btn-row">
    <button class="btn primary" data-action="export-json">⬇ Export backup (.json)</button>
    <label class="btn" style="margin:0;color:var(--text)">⬆ Import backup<input type="file" id="import-file" class="js-import" accept=".json,application/json" hidden></label></div>
    <small style="display:block;margin-top:.6rem">Import replaces everything on this device. Files up to 5 MB; contents are validated before anything is saved.</small>
    <h4 style="margin-top:1rem">Spreadsheet exports (CSV)</h4><div class="btn-row">
    <button class="btn" data-action="export-csv" data-k="sets">Every set</button><button class="btn" data-action="export-csv" data-k="daily">Daily log</button><button class="btn" data-action="export-csv" data-k="sleep">Sleep</button></div></div>
  <div class="card"><h3>Danger zone</h3><button class="btn danger" data-action="reset-all">Erase all data</button></div>`;
}
function download(name, text, type) {
  const blob = new Blob([text], { type }); const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
// CSV export with spreadsheet formula-injection guard: text cells starting with = + - @ (or tab/CR) get a leading '
function csvCell(v) { if (v === null || v === undefined) return ''; if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) return "'" + v; return String(v); }
function csv(rows) { return rows.map(r => r.map(v => { v = csvCell(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n'); }
function exportCSV(kind) {
  let rows;
  if (kind === 'sets') {
    rows = [['date', 'session', 'exercise', 'type', 'set', 'kg', 'reps', 'rpe', 'done', 'e1rm']];
    state.sessions.slice().sort(sessionOrder).forEach(s => (s.exercises || []).forEach(e => e.sets.forEach((st, i) => rows.push([s.date, s.templateName, e.name, e.kind, i + 1, st.w, st.r, st.rpe, st.done ? 1 : 0, round(e1rm(st.w, st.r), 1)]))));
  } else if (kind === 'daily') {
    rows = [['date', 'weight_kg', 'waist_in', 'bf_pct', 'calories', 'protein_g', 'steps', 'workout', 'notes']];
    dailyEntries().forEach(e => rows.push([e.date, e.weight, e.waist, round(navyBF(num(e.waist), state.profile.neckIn, state.profile.heightIn), 2), e.calories, e.protein, e.steps, workoutDone(e.date) ? 1 : 0, e.notes]));
  } else {
    rows = [['wake_date', 'bedtime', 'wake_time', 'hours', 'hit_target', 'quality', 'notes']];
    sleepSorted().forEach(e => { const h = sleepHours(e.bed, e.wake); rows.push([e.date, e.bed, e.wake, round(h, 2), h >= state.profile.sleepTarget ? 1 : 0, e.quality, e.notes]); });
  }
  download(`project-k-${kind}-${todayStr()}.csv`, csv(rows), 'text/csv');
}
function importFile(file) {
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) { alert('Import failed: file is larger than 5 MB.'); return; }
  if (!/\.json$/i.test(file.name) && file.type && !/json/.test(file.type)) { alert('Import failed: please choose a .json backup file.'); return; }
  const r = new FileReader();
  r.onerror = () => alert('Import failed: could not read the file.');
  r.onload = () => {
    try { const s = validateImport(safeParse(r.result)); if (!confirm('Replace ALL current data with this backup?')) return; state = s; saveState(); toast('Backup restored'); render(); }
    catch (e) { alert('Import failed: ' + e.message); }
  };
  r.readAsText(file);
}
