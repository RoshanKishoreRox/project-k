/* Project K — shared UI helpers + Dashboard, Profile, Goals views */
'use strict';
const ui = { restEnd: null, restTotal: 0, restOverAt: null, tab: 'dashboard', wkView: 'log', wkDate: null, wkSessionId: null, progressEx: null, progressMetric: 'top', tplId: 'upperA', sleepRange: 7, dailyDate: null, sleepDate: null };
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800); }
function pct(v) { return Math.max(0, Math.min(100, v || 0)); }
function bar(label, valueText, percent, sub) {
  return `<div class="bar-row"><div class="top"><span>${label}</span><span class="muted">${valueText}</span></div><div class="bar"><i style="width:${pct(percent).toFixed(1)}%"></i></div>${sub ? `<small>${sub}</small>` : ''}</div>`;
}
function statusPill(v, yes = 'Hit', no = 'Miss', none = 'No data') {
  return v === true ? `<span class="pill good">✓ ${yes}</span>` : v === false ? `<span class="pill bad">✗ ${no}</span>` : `<span class="pill">${none}</span>`;
}
function signed(v, p = 1, unit = '') { let r = round(v, p); if (r === null) return '—'; if (r === 0) r = 0; return (r > 0 ? '+' : '') + r.toLocaleString(undefined, { maximumFractionDigits: p }) + unit; }

/* ---------- stepper input ---------- */
// o: {attrs, value, step, min, base, unit, size, placeholder, id, label}
function stepper(o) {
  const v = o.value === null || o.value === undefined ? '' : o.value;
  return `<div class="stp ${o.size || ''}"><button type="button" class="stp-b" data-stp="-1" aria-label="Decrease ${esc(o.label || '')}">−</button>` +
    `<input type="number" inputmode="decimal" step="any" ${o.id ? `id="${o.id}"` : ''} ${o.attrs || ''} value="${esc(v)}" data-step="${o.step}" data-min="${o.min === undefined ? 0 : o.min}" data-base="${o.base === undefined || o.base === null ? '' : o.base}" placeholder="${esc(o.placeholder || '')}" aria-label="${esc(o.label || '')}">` +
    `${o.unit ? `<span class="unit">${o.unit}</span>` : ''}<button type="button" class="stp-b plus" data-stp="1" aria-label="Increase ${esc(o.label || '')}">+</button></div>`;
}
function stepperClick(btn) {
  const inp = btn.parentElement.querySelector('input'); if (!inp) return;
  const step = Number(inp.dataset.step) || 1, min = num(inp.dataset.min), dir = Number(btn.dataset.stp);
  let v = num(inp.value);
  if (v === null) v = num(inp.dataset.base) !== null ? num(inp.dataset.base) : (min || 0);
  else v = v + dir * step;
  if (min !== null && v < min) v = min;
  inp.value = String(Math.round(v * 1000) / 1000);
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
}

/* ---------- clock ---------- */
function clockHTML() {
  const d = new Date();
  let h12 = false; try { h12 = !!new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12; } catch (e) {}
  const H = d.getHours(), hh = h12 ? (H % 12 || 12) : pad2(H);
  return `${hh}:${pad2(d.getMinutes())}<span class="sec">${pad2(d.getSeconds())}</span>${h12 ? `<span class="sec" style="color:var(--muted);text-shadow:none;font-size:.9rem;letter-spacing:.14em;margin-left:.4rem">${H < 12 ? 'AM' : 'PM'}</span>` : ''}`;
}
function longDate() { return new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ' ·'); }
function clockText() {
  const now = new Date();
  const time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const date = now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
  return { time, date, tz };
}
function tickClock() {
  const c = clockText();
  const h = $('#hdr-clock'); if (h) h.innerHTML = `${esc(c.time)}<br><small>${esc(new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</small>`;
  const t = $('#dash-time'); if (t) t.innerHTML = clockHTML();
  const d = $('#dash-date'); if (d) d.textContent = longDate();
  if (typeof tickWorkoutTimers === 'function') tickWorkoutTimers();
  if (tickClock._day && tickClock._day !== todayStr()) render(); // midnight rollover
  tickClock._day = todayStr();
}

