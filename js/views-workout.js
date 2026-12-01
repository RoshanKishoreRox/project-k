/* Project K — Workout: session logging down to the rep, history, progress, templates */
'use strict';
function currentSession() { return state.sessions.find(s => s.id === ui.wkSessionId) || null; }
function kindUnit(k) { return k === 'assist' ? 'assist kg' : k === 'bw' ? '+kg' : 'kg'; }
function repText(e) { return e.repMin === e.repMax ? `${e.repMin}` : `${e.repMin}–${e.repMax}`; }
function setStr(st, kind) { if (!setValid(st)) return '—'; const w = num(st.w); return (kind === 'bw' && !w ? 'BW' : fmt(w, 2) + (kind === 'assist' ? 'a' : '')) + '×' + st.r + (num(st.rpe) ? ' @' + st.rpe : ''); }

function prefillReps(e, pr, prev, si) {
  if (e.kind !== 'bw' && pr.cls === 'up') return Number(e.repMin);      // heavier today → start at bottom of range
  const ps = prev && (prev.ex.sets[si] || prev.ex.sets[prev.ex.sets.length - 1]);
  if (ps && setValid(ps)) return num(ps.r);
  return Number(e.repMin);
}
function prefillRpe(prev, si) { const ps = prev && prev.ex.sets[si]; return ps && num(ps.rpe) ? num(ps.rpe) : ''; }
function buildSessionExercise(e, s) {
  const pr = progression(e, s), prev = previousOccurrence(e.name, s);
  const w = e.kind === 'bw' ? '' : pr.weight;
  return { name: e.name, kind: e.kind || 'weight', repMin: Number(e.repMin), repMax: Number(e.repMax), start: e.start, note: e.note || '', exNote: '',
    sets: Array.from({ length: Number(e.sets) || 1 }, (_, si) => ({ w, r: prefillReps(e, pr, prev, si), rpe: prefillRpe(prev, si), done: false })) };
}
function newSession(dateStr, tpl) {
  const now = new Date().toISOString();
  const s = { id: uid(), date: dateStr, templateId: tpl.id, templateName: tpl.name, type: tpl.type, exercises: [], cardio: null, notes: '', done: false, createdAt: now, startedAt: now };
  if (tpl.type === 'lift') s.exercises = tpl.exercises.map(e => buildSessionExercise(e, s));
  else s.cardio = { minutes: '', activity: '', notes: '', target: tpl.targetMin || '' };
  state.sessions.push(s); saveState();
  return s;
}

function sessionStats(s) {
  let tot = 0, dn = 0, vol = 0, reps = 0;
  (s.exercises || []).forEach(e => e.sets.forEach(st => { tot++; if (st.done) dn++; if (setValid(st)) { reps += num(st.r); if ((e.kind || 'weight') === 'weight') vol += (num(st.w) || 0) * num(st.r); } }));
  return { tot, dn, vol, reps };
}
function statsLine(s) { const k = sessionStats(s); return `${k.dn}/${k.tot} sets done · ${k.reps} reps · ${Math.round(k.vol).toLocaleString()} kg volume`; }

function renderWorkout() {
  const seg = ['log', 'history', 'progress', 'templates'].map(v => `<button class="${ui.wkView === v ? 'on' : ''}" data-action="wk-view" data-v="${v}">${{ log: 'Log', history: 'History', progress: 'Progress', templates: 'Templates' }[v]}</button>`).join('');
  let body = '';
  if (ui.wkView === 'log') body = renderWkLog();
  else if (ui.wkView === 'history') body = renderWkHistory();
  else if (ui.wkView === 'progress') body = renderWkProgress();
  else body = renderWkTemplates();
  $('#tab-workout').innerHTML = `<div class="section-head"><h2>Workout</h2><div class="seg">${seg}</div></div>${body}`;
}

