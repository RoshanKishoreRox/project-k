/* Project K — calculations: dates, body composition, habits, streaks, lifting analytics */
'use strict';
const DAY_MS = 86400000;
const pad2 = n => String(n).padStart(2, '0');
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function parseYmd(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
function todayStr() { return ymd(new Date()); }
function dayNum(s) { const d = parseYmd(s); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS); }
function fromDayNum(n) { const d = new Date(n * DAY_MS); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
function addDays(s, n) { return ymd(fromDayNum(dayNum(s) + n)); }
function fmtDate(s, withDow) { const d = parseYmd(s); return (withDow ? DOW[d.getDay()] + ' ' : '') + MONTHS[d.getMonth()] + ' ' + d.getDate(); }
function fmtDayNum(n) { const d = fromDayNum(n); return MONTHS[d.getMonth()] + ' ' + d.getDate(); }
function dowOf(s) { return parseYmd(s).getDay(); }

function num(v) { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return isFinite(n) ? n : null; }
function round(v, p = 1) { if (v === null || v === undefined || !isFinite(v)) return null; const f = Math.pow(10, p); return Math.round(v * f) / f; }
function fmt(v, p = 1, unit = '') { const r = round(v, p); return r === null ? '—' : r.toLocaleString(undefined, { maximumFractionDigits: p }) + unit; }
function avg(arr) { const a = arr.filter(x => x !== null && x !== undefined && isFinite(x)); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; }
function stdev(arr) { const a = arr.filter(x => x !== null && isFinite(x)); if (a.length < 2) return null; const m = avg(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); }
function roundTo(v, step) { return Math.round(v / step) * step; }

/* ---------- plan window ---------- */
function plan() {
  const p = state.profile;
  const start = p.startDate, days = Math.max(1, Number(p.days) || 60);
  const end = addDays(start, days - 1);
  const t = todayStr();
  const idx = dayNum(t) - dayNum(start); // 0-based
  const dayOf = Math.min(Math.max(idx + 1, 0), days);
  return { start, end, days, idx, dayOf, started: idx >= 0, finished: idx >= days,
    elapsed: Math.min(Math.max(idx + 1, 0), days), remaining: Math.max(days - Math.max(idx + 1, 0), 0) };
}

/* ---------- body composition ---------- */
function navyBF(waist, neck, height) {
  if (!(waist > neck) || !(height > 0)) return null;
  return 86.010 * Math.log10(waist - neck) - 70.041 * Math.log10(height) + 36.76;
}
function bmi(kg, heightIn) { const m = heightIn * 0.0254; return kg && m ? kg / (m * m) : null; }
function bfCategory(bf) {
  if (bf === null) return { label: '—', cls: '' };
  if (bf < 6) return { label: 'Essential fat', cls: 'warn' };
  if (bf < 14) return { label: 'Athletic', cls: 'good' };
  if (bf < 18) return { label: 'Fitness', cls: 'good' };
  if (bf < 25) return { label: 'Average', cls: 'warn' };
  return { label: 'Obese range', cls: 'bad' };
}
function bmiCategory(b) {
  if (b === null) return { label: '—', cls: '' };
  if (b < 18.5) return { label: 'Underweight', cls: 'warn' };
  if (b < 25) return { label: 'Normal', cls: 'good' };
  if (b < 30) return { label: 'Overweight', cls: 'warn' };
  return { label: 'Obese', cls: 'bad' };
}
function composition(weight, waist) {
  const p = state.profile;
  const bf = navyBF(waist, p.neckIn, p.heightIn);
  const fat = bf !== null && weight ? weight * bf / 100 : null;
  return { weight, waist, bf, bmi: bmi(weight, p.heightIn), fat, lean: fat !== null ? weight - fat : null };
}

/* ---------- daily log helpers ---------- */
function dailyEntries() { return Object.keys(state.daily).sort().map(d => Object.assign({ date: d }, state.daily[d])); }
function latestValue(field, upTo) {
  const keys = Object.keys(state.daily).sort().reverse();
  for (const k of keys) { if (upTo && k > upTo) continue; const v = num(state.daily[k][field]); if (v !== null) return { date: k, value: v }; }
  return null;
}
function currentBody() {
  const p = state.profile;
  const w = latestValue('weight'), wa = latestValue('waist');
  return Object.assign(composition(w ? w.value : p.startWeight, wa ? wa.value : p.startWaist),
    { weightDate: w ? w.date : null, waistDate: wa ? wa.date : null });
}
function avgAround(field, dateStr, half = 3) {
  const lo = addDays(dateStr, -half), hi = addDays(dateStr, half);
  return avg(Object.keys(state.daily).filter(k => k >= lo && k <= hi).map(k => num(state.daily[k][field])));
}
function expectedAt(idx, startV, targetV) { const p = plan(); return startV + (targetV - startV) * Math.min(Math.max(idx, 0), p.days - 1) / Math.max(p.days - 1, 1); }

/* ---------- sleep ---------- */
function toMin(hhmm) { if (!hhmm) return null; const [h, m] = hhmm.split(':').map(Number); return h * 60 + (m || 0); }
function sleepHours(bed, wake) {
  const b = toMin(bed), w = toMin(wake); if (b === null || w === null) return null;
  let diff = w - b; if (diff <= 0) diff += 1440; // crossed midnight
  return diff / 60;
}
function minToHHMM(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }
// bedtimes: shift early-morning times (< 12:00) by +24h so 23:30 and 00:30 average properly
function bedMinNorm(bed) { const m = toMin(bed); return m === null ? null : (m < 720 ? m + 1440 : m); }
function sleepFor(dateStr) { return state.sleep.find(s => s.date === dateStr) || null; }
function sleepSorted() { return state.sleep.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); }