function dayLabel() {
  const pl = plan();
  if (!pl.started) return `Plan starts ${fmtDate(pl.start, true)} (in ${-pl.idx} day${-pl.idx === 1 ? '' : 's'})`;
  if (pl.finished) return `Plan complete — ended ${fmtDate(pl.end, true)}`;
  return `Day ${pl.dayOf} of ${pl.days} · ${pl.remaining} day${pl.remaining === 1 ? '' : 's'} left`;
}

function habitRows(dateStr) {
  const p = state.profile, d = state.daily[dateStr] || {}, st = habitStatus(dateStr);
  const sl = sleepFor(dateStr), sh = sl ? sleepHours(sl.bed, sl.wake) : null;
  const tpl = templateForDate(dateStr);
  const vals = {
    protein: `${fmt(num(d.protein), 0)} / ${p.proteinTarget} g`,
    calories: `${fmt(num(d.calories), 0)} / ~${p.calTarget} kcal (±${p.calTolerance})`,
    workout: workoutDone(dateStr) ? 'Done' : (tpl ? tpl.name : '—') + (tpl && tpl.type === 'rest' ? ' (rest counts)' : ''),
    sleep: sh === null ? `— / ${p.sleepTarget} h` : `${fmt(sh, 2)} / ${p.sleepTarget} h`,
    steps: `${fmt(num(d.steps), 0)} / ${p.stepsMin.toLocaleString()}–${p.stepsMax.toLocaleString()}`
  };
  return `<div class="habits">${HABITS.map(h => `<div class="habit"><div class="h-l"><span class="dot ${st[h.key] === true ? 'good' : st[h.key] === false ? 'bad' : ''}"></span><span>${h.label}</span></div><small>${esc(vals[h.key])}</small></div>`).join('')}</div>`;
}

function heatmap() {
  const pl = plan(), t = todayStr();
  let cells = '';
  for (let i = 0; i < pl.days; i++) {
    const ds = addDays(pl.start, i), st = habitStatus(ds);
    const hit = HABITS.filter(h => st[h.key] === true).length;
    const future = ds > t;
    const a = future ? 0 : hit / HABITS.length;
    const bg = a ? `background:rgba(255,106,61,${(0.12 + a * 0.78).toFixed(2)});color:#fff;border-color:rgba(255,106,61,.5)` : '';
    cells += `<div class="${ds === t ? 'today' : ''} ${future ? 'future' : ''}" style="${bg}" title="${fmtDate(ds, true)} — ${hit}/5 habits">${i + 1}</div>`;
  }
  return `<div class="heat">${cells}</div><div class="legend"><span>Each square = one day, shade = habits hit (0–5). Outlined = today.</span></div>`;
}

function weightChart(height) {
  const p = state.profile, pl = plan();
  const pts = dailyEntries().filter(e => num(e.weight) !== null).map(e => [dayNum(e.date), num(e.weight)]);
  const s0 = dayNum(pl.start), s1 = dayNum(pl.end);
  return lineChart({
    height, xMin: Math.min(s0, ...pts.map(q => q[0])), xMax: Math.max(s1, ...pts.map(q => q[0])), xFmt: fmtDayNum, yFmt: v => v + '',
    series: [
      { name: 'Planned path', color: '#555555', dash: '5 5', dots: false, width: 1.5, ghost: true, points: [[s0, p.startWeight], [s1, p.targetWeight]] },
      { name: 'Weight (kg)', color: '#ff6a3d', points: pts }
    ],
    hlines: [{ y: p.targetWeight, label: `Target ${p.targetWeight} kg`, color: '#d9d6cf' }],
    empty: 'No weigh-ins yet — add one in the Daily tab.'
  });
}