function renderWkLog() {
  if (!ui.wkDate) ui.wkDate = todayStr();
  const daySessions = sessionsOn(ui.wkDate).sort(sessionOrder);
  let s = currentSession();
  if (!s || s.date !== ui.wkDate) { s = daySessions[daySessions.length - 1] || null; ui.wkSessionId = s ? s.id : null; }
  const sched = templateForDate(ui.wkDate);
  const opts = state.templates.map(t => `<option value="${t.id}" ${sched && sched.id === t.id ? 'selected' : ''}>${esc(t.name)}${t.dow === dowOf(ui.wkDate) ? ' (scheduled)' : ''}</option>`).join('');
  let html = `<div class="card"><div class="form">
      <div><label>Date</label><input type="date" id="wk-date" value="${ui.wkDate}"></div>
      <div><label>Day template</label><select id="wk-tpl">${opts}</select></div>
      <div style="display:flex;align-items:flex-end"><button class="btn primary" data-action="wk-start" style="width:100%">+ Start new session</button></div>
    </div>
    ${daySessions.length > 1 ? `<div class="btn-row" style="margin-top:.6rem"><small>Sessions this day:</small>${daySessions.map(x => `<button class="btn sm ${x.id === ui.wkSessionId ? 'primary' : ''}" data-action="wk-open" data-id="${x.id}">${esc(x.templateName)}</button>`).join('')}</div>` : ''}
  </div>`;
  if (!s) {
    html += `<div class="empty">No session logged for ${fmtDate(ui.wkDate, true)}. Scheduled: <strong>${sched ? esc(sched.name) : '—'}</strong>.<br>Pick a template and tap <strong>Start new session</strong>.</div>`;
    return html;
  }
  const k0 = sessionStats(s), el0 = sessionElapsed(s);
  html += `<div class="sess-bar"><div class="t-l"><small>${esc(s.templateName)} · ${fmtDate(s.date, true)}</small><span class="t ${!s.done && el0 !== null ? 'live' : ''}" id="sess-timer">${el0 === null ? '—' : fmtDur(el0)}</span></div>
    ${s.type === 'lift' ? `<div class="t-l" style="text-align:center"><small>Sets</small><span class="t" id="sess-count">${k0.dn}/${k0.tot}</span></div>` : ''}
    <button class="btn ${s.done ? '' : 'primary'} sm" data-action="wk-finish">${s.done ? '✓ Done' : 'Finish'}</button></div>
  <div class="card session-card"><div class="section-head" style="margin-top:0"><small id="wk-stats">${s.type === 'lift' ? statsLine(s) : esc(s.templateName)}</small>
    <div class="btn-row">${s.done ? '<span class="pill good">Completed</span>' : '<span class="pill warn">In progress</span>'}</div></div>`;
  if (s.type === 'lift') {
    s.exercises.forEach((e, ei) => { html += exerciseCard(s, e, ei); });
    const names = allExerciseNames().map(n => `<option value="${esc(n)}">`).join('');
    html += `<div class="ex"><label>Add an exercise to this session</label><div class="btn-row"><input id="wk-add-name" list="ex-names" placeholder="Exercise name" style="flex:1;min-width:160px"><datalist id="ex-names">${names}</datalist><button class="btn" data-action="wk-add-ex">+ Add</button></div></div>`;
  } else if (s.type === 'cardio') {
    const tpl = templateById(s.templateId);
    const c = s.cardio || (s.cardio = { minutes: '', activity: '', notes: '' });
    html += `<p class="muted">Plan: ${esc(tpl ? tpl.plan : '')}</p><div class="form">
      <div><label>Duration (min)</label>${stepper({ attrs: 'data-cf="minutes"', value: c.minutes, step: 5, min: 0, base: c.target || 40, placeholder: String(c.target || 40), label: 'Duration minutes' })}</div>
      <div><label>Activity</label><input data-cf="activity" value="${esc(c.activity)}" placeholder="incline walk / bike / rower"></div>
      <div><label>Core work (min)</label>${stepper({ attrs: 'data-cf="core"', value: c.core || '', step: 1, min: 0, base: 10, placeholder: '10', label: 'Core minutes' })}</div>
      <div><label>Avg heart rate (optional)</label><input type="number" inputmode="numeric" data-cf="hr" value="${esc(c.hr || '')}"></div>
      <div><label>Intervals done (optional)</label>${stepper({ attrs: 'data-cf="intervals"', value: c.intervals || '', step: 1, min: 0, base: 10, placeholder: '10', label: 'Intervals' })}</div>
      <div><label>Distance km (optional)</label><input type="number" step="0.01" inputmode="decimal" data-cf="km" value="${esc(c.km || '')}"></div>
      <div class="full"><label>Notes</label><textarea data-cf="notes">${esc(c.notes)}</textarea></div></div>`;
  } else {
    html += `<p class="muted">Rest day — recovery counts. Optional easy walk.</p>`;
  }
  html += `<div style="margin-top:.6rem"><label>Session notes</label><textarea data-sf="notes" placeholder="Energy, sleep, pain, gym crowd…">${esc(s.notes)}</textarea></div>
    <div class="btn-row" style="margin-top:.7rem"><button class="btn ${s.done ? '' : 'primary'}" data-action="wk-finish">${s.done ? 'Reopen session' : 'Finish session'}</button><button class="btn danger" data-action="wk-delete">Delete session</button></div></div>`;
  return html;
}