/* ---------- workouts ---------- */
function templateById(id) { return state.templates.find(t => t.id === id) || null; }
function templateForDate(dateStr) { const d = dowOf(dateStr); return state.templates.find(t => t.dow === d) || null; }
function sessionsOn(dateStr) { return state.sessions.filter(s => s.date === dateStr); }
function setValid(st) { return !!st && st.done === true && num(st.r) !== null && num(st.r) > 0; }
function e1rm(w, r) { w = num(w); r = num(r); if (!w || !r) return null; return r === 1 ? w : w * (1 + r / 30); }
function exKey(name) { return String(name || '').trim().toLowerCase(); }
function sessionOrder(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || '') < (b.createdAt || '') ? -1 : 1; }

function exerciseSummary(exr) {
  const sets = (exr.sets || []).filter(setValid);
  if (!sets.length) return null;
  const kind = exr.kind || 'weight';
  let top = null, best1rm = null, volume = 0, totalReps = 0, bestReps = 0;
  sets.forEach(st => {
    const w = num(st.w) || 0, r = num(st.r);
    totalReps += r; bestReps = Math.max(bestReps, r);
    if (kind === 'weight') {
      volume += w * r;
      if (top === null || w > top) top = w;
      const e = e1rm(w, r); if (e !== null && (best1rm === null || e > best1rm)) best1rm = e;
    } else if (kind === 'assist') {
      if (top === null || w < top) top = w; // least assistance
    }
  });
  const allTop = (exr.sets || []).length > 0 && (exr.sets || []).every(st => setValid(st) && num(st.r) >= exr.repMax);
  const anyBelow = sets.some(st => num(st.r) < exr.repMin);
  return { top, e1rm: best1rm, volume, totalReps, bestReps, sets: sets.length, allTop, anyBelow };
}

// Every logged occurrence of an exercise (by name), oldest first
function exerciseHistory(name, excludeSessionId) {
  const key = exKey(name), out = [];
  state.sessions.slice().sort(sessionOrder).forEach(s => {
    if (s.id === excludeSessionId) return;
    (s.exercises || []).forEach(exr => {
      if (exKey(exr.name) !== key) return;
      const sum = exerciseSummary(exr);
      if (sum) out.push({ session: s, date: s.date, ex: exr, sum });
    });
  });
  return out;
}
function allExerciseNames() {
  const set = new Map();
  state.templates.forEach(t => t.exercises.forEach(e => set.set(exKey(e.name), e.name)));
  state.sessions.forEach(s => (s.exercises || []).forEach(e => set.set(exKey(e.name), e.name)));
  return Array.from(set.values()).sort((a, b) => a.localeCompare(b));
}
function previousOccurrence(name, session) {
  const hist = exerciseHistory(name, session && session.id).filter(h => !session || h.date <= session.date);
  return hist.length ? hist[hist.length - 1] : null;
}
function bestsBefore(name, session) {
  const hist = exerciseHistory(name, session && session.id).filter(h => !session || h.date <= session.date);
  let top = null, e = null, reps = 0;
  hist.forEach(h => {
    const k = h.ex.kind || 'weight';
    if (h.sum.top !== null) top = top === null ? h.sum.top : (k === 'assist' ? Math.min(top, h.sum.top) : Math.max(top, h.sum.top));
    if (h.sum.e1rm !== null) e = e === null ? h.sum.e1rm : Math.max(e, h.sum.e1rm);
    reps = Math.max(reps, h.sum.bestReps);
  });
  return { top, e1rm: e, reps, count: hist.length };
}
// Is this set a PR versus all earlier sessions?
function setPR(exr, st, session) {
  if (!setValid(st)) return null;
  const b = bestsBefore(exr.name, session);
  if (!b.count) return null;
  const kind = exr.kind || 'weight', w = num(st.w) || 0, r = num(st.r);
  if (kind === 'weight') {
    if (b.top !== null && w > b.top) return 'Weight PR';
    const e = e1rm(w, r); if (e !== null && b.e1rm !== null && e > b.e1rm + 0.01) return 'e1RM PR';
  } else if (kind === 'assist') {
    if (b.top !== null && w < b.top && r >= exr.repMin) return 'Less assist PR';
  } else if (r > b.reps) return 'Rep PR';
  return null;
}