/* ---------- Dashboard ---------- */
function renderDashboard() {
  if (!profileReady()) { $('#tab-dashboard').innerHTML = setupView(); return; }
  const p = state.profile, cur = currentBody(), t = todayStr(), pl = plan();
  const c = clockText();
  const tpl = templateForDate(t);
  const sess = sessionsOn(t);
  let planHtml;
  if (!tpl) planHtml = `<p class="muted">No template scheduled for today.</p>`;
  else if (tpl.type === 'rest') planHtml = `<p><strong>${esc(tpl.name)}</strong> — ${esc(tpl.plan || '')}</p>`;
  else {
    const s = sess[sess.length - 1];
    let prog = '';
    if (s && s.type === 'lift') {
      const tot = s.exercises.reduce((a, e) => a + e.sets.length, 0), dn = s.exercises.reduce((a, e) => a + e.sets.filter(x => x.done).length, 0);
      prog = bar('Sets completed', `${dn} / ${tot}`, tot ? dn / tot * 100 : 0);
    } else if (s) prog = `<p class="muted">${fmt(num(s.cardio && s.cardio.minutes), 0)} min logged</p>`;
    planHtml = `<p><strong>${esc(tpl.name)}</strong>${tpl.type === 'lift' ? ` · ${tpl.exercises.length} exercises, ${tpl.exercises.reduce((a, e) => a + Number(e.sets), 0)} sets` : ' · ' + esc(tpl.plan || '')}</p>${prog}
      <div class="btn-row"><button class="btn primary" data-action="go-workout">${s ? (s.done ? 'View session ✓' : 'Continue session') : 'Start session'}</button></div>`;
  }
  const last = sleepFor(t), lh = last ? sleepHours(last.bed, last.wake) : null;
  const sk = streaks();
  const wDelta = cur.weight - p.startWeight, waDelta = cur.waist - p.startWaist;
  $('#tab-dashboard').innerHTML = `
  <div class="grid g2">
    <div class="hero">
      <div class="eyebrow" id="dash-date">${esc(longDate())}</div>
      <div class="clock-big" id="dash-time">${clockHTML()}</div>
      <small style="letter-spacing:.16em;text-transform:uppercase;font-size:.6rem">${esc(c.tz)}</small>
      <div class="dayline">${pl.started && !pl.finished ? `<span><strong>Day ${pl.dayOf}</strong> of ${pl.days}</span><span>${pl.remaining} days remaining</span>` : `<span>${esc(dayLabel())}</span>`}</div>
      <div class="bar"><i style="width:${(pl.elapsed / pl.days * 100).toFixed(1)}%"></i></div>
      <div class="dayline" style="margin-top:.5rem;font-size:.58rem"><span>${fmtDate(pl.start)}</span><span>${fmtDate(pl.end)}</span></div>
    </div>
    <div class="card">
      <div class="section-head" style="margin-top:0"><h4 style="margin:0">Today's rituals</h4><button class="btn sm" data-action="go-daily">Log today</button></div>
      ${habitRows(t)}
    </div>
  </div>
  <div class="stats" style="margin:.8rem 0">
    <div class="stat"><div class="lbl">Weight</div><div class="val">${fmt(cur.weight, 1)}<small> kg</small></div><div class="sub ${wDelta <= 0 ? 'good' : 'bad'}">${signed(wDelta, 1, ' kg')} vs start · target ${p.targetWeight}</div></div>
    <div class="stat"><div class="lbl">Waist</div><div class="val">${fmt(cur.waist, 1)}<small> in</small></div><div class="sub ${waDelta <= 0 ? 'good' : 'bad'}">${signed(waDelta, 1, ' in')} vs start · target ${p.targetWaist}</div></div>
    <div class="stat"><div class="lbl">Body fat (Navy)</div><div class="val">${fmt(cur.bf, 1)}<small>%</small></div><div class="sub ${bfCategory(cur.bf).cls}">${bfCategory(cur.bf).label}</div></div>
    <div class="stat"><div class="lbl">BMI</div><div class="val">${fmt(cur.bmi, 1)}</div><div class="sub ${bmiCategory(cur.bmi).cls}">${bmiCategory(cur.bmi).label}</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><h4>Today's training</h4>${planHtml}</div>
    <div class="card"><h4>Last night's sleep</h4>${last ? `<div class="clock-big" style="font-size:2.6rem">${Math.floor(lh)}<span class="sec">h</span> ${Math.round((lh % 1) * 60)}<span class="sec">m</span></div><p>${esc(last.bed)} → ${esc(last.wake)} ${statusPill(lh >= p.sleepTarget, `${p.sleepTarget}h+`, `under ${p.sleepTarget}h`)}</p>` : `<p class="muted">Nothing logged for this morning.</p>`}<button class="btn sm" data-action="go-sleep">${last ? 'Edit' : 'Log sleep'}</button></div>
  </div>
  <div class="card"><h4>Weight vs plan</h4>${weightChart(200)}</div>
  <div class="card"><div class="section-head" style="margin-top:0"><h4 style="margin:0">60-day habit map</h4><small>All-5 streak: ${sk.all.current} (best ${sk.all.best})</small></div>${heatmap()}</div>`;
}