function exerciseCard(s, e, ei) {
  const prev = previousOccurrence(e.name, s);
  const hint = progression(e, s);
  const kind = e.kind || 'weight';
  const rows = e.sets.map((st, si) => setRow(s, e, ei, st, si, prev)).join('');
  const sum = exerciseSummary(e);
  return `<div class="ex" data-ei="${ei}"><div class="ex-head"><div><h3>${esc(e.name)}</h3>
      <div class="ex-meta">${e.sets.length} × ${repText(e)} reps${kind === 'bw' ? ' · bodyweight' : num(e.start) === null ? '' : ` · start ${fmt(num(e.start), 2)} ${kind === 'assist' ? 'kg assist' : 'kg'}`}${e.note ? ' · ' + esc(e.note) : ''}</div>
      <div class="ex-meta">Last · ${prev ? `${fmtDate(prev.date)} — ${prev.ex.sets.filter(setValid).map(x => setStr(x, kind)).join(', ')}` : 'never logged'}</div></div>
      <button class="btn sm ghost icon" data-action="wk-rm-ex" data-ei="${ei}" title="Remove exercise" aria-label="Remove exercise">✕</button></div>
    <div class="hint ${hint.cls}">${esc(hint.text)}</div>
    ${rows}
    <div class="btn-row" style="margin-top:.2rem"><button class="btn sm" data-action="wk-add-set" data-ei="${ei}">+ Set</button><small class="ex-sum" data-ei="${ei}">${exSumText(e, sum)}</small></div>
    <input data-ef="exNote" data-ei="${ei}" value="${esc(e.exNote || '')}" placeholder="Notes — seat height, grip, cues…" style="margin-top:.5rem;font-size:14px">
  </div>`;
}

function exSumText(e, sum) {
  if (!sum) return '';
  const k = e.kind || 'weight';
  if (k === 'weight') return `Top ${fmt(sum.top, 2)} kg · e1RM ${fmt(sum.e1rm, 1)} kg · vol ${Math.round(sum.volume)} kg · ${sum.totalReps} reps`;
  if (k === 'assist') return `Least assist ${fmt(sum.top, 2)} kg · ${sum.totalReps} reps`;
  return `Best ${sum.bestReps} reps · ${sum.totalReps} total`;
}
function setRow(s, e, ei, st, si, prev) {
  const kind = e.kind || 'weight';
  const pst = prev && prev.ex.sets[si];
  const pr = setPR(e, st, s);
  const a = f => `data-f="${f}" data-ei="${ei}" data-si="${si}"`;
  const wLabel = kind === 'assist' ? 'Assist kg' : kind === 'bw' ? 'Added kg' : 'Weight kg';
  return `<div class="set-wrap ${st.done ? 'done' : ''}" data-ei="${ei}" data-si="${si}">
    <div class="set-top"><span class="n">Set ${si + 1}</span><span class="prev">Prev ${pst && setValid(pst) ? setStr(pst, kind) : '—'}</span><span class="pr-slot">${pr ? `<span class="pill pr">${pr}</span>` : ''}</span>
      <button class="x" data-action="wk-rm-set" data-ei="${ei}" data-si="${si}" title="Remove set" aria-label="Remove set">✕</button></div>
    <div class="set-grid">
      <div><label>${wLabel}</label>${stepper({ attrs: a('w'), value: st.w, step: 2.5, min: 0, base: kind === 'bw' ? 0 : num(e.start) || 0, placeholder: kind === 'bw' ? 'BW' : '0', label: wLabel })}</div>
      <div><label>Reps · ${repText(e)}</label>${stepper({ attrs: a('r'), value: st.r, step: 1, min: 0, base: e.repMin, placeholder: repText(e), label: 'Reps' })}</div>
      <div><label>RPE</label>${stepper({ attrs: a('rpe'), value: st.rpe, step: 0.5, min: 5, base: 8, placeholder: '—', size: 'sm', label: 'RPE' })}</div>
      <button class="done-btn ${st.done ? 'on' : ''}" data-action="wk-done" data-ei="${ei}" data-si="${si}" aria-pressed="${st.done ? 'true' : 'false'}">${st.done ? '✓ Done' : 'Done'}</button>
    </div></div>`;
}