// Progression advice + suggested working weight for next session
function progression(exT, session) {
  const kind = exT.kind || 'weight';
  const hist = exerciseHistory(exT.name, session && session.id).filter(h => !session || h.date <= session.date);
  const start = num(exT.start);
  if (!hist.length) return { weight: start === null ? '' : start, cls: '', text: kind === 'bw' ? `First session — aim for ${exT.repMin}–${exT.repMax} reps.` : start === null ? `First session — pick a weight where the last rep is hard with 1–2 reps left, then log it.` : `First session — start at ${fmt(start, 1)} kg${kind === 'assist' ? ' assist' : ''}, calibrate so the last rep is hard with 1–2 left.` };
  const last = hist[hist.length - 1];
  const rmin = exT.repMin, rmax = exT.repMax;
  const lastW = last.sum.top !== null ? last.sum.top : (start || 0);
  const sum = exerciseSummary(Object.assign({}, last.ex, { repMin: rmin, repMax: rmax }));
  if (kind === 'bw') {
    if (sum.allTop) return { weight: 0, cls: 'up', text: `Hit ${rmax} reps on every set last time → add 2 reps per set or hold a light dumbbell.` };
    return { weight: 0, cls: '', text: `Last best ${sum.bestReps} reps — keep adding reps until all sets hit ${rmax}.` };
  }
  if (sum.allTop) {
    const nw = kind === 'assist' ? Math.max(0, lastW - 2.5) : lastW + 2.5;
    return { weight: nw, cls: 'up', text: kind === 'assist'
      ? `Top of range (${rmax}) on all sets last time → drop assist to ${fmt(nw, 1)} kg.`
      : `Top of range (${rmax}) on all sets last time → go up to ${fmt(nw, 1)} kg (+2.5).` };
  }
  const prev2 = hist.length >= 2 ? hist[hist.length - 2] : null;
  const prevBelow = prev2 && exerciseSummary(Object.assign({}, prev2.ex, { repMin: rmin, repMax: rmax })).anyBelow;
  if (sum.anyBelow && prevBelow) {
    const nw = kind === 'assist' ? lastW + 2.5 : Math.max(0, roundTo(lastW * 0.9, 1.25));
    return { weight: nw, cls: 'down', text: `Missed the bottom of the range (${rmin}) two sessions in a row → reset to ${fmt(nw, 2)} kg and build back up.` };
  }
  if (sum.anyBelow) return { weight: lastW, cls: 'down', text: `Some sets under ${rmin} reps last time — stay at ${fmt(lastW, 1)} kg and own the range.` };
  return { weight: lastW, cls: '', text: `Stay at ${fmt(lastW, 1)} kg and add reps until every set hits ${rmax}.` };
}

/* ---------- habits & streaks ---------- */
const HABITS = [
  { key: 'protein', label: 'Protein', icon: '' },
  { key: 'calories', label: 'Calories', icon: '' },
  { key: 'workout', label: 'Workout', icon: '' },
  { key: 'sleep', label: 'Sleep', icon: '' },
  { key: 'steps', label: 'Steps', icon: '' }
];
function workoutDone(dateStr) {
  const d = state.daily[dateStr];
  if (d && d.workout) return true;
  return sessionsOn(dateStr).some(s => s.done);
}
// returns true / false / null (no data)
function habitStatus(dateStr) {
  const p = state.profile, d = state.daily[dateStr] || {};
  const prot = num(d.protein), cal = num(d.calories), steps = num(d.steps);
  const sl = sleepFor(dateStr), sh = sl ? sleepHours(sl.bed, sl.wake) : null;
  const tpl = templateForDate(dateStr);
  let wk = workoutDone(dateStr) ? true : null;
  if (wk === null && tpl && tpl.type === 'rest') wk = true;
  if (wk === null && dateStr < todayStr()) wk = false;
  return {
    protein: prot === null ? null : prot >= p.proteinTarget,
    calories: cal === null ? null : Math.abs(cal - p.calTarget) <= p.calTolerance,
    workout: wk,
    sleep: sh === null ? null : sh >= p.sleepTarget - 1e-9,
    steps: steps === null ? null : steps >= p.stepsMin
  };
}
function streaks() {
  const pl = plan(), out = {};
  const t = todayStr();
  const lastIdx = Math.min(pl.idx, pl.days - 1);
  HABITS.concat([{ key: 'all' }]).forEach(h => {
    let best = 0, run = 0, current = 0;
    for (let i = 0; i <= lastIdx; i++) {
      const ds = addDays(pl.start, i), st = habitStatus(ds);
      const v = h.key === 'all' ? HABITS.every(x => st[x.key] === true) : st[h.key] === true;
      run = v ? run + 1 : 0; best = Math.max(best, run);
    }
    // current: count back from today; if today not yet hit, start from yesterday
    let i = lastIdx;
    const hitOn = ds => { const st = habitStatus(ds); return h.key === 'all' ? HABITS.every(x => st[x.key] === true) : st[h.key] === true; };
    if (i >= 0 && addDays(pl.start, i) === t && !hitOn(t)) i--;
    while (i >= 0 && hitOn(addDays(pl.start, i))) { current++; i--; }
    out[h.key] = { current, best };
  });
  return out;
}