/* ---------- Profile ---------- */
function renderProfile() {
  if (!profileReady()) { $('#tab-profile').innerHTML = setupView(); return; }
  const p = state.profile, cur = currentBody();
  const base = composition(p.startWeight, p.startWaist);
  const tgt = composition(p.targetWeight, p.targetWaist);
  const pl = plan();
  const row = (label, b, c, t, unit, prec, lowerBetter = true) => {
    const gap = (t !== null && c !== null) ? t - c : null;
    const cls = gap === null ? '' : (Math.abs(gap) < 1e-9 ? 'good' : '');
    return `<tr><td>${label}</td><td>${fmt(b, prec)}${unit}</td><td><strong>${fmt(c, prec)}${unit}</strong></td><td>${fmt(t, prec)}${unit}</td><td class="${cls}">${gap === null ? '—' : signed(gap, prec, unit)}</td></tr>`;
  };
  const weeksLeft = Math.max(pl.remaining, 1) / 7;
  const needWk = (p.targetWeight - cur.weight) / weeksLeft;
  const needWaistWk = (p.targetWaist - cur.waist) / weeksLeft;
  const field = (k, label, step, type = 'number') => `<div><label>${label}</label><input type="${type}" ${type === 'number' ? `step="${step}" inputmode="decimal"` : ''} data-pf="${k}" value="${esc(p[k])}"></div>`;
  $('#tab-profile').innerHTML = `
  <div class="section-head"><h2>Profile</h2><small>Body fat = US Navy method (men)</small></div>
  <div class="grid g3">
    <div class="card"><h4>Start (${fmtDate(p.startDate)})</h4><div class="kv">
      <span>Weight</span><span>${fmt(base.weight, 1)} kg</span><span>Waist</span><span>${fmt(base.waist, 1)} in</span>
      <span>Body fat</span><span class="${bfCategory(base.bf).cls}">${fmt(base.bf, 1)}%</span><span>BMI</span><span>${fmt(base.bmi, 1)}</span>
      <span>Fat mass</span><span>${fmt(base.fat, 1)} kg</span><span>Lean mass</span><span>${fmt(base.lean, 1)} kg</span></div></div>
    <div class="card" style="border-color:rgba(255,106,61,.45)"><h4>Current ${cur.weightDate ? `(logged ${fmtDate(cur.weightDate)})` : '(= start until you log)'}</h4><div class="kv">
      <span>Height</span><span>${p.heightIn} in (${Math.floor(p.heightIn / 12)}'${round(p.heightIn % 12, 1)}")</span><span>Neck</span><span>${p.neckIn} in</span>
      <span>Weight</span><span>${fmt(cur.weight, 1)} kg</span><span>Waist</span><span>${fmt(cur.waist, 1)} in</span>
      <span>Body fat</span><span class="${bfCategory(cur.bf).cls}">${fmt(cur.bf, 1)}% · ${bfCategory(cur.bf).label}</span>
      <span>BMI</span><span class="${bmiCategory(cur.bmi).cls}">${fmt(cur.bmi, 1)} · ${bmiCategory(cur.bmi).label}</span>
      <span>Fat mass</span><span>${fmt(cur.fat, 1)} kg</span><span>Lean mass</span><span>${fmt(cur.lean, 1)} kg</span></div></div>
    <div class="card" style="border-color:rgba(217,214,207,.3)"><h4>Target (${fmtDate(pl.end)}, day ${pl.days})</h4><div class="kv">
      <span>Weight</span><span>${fmt(tgt.weight, 1)} kg</span><span>Waist</span><span>${fmt(tgt.waist, 1)} in</span>
      <span>Body fat</span><span class="${bfCategory(tgt.bf).cls}">${fmt(tgt.bf, 1)}% · ${bfCategory(tgt.bf).label}</span><span>BMI</span><span>${fmt(tgt.bmi, 1)}</span>
      <span>Fat mass</span><span>${fmt(tgt.fat, 1)} kg</span><span>Lean mass</span><span>${fmt(tgt.lean, 1)} kg</span></div></div>
  </div>
  <div class="card" style="margin-top:.8rem"><h3>Gap: current → target</h3>
    <div class="table-wrap"><table><thead><tr><th>Metric</th><th>Start</th><th>Current</th><th>Target</th><th>Gap</th></tr></thead><tbody>
      ${row('Weight', base.weight, cur.weight, tgt.weight, ' kg', 1)}
      ${row('Waist', base.waist, cur.waist, tgt.waist, ' in', 1)}
      ${row('Body fat', base.bf, cur.bf, tgt.bf, '%', 1)}
      ${row('BMI', base.bmi, cur.bmi, tgt.bmi, '', 1)}
      ${row('Fat mass', base.fat, cur.fat, tgt.fat, ' kg', 1)}
      ${row('Lean mass', base.lean, cur.lean, tgt.lean, ' kg', 1)}
    </tbody></table></div>
    <p class="muted" style="margin-bottom:0">Required pace for the ${pl.remaining} day${pl.remaining === 1 ? '' : 's'} left: <strong>${signed(needWk, 2, ' kg')}</strong> and <strong>${signed(needWaistWk, 2, ' in')}</strong> per week. Hitting the target means losing ~${fmt(Math.max(0, cur.fat - tgt.fat), 1)} kg fat ${tgt.lean > cur.lean ? `while gaining ~${fmt(tgt.lean - cur.lean, 1)} kg lean mass (recomp)` : ''}.</p>
  </div>
  <div class="card"><h3>How body fat is calculated</h3>
    <div class="formula">BF% = 86.010 × log10(waist − neck) − 70.041 × log10(height) + 36.76   (inches)<br>
    Now: 86.010 × log10(${cur.waist} − ${p.neckIn}) − 70.041 × log10(${p.heightIn}) + 36.76 = ${fmt(cur.bf, 2)}%<br>
    BMI = kg ÷ m² = ${fmt(cur.weight, 1)} ÷ ${fmt(p.heightIn * 0.0254, 4)}² = ${fmt(cur.bmi, 2)}</div>
    <small>Measure waist at the narrowest point above the hip bone, relaxed, same time of day. Ranges (ACE, men): athletes 6–13%, fitness 14–17%, average 18–24%, obese 25%+.</small>
  </div>
  ${profileFormHTML('Edit profile & targets')}
  ${noticeHTML()}`;
}
function saveProfileForm() {
  const p = state.profile;
  $$('[data-pf]').forEach(inp => {
    const k = inp.dataset.pf;
    if (inp.type === 'number') p[k] = num(inp.value);
    else if (k === 'name') p[k] = inp.value.slice(0, 60);
    else if (inp.value) p[k] = inp.value;
  });
  state.profile = sanitizeProfile(p);
  saveState();
  const miss = missingProfile();
  if (miss.length) toast('Still needed: ' + miss.join(', '));
  else if (!profileReady()) toast('Waist must be larger than neck');
  else toast('Profile saved');
  render();
}