function refreshSetUI(ei, si) {
  const s = currentSession(); if (!s) return;
  const e = s.exercises[ei], st = e.sets[si];
  const wrap = $(`.set-wrap[data-ei="${ei}"][data-si="${si}"]`);
  if (wrap) {
    wrap.classList.toggle('done', !!st.done);
    const b = wrap.querySelector('.done-btn'); if (b) { b.classList.toggle('on', !!st.done); b.textContent = st.done ? '✓ Done' : 'Done'; b.setAttribute('aria-pressed', st.done ? 'true' : 'false'); }
    const pr = setPR(e, st, s);
    wrap.querySelector('.pr-slot').innerHTML = pr ? `<span class="pill pr">${pr}</span>` : '';
  }
  const sumEl = $(`.ex-sum[data-ei="${ei}"]`); if (sumEl) sumEl.textContent = exSumText(e, exerciseSummary(e));
  const stl = $('#wk-stats'); if (stl) stl.textContent = statsLine(s);
  const sc = $('#sess-count'); if (sc) { const k = sessionStats(s); sc.textContent = `${k.dn}/${k.tot}`; }
}

/* ---------- session + rest timers ---------- */
function fmtDur(ms) { ms = Math.max(0, ms); const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60; return (h ? h + ':' + pad2(m) : m) + ':' + pad2(sec); }
function sessionElapsed(s) {
  const st = Date.parse(s.startedAt || s.createdAt); if (!st) return null;
  if (s.done && s.finishedAt) return Date.parse(s.finishedAt) - st;
  if (s.date !== todayStr()) return null;
  return Date.now() - st;
}
function startRest(sec) { ui.restTotal = sec; ui.restEnd = Date.now() + sec * 1000; ui.restOverAt = null; tickWorkoutTimers(); }
function tickWorkoutTimers() {
  const s = currentSession(), el = $('#sess-timer');
  if (el && s) { const ms = sessionElapsed(s); el.textContent = ms === null ? '—' : fmtDur(ms); el.classList.toggle('live', !s.done && ms !== null); }
  const bar = $('#rest-bar'); if (!bar) return;
  if (!ui.restEnd) { bar.hidden = true; return; }
  const left = ui.restEnd - Date.now();
  bar.hidden = false;
  if (left <= 0) {
    if (!ui.restOverAt) { ui.restOverAt = Date.now(); toast('Rest over — next set'); if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (e) {} }
    bar.classList.add('over'); $('#rest-time').textContent = 'Go'; $('#rest-fill').style.width = '100%';
    if (Date.now() - ui.restOverAt > 6000) { ui.restEnd = null; bar.hidden = true; bar.classList.remove('over'); }
    return;
  }
  bar.classList.remove('over');
  $('#rest-time').textContent = fmtDur(left + 999);
  $('#rest-fill').style.width = (100 - left / (ui.restTotal * 1000) * 100).toFixed(1) + '%';
}

function renderWkHistory() {
  const list = state.sessions.slice().sort(sessionOrder).reverse();
  if (!list.length) return `<div class="empty">No sessions yet. Start one from the Log view.</div>`;
  // weekly counts
  return `<div class="card">${list.map(s => {
    const k = sessionStats(s);
    const detail = s.type === 'lift'
      ? s.exercises.map(e => `<tr><td>${esc(e.name)}</td><td>${e.sets.map(x => setStr(x, e.kind)).join(', ')}</td><td>${exSumText(e, exerciseSummary(e))}</td></tr>`).join('')
      : s.cardio ? `<tr><td colspan="3">${fmt(num(s.cardio.minutes), 0)} min ${esc(s.cardio.activity || '')} ${s.cardio.core ? `· core ${esc(s.cardio.core)} min` : ''} ${s.cardio.intervals ? `· ${esc(s.cardio.intervals)} intervals` : ''} ${esc(s.cardio.notes || '')}</td></tr>` : '';
    return `<div class="list-item" style="display:block"><div style="display:flex;justify-content:space-between;gap:.5rem;align-items:center">
      <div><strong>${fmtDate(s.date, true)}</strong> · ${esc(s.templateName)} ${s.done ? '<span class="pill good">✓</span>' : '<span class="pill warn">open</span>'}<br><small>${s.type === 'lift' ? `${k.dn}/${k.tot} sets · ${k.reps} reps · ${Math.round(k.vol).toLocaleString()} kg` : s.type}</small></div>
      <button class="btn sm" data-action="wk-open" data-id="${s.id}" data-date="${s.date}">Open</button></div>
      <details><summary>Set-by-set breakdown</summary><div class="table-wrap"><table><tbody>${detail}</tbody></table></div>${s.notes ? `<small>Notes: ${esc(s.notes)}</small>` : ''}</details></div>`;
  }).join('')}</div>`;
}