function profileFormHTML(title) {
  const p = state.profile;
  const field = (k, label, step, type = 'number', ph = '') => `<div><label>${label}</label><input type="${type}" ${type === 'number' ? `step="${step}" inputmode="decimal"` : 'maxlength="60" autocomplete="off"'} data-pf="${k}" value="${esc(p[k] === null || p[k] === undefined ? '' : p[k])}" placeholder="${esc(ph)}"></div>`;
  return `<div class="card"><h3>${esc(title)}</h3>
    <div class="form">
      ${field('name', 'Name (optional)', '', 'text', 'Only shown on this device')}${field('heightIn', 'Height (in) *', 0.5, 'number', 'inches')}${field('neckIn', 'Neck (in) *', 0.25, 'number', 'inches')}
      ${field('startWeight', 'Start weight (kg) *', 0.1, 'number', 'kg')}${field('startWaist', 'Start waist (in) *', 0.25, 'number', 'above hip bone')}${field('startDate', 'Plan start date', '', 'date')}
      ${field('targetWeight', 'Target weight (kg) *', 0.1, 'number', 'kg')}${field('targetWaist', 'Target waist (in) *', 0.25, 'number', 'inches')}${field('days', 'Plan length (days)', 1)}
      ${field('proteinTarget', 'Protein target (g/day) *', 1, 'number', 'g')}${field('calTarget', 'Calorie target (kcal) *', 5, 'number', 'kcal')}${field('calTolerance', 'Calorie tolerance (±kcal)', 5)}
      ${field('restLong', 'Rest: first 2 lifts (s)', 15)}${field('restShort', 'Rest: other lifts (s)', 15)}${field('sleepTarget', 'Sleep target (h)', 0.25)}${field('stepsMin', 'Steps goal min', 500)}${field('stepsMax', 'Steps goal max', 500)}
    </div>
    <div class="btn-row" style="margin-top:.8rem"><button class="btn primary" data-action="save-profile">Save profile</button><small>* required. Current weight/waist come from your latest Daily log entry.</small></div>
  </div>`;
}
function noticeHTML() {
  return `<p class="notice">Your data stays only on this device, in this browser — nothing is uploaded. Clearing browser/site data erases it, so export a backup regularly from the Data tab.<br>Not medical advice. Get your doctor's clearance before training, especially after surgery.</p>`;
}
function setupView() {
  return `<div class="section-head"><h2>Welcome to Project K</h2></div>
  <div class="card"><h3>Get started</h3>
    <p style="font-weight:300;margin-top:0">Set up your profile below to unlock the dashboard, goals and body-composition tracking — or restore a backup file you exported earlier.</p>
    <div class="btn-row"><label class="btn">Import backup (.json)<input type="file" class="js-import" accept=".json,application/json" hidden></label><button class="btn" data-action="go-tab" data-t="workout">Go to workouts</button></div>
  </div>
  ${profileFormHTML('Your profile')}
  ${noticeHTML()}`;
}
function setupNeeded(id, what) {
  $(id).innerHTML = `<div class="empty">Set up your profile to see ${what}.<br><br><button class="btn primary" data-action="go-tab" data-t="profile">Set up profile</button></div>`;
}