function renderWkProgress() {
  const names = allExerciseNames();
  if (!ui.progressEx || !names.includes(ui.progressEx)) ui.progressEx = names[0];
  const hist = exerciseHistory(ui.progressEx);
  const kind = hist.length ? (hist[hist.length - 1].ex.kind || 'weight') : ((state.templates.flatMap(t => t.exercises).find(e => exKey(e.name) === exKey(ui.progressEx)) || {}).kind || 'weight');
  const metrics = kind === 'weight' ? { top: 'Top set kg', e1rm: 'Est. 1RM', volume: 'Volume', reps: 'Total reps' } : kind === 'assist' ? { top: 'Assist kg (lower = better)', reps: 'Total reps' } : { best: 'Best set reps', reps: 'Total reps' };
  if (!metrics[ui.progressMetric]) ui.progressMetric = Object.keys(metrics)[0];
  const val = h => ({ top: h.sum.top, e1rm: h.sum.e1rm, volume: h.sum.volume, reps: h.sum.totalReps, best: h.sum.bestReps })[ui.progressMetric];
  const pts = hist.map(h => [dayNum(h.date), val(h)]).filter(p => p[1] !== null);
  // PRs over time
  let bestTop = null, bestE = null, bestVol = null, bestReps = null;
  const rows = hist.map(h => {
    const flags = [];
    if (h.sum.top !== null) { if (bestTop === null || (kind === 'assist' ? h.sum.top < bestTop : h.sum.top > bestTop)) { if (bestTop !== null) flags.push(kind === 'assist' ? 'Assist' : 'Weight'); bestTop = h.sum.top; } }
    if (h.sum.e1rm !== null) { if (bestE === null || h.sum.e1rm > bestE) { if (bestE !== null) flags.push('e1RM'); bestE = h.sum.e1rm; } }
    if (bestVol === null || h.sum.volume > bestVol) { if (bestVol !== null && kind === 'weight') flags.push('Volume'); bestVol = h.sum.volume; }
    if (bestReps === null || h.sum.bestReps > bestReps) { if (bestReps !== null && kind !== 'weight') flags.push('Reps'); bestReps = h.sum.bestReps; }
    return `<tr><td>${fmtDate(h.date, true)}</td><td>${h.ex.sets.map(x => setStr(x, kind)).join(', ')}</td><td>${fmt(h.sum.top, 2)}</td><td>${fmt(h.sum.e1rm, 1)}</td><td>${Math.round(h.sum.volume)}</td><td>${h.sum.totalReps}</td><td>${flags.map(f => `<span class="pill pr">${f}</span>`).join(' ')}</td></tr>`;
  }).reverse().join('');
  const first = hist[0], last = hist[hist.length - 1];
  const tplEx = state.templates.flatMap(t => t.exercises).find(e => exKey(e.name) === exKey(ui.progressEx));
  const next = tplEx ? progression(tplEx, null) : null;
  return `<div class="card"><div class="form"><div class="full"><label>Exercise</label><select id="prog-ex">${names.map(n => `<option ${n === ui.progressEx ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div></div>
    <div class="seg" style="margin:.7rem 0">${Object.entries(metrics).map(([k, l]) => `<button class="${k === ui.progressMetric ? 'on' : ''}" data-action="prog-metric" data-m="${k}">${l}</button>`).join('')}</div>
    ${lineChart({ series: [{ name: metrics[ui.progressMetric], color: '#ff6a3d', points: pts }], xFmt: fmtDayNum, yFmt: v => round(v, 1), height: 220, empty: 'No sets logged for this exercise yet.' })}
  </div>
  ${hist.length ? `<div class="stats" style="margin-bottom:.8rem">
    <div class="stat"><div class="lbl">Sessions</div><div class="val">${hist.length}</div><div class="sub">since ${fmtDate(first.date)}</div></div>
    <div class="stat"><div class="lbl">${kind === 'assist' ? 'Least assist' : kind === 'bw' ? 'Best reps' : 'Best top set'}</div><div class="val">${kind === 'bw' ? bestReps : fmt(bestTop, 2)}</div><div class="sub">${kind !== 'bw' && first.sum.top !== null ? signed(last.sum.top - first.sum.top, 2, ' kg') + ' first→last' : ''}</div></div>
    <div class="stat"><div class="lbl">Best est. 1RM</div><div class="val">${fmt(bestE, 1)}</div><div class="sub">Epley: w × (1 + reps/30)</div></div>
    <div class="stat"><div class="lbl">Best volume</div><div class="val">${Math.round(bestVol || 0)}</div><div class="sub">kg × reps in one session</div></div></div>` : ''}
  ${next ? `<div class="hint ${next.cls}">Next session: ${esc(next.text)}</div>` : ''}
  <div class="card"><h3>Every session — ${esc(ui.progressEx)}</h3>${hist.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Sets (kg×reps @RPE)</th><th>Top</th><th>e1RM</th><th>Vol</th><th>Reps</th><th>PRs</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">Nothing logged yet.</div>'}</div>`;
}

function renderWkTemplates() {
  const t = templateById(ui.tplId) || state.templates[0]; ui.tplId = t.id;
  const opts = state.templates.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)} (${DOW[x.dow]})</option>`).join('');
  let body = `<div class="form"><div><label>Template</label><select id="tpl-sel">${opts}</select></div>
    <div><label>Name</label><input data-tf="name" value="${esc(t.name)}"></div>
    <div><label>Scheduled day</label><select data-tf="dow">${DOW.map((d, i) => `<option value="${i}" ${i === t.dow ? 'selected' : ''}>${d}</option>`).join('')}</select></div></div>`;
  if (t.type === 'lift') {
    body += `<div style="margin-top:.8rem"><div class="tpl-row tpl-head"><span>Exercise</span><span>Sets</span><span>Rep min</span><span>Rep max</span><span>Start kg</span><span>Type</span><span></span></div>
      ${t.exercises.map((e, i) => `<div class="tpl-row"><input class="tpl-name" data-xf="name" data-i="${i}" value="${esc(e.name)}">
        <input type="number" data-xf="sets" data-i="${i}" value="${e.sets}" title="Sets"><input type="number" data-xf="repMin" data-i="${i}" value="${e.repMin}" title="Rep min"><input type="number" data-xf="repMax" data-i="${i}" value="${e.repMax}" title="Rep max">
        <input type="number" step="0.25" data-xf="start" data-i="${i}" value="${e.start === null || e.start === undefined ? '' : esc(e.start)}" placeholder="—" title="Start kg (optional)">
        <select data-xf="kind" data-i="${i}">${['weight', 'assist', 'bw'].map(k => `<option value="${k}" ${e.kind === k ? 'selected' : ''}>${{ weight: 'Weight', assist: 'Assisted', bw: 'Bodyweight' }[k]}</option>`).join('')}</select>
        <button class="btn sm ghost" data-action="tpl-rm-ex" data-i="${i}">✕</button></div>`).join('')}
      <div class="btn-row"><button class="btn" data-action="tpl-add-ex">+ Add exercise</button><button class="btn sm ghost" data-action="tpl-up" title="Tip">Changes apply to new sessions</button></div></div>`;
  } else {
    body += `<div class="form" style="margin-top:.8rem"><div class="full"><label>Plan</label><input data-tf="plan" value="${esc(t.plan || '')}"></div>${t.type === 'cardio' ? `<div><label>Target minutes</label><input type="number" data-tf="targetMin" value="${esc(t.targetMin || '')}"></div>` : ''}</div>`;
  }
  return `<div class="card"><h3>Edit day templates</h3>${body}</div>
    <div class="card"><h3>Week at a glance</h3><div class="table-wrap"><table><thead><tr><th>Day</th><th>Template</th><th>Work</th></tr></thead><tbody>
    ${state.templates.slice().sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7)).map(x => `<tr><td>${DOW[x.dow]}</td><td>${esc(x.name)}</td><td style="white-space:normal">${x.type === 'lift' ? x.exercises.map(e => `${esc(e.name)} ${e.sets}×${repText(e)}${e.kind === 'bw' || num(e.start) === null ? '' : ` @ ${fmt(num(e.start), 2)}${e.kind === 'assist' ? 'kg assist' : 'kg'}`}`).join('<br>') : esc(x.plan || '')}</td></tr>`).join('')}
    </tbody></table></div><div class="btn-row" style="margin-top:.6rem"><button class="btn danger sm" data-action="tpl-reset">Reset all templates to plan defaults</button></div></div>`;
}

/* ---------- workout event handlers ---------- */
function workoutInput(ev) {
  const el = ev.target;
  const s = currentSession();
  if (el.dataset.f && s) {
    const ei = +el.dataset.ei, si = +el.dataset.si, st = s.exercises[ei].sets[si];
    if (el.dataset.f === 'done') {
      st.done = el.checked;
      if (st.done && !setValid(st)) { st.r = s.exercises[ei].repMin; const r = $(`input[data-f="r"][data-ei="${ei}"][data-si="${si}"]`); if (r) r.value = st.r; }
    } else {
      const f = el.dataset.f, old = st[f], nv = el.value === '' ? '' : Number(el.value);
      st[f] = nv;
      // carry a weight change forward to the following not-yet-done sets that still had the old value
      if (f === 'w') s.exercises[ei].sets.forEach((x, j) => { if (j > si && !x.done && String(x.w) === String(old)) { x.w = nv; const inp = $(`input[data-f="w"][data-ei="${ei}"][data-si="${j}"]`); if (inp) inp.value = nv; } });
    }
    saveState(); refreshSetUI(ei, si); return;
  }
  if (el.dataset.ef && s) { s.exercises[+el.dataset.ei][el.dataset.ef] = el.value; saveState(); return; }
  if (el.dataset.cf && s) { s.cardio[el.dataset.cf] = el.value; saveState(); return; }
  if (el.dataset.sf && s) { s[el.dataset.sf] = el.value; saveState(); return; }
  const t = templateById(ui.tplId);
  if (el.dataset.tf && t) { const k = el.dataset.tf; t[k] = (k === 'dow' || k === 'targetMin') ? Number(el.value) : el.value; saveState(); if (ev.type === 'change') renderWorkout(); return; }
  if (el.dataset.xf && t) {
    const e = t.exercises[+el.dataset.i], k = el.dataset.xf;
    e[k] = (k === 'name' || k === 'kind') ? el.value : (el.value === '' ? 0 : Number(el.value));
    if (k === 'repMin' && e.repMax < e.repMin) e.repMax = e.repMin;
    saveState(); if (ev.type === 'change' && k !== 'name') renderWorkout(); return;
  }
  if (el.id === 'wk-date' && ev.type === 'change' && el.value) { ui.wkDate = el.value; ui.wkSessionId = null; renderWorkout(); }
  if (el.id === 'prog-ex' && ev.type === 'change') { ui.progressEx = el.value; renderWorkout(); }
  if (el.id === 'tpl-sel' && ev.type === 'change') { ui.tplId = el.value; renderWorkout(); }
}

function workoutAction(a, el) {
  const s = currentSession();
  switch (a) {
    case 'wk-view': ui.wkView = el.dataset.v; break;
    case 'wk-start': { const tpl = templateById($('#wk-tpl').value); const ns = newSession(ui.wkDate || todayStr(), tpl); ui.wkSessionId = ns.id; toast(`${tpl.name} started`); break; }
    case 'wk-open': ui.wkSessionId = el.dataset.id; ui.wkDate = el.dataset.date || (state.sessions.find(x => x.id === el.dataset.id) || {}).date; ui.wkView = 'log'; break;
    case 'wk-add-set': { const e = s.exercises[+el.dataset.ei]; const lastSet = e.sets[e.sets.length - 1]; e.sets.push({ w: lastSet ? lastSet.w : (e.kind === 'bw' ? '' : num(e.start) || 0), r: lastSet && num(lastSet.r) ? lastSet.r : e.repMin, rpe: '', done: false }); saveState(); break; }
    case 'wk-rm-set': { const e = s.exercises[+el.dataset.ei]; e.sets.splice(+el.dataset.si, 1); saveState(); break; }
    case 'wk-rm-ex': if (confirm('Remove this exercise from the session?')) { s.exercises.splice(+el.dataset.ei, 1); saveState(); } break;
    case 'wk-add-ex': {
      const name = ($('#wk-add-name').value || '').trim(); if (!name) return;
      const t = state.templates.flatMap(x => x.exercises).find(e => exKey(e.name) === exKey(name));
      const base = t || { name, sets: 3, repMin: 8, repMax: 12, start: 0, kind: 'weight', note: '' };
      s.exercises.push(buildSessionExercise(base, s));
      saveState(); break;
    }
    case 'wk-finish': s.done = !s.done; s.finishedAt = s.done ? new Date().toISOString() : null; if (s.done) ui.restEnd = null; saveState(); toast(s.done ? 'Session complete' : 'Session reopened'); break;
    case 'wk-done': {
      const ei = +el.dataset.ei, si = +el.dataset.si, e = s.exercises[ei], st = e.sets[si];
      st.done = !st.done;
      if (st.done && !(num(st.r) > 0)) st.r = e.repMin;
      saveState();
      const ri = $(`input[data-f="r"][data-ei="${ei}"][data-si="${si}"]`); if (ri) ri.value = st.r;
      refreshSetUI(ei, si);
      if (st.done) { startRest(ei < 2 ? (state.profile.restLong || 150) : (state.profile.restShort || 90)); const pr = setPR(e, st, s); if (pr) toast(pr + '!'); }
      else ui.restEnd = null;
      tickWorkoutTimers();
      return;
    }
    case 'wk-delete': if (confirm('Delete this whole session?')) { state.sessions = state.sessions.filter(x => x.id !== s.id); ui.wkSessionId = null; saveState(); toast('Session deleted'); } break;
    case 'prog-metric': ui.progressMetric = el.dataset.m; break;
    case 'tpl-add-ex': templateById(ui.tplId).exercises.push(ex('New exercise', 3, 8, 12, 10)); saveState(); break;
    case 'tpl-rm-ex': { const t = templateById(ui.tplId); if (confirm(`Remove ${t.exercises[+el.dataset.i].name} from ${t.name}?`)) { t.exercises.splice(+el.dataset.i, 1); saveState(); } break; }
    case 'tpl-reset': if (confirm('Reset all day templates to the original plan? Logged sessions are kept.')) { state.templates = defaultTemplates(); saveState(); toast('Templates reset'); } break;
    default: return;
  }
  renderWorkout();
}