/* ---------- Goals ---------- */
function renderGoals() {
  if (!profileReady()) return setupNeeded('#tab-goals', 'goals, checkpoints and streaks');
  const p = state.profile, pl = plan(), cur = currentBody(), t = todayStr();
  const base = composition(p.startWeight, p.startWaist), tgt = composition(p.targetWeight, p.targetWaist);
  const prog = (s, c, g) => (s === g ? 0 : (s - c) / (s - g) * 100);
  // checkpoints every 7 days + final day
  const cps = []; for (let i = 0; i < pl.days; i += 7) cps.push(i); if (cps[cps.length - 1] !== pl.days - 1) cps.push(pl.days - 1);
  const rows = cps.map((i, n) => {
    const ds = addDays(pl.start, i);
    const ew = expectedAt(i, p.startWeight, p.targetWeight), ewa = expectedAt(i, p.startWaist, p.targetWaist);
    const aw = avgAround('weight', ds), awa = avgAround('waist', ds);
    const future = ds > t;
    let status = '<span class="pill">Upcoming</span>';
    if (!future || aw !== null) {
      if (aw === null && awa === null) status = '<span class="pill warn">No data</span>';
      else {
        const okW = aw === null || aw <= ew + 0.3, okWa = awa === null || awa <= ewa + 0.25;
        status = okW && okWa ? '<span class="pill good">On track</span>' : '<span class="pill bad">Behind</span>';
      }
    }
    return `<tr><td>${i === pl.days - 1 ? `Day ${pl.days}` : `Wk ${n}`}</td><td>${fmtDate(ds, true)}</td><td>${fmt(ew, 1)}</td><td>${fmt(aw, 1)}</td><td>${aw === null ? '—' : signed(aw - ew, 1)}</td><td>${fmt(ewa, 1)}</td><td>${fmt(awa, 1)}</td><td>${fmt(navyBF(awa, p.neckIn, p.heightIn), 1)}</td><td>${status}</td></tr>`;
  }).join('');
  const sk = streaks();
  // adherence over elapsed days
  const lastIdx = Math.min(pl.idx, pl.days - 1);
  const adh = {}; HABITS.forEach(h => adh[h.key] = { hit: 0, n: 0 });
  for (let i = 0; i <= lastIdx; i++) { const st = habitStatus(addDays(pl.start, i)); HABITS.forEach(h => { if (st[h.key] !== null) { adh[h.key].n++; if (st[h.key]) adh[h.key].hit++; } }); }
  const habitTargets = { protein: `≥ ${p.proteinTarget} g/day`, calories: `${p.calTarget} ± ${p.calTolerance} kcal`, workout: '4 lifts + 2 conditioning / week (Sun rest counts)', sleep: `≥ ${p.sleepTarget} h/night`, steps: `${p.stepsMin.toLocaleString()}–${p.stepsMax.toLocaleString()} / day` };
  $('#tab-goals').innerHTML = `
  <div class="section-head"><h2>Goal tracker</h2><span class="pill">${fmtDate(pl.start)} → ${fmtDate(pl.end)} ${parseYmd(pl.end).getFullYear()}</span></div>
  <div class="stats" style="margin-bottom:.8rem">
    <div class="stat"><div class="lbl">Days elapsed</div><div class="val">${pl.elapsed}</div><div class="sub">of ${pl.days}</div></div>
    <div class="stat"><div class="lbl">Days remaining</div><div class="val">${pl.remaining}</div><div class="sub">ends ${fmtDate(pl.end, true)}</div></div>
    <div class="stat"><div class="lbl">Weight to go</div><div class="val">${fmt(Math.max(0, cur.weight - p.targetWeight), 1)}<small> kg</small></div><div class="sub">expected today ${fmt(expectedAt(pl.idx, p.startWeight, p.targetWeight), 1)} kg</div></div>
    <div class="stat"><div class="lbl">Waist to go</div><div class="val">${fmt(Math.max(0, cur.waist - p.targetWaist), 1)}<small> in</small></div><div class="sub">expected today ${fmt(expectedAt(pl.idx, p.startWaist, p.targetWaist), 1)} in</div></div>
  </div>
  <div class="card"><h3>Progress toward targets</h3>
    ${bar('Time', `${pl.elapsed}/${pl.days} days`, pl.elapsed / pl.days * 100)}
    ${bar(`Weight ${p.startWeight} → ${p.targetWeight} kg`, `${fmt(cur.weight, 1)} kg · ${fmt(pct(prog(p.startWeight, cur.weight, p.targetWeight)), 0)}%`, prog(p.startWeight, cur.weight, p.targetWeight))}
    ${bar(`Waist ${p.startWaist} → ${p.targetWaist} in`, `${fmt(cur.waist, 1)} in · ${fmt(pct(prog(p.startWaist, cur.waist, p.targetWaist)), 0)}%`, prog(p.startWaist, cur.waist, p.targetWaist))}
    ${bar(`Body fat ${fmt(base.bf, 1)} → ${fmt(tgt.bf, 1)}%`, `${fmt(cur.bf, 1)}% · ${fmt(pct(prog(base.bf, cur.bf, tgt.bf)), 0)}%`, prog(base.bf, cur.bf, tgt.bf))}
  </div>
  <div class="card"><h3>Weekly checkpoints</h3><small>Expected = straight-line path from start to target. Actual = average of entries within ±3 days of the checkpoint (weigh in every morning for best results).</small>
    <div class="table-wrap"><table><thead><tr><th>Check</th><th>Date</th><th>Exp kg</th><th>Actual kg</th><th>Δ</th><th>Exp waist</th><th>Actual waist</th><th>BF%</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>Today · ${fmtDate(t, true)}</h3>${habitRows(t)}</div>
    <div class="card"><h3>Daily habit goals & streaks</h3><div class="table-wrap"><table><thead><tr><th>Habit</th><th>Goal</th><th>Streak</th><th>Best</th><th>Hit rate</th></tr></thead><tbody>
      ${HABITS.map(h => `<tr><td>${h.label}</td><td>${habitTargets[h.key]}</td><td><strong>${sk[h.key].current}</strong></td><td>${sk[h.key].best}</td><td>${adh[h.key].n ? Math.round(adh[h.key].hit / adh[h.key].n * 100) + '%' : '—'} <small>(${adh[h.key].hit}/${adh[h.key].n})</small></td></tr>`).join('')}
      <tr><td><strong>All 5</strong></td><td>every habit hit</td><td><strong>${sk.all.current}</strong></td><td>${sk.all.best}</td><td></td></tr>
    </tbody></table></div><small>Streaks don't break until a day is over — today counts once you hit it.</small></div>
  </div>
  <div class="card"><h3>60-day habit map</h3>${heatmap()}</div>`;
}
