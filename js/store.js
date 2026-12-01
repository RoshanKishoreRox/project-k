/* Project K — data model + localStorage persistence */
'use strict';
const STORE_KEY = 'projectk.v1';
const LEGACY_KEYS = ['recomp60.v1']; // migrated automatically on first load
const SCHEMA_VERSION = 2;

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

// kind: 'weight' (kg on bar/stack), 'assist' (assistance kg, lower is better), 'bw' (bodyweight, track reps)
function ex(name, sets, repMin, repMax, start, kind, note) {
  return { id: uid(), name, sets, repMin, repMax, start, kind: kind || 'weight', note: note || '' };
}

function defaultTemplates() {
  return [
    { id: 'upperA', name: 'Upper A', dow: 1, type: 'lift', focus: 'Strength', exercises: [
      ex('Bench press', 4, 6, 8, null),
      ex('Barbell row', 4, 6, 8, null),
      ex('Overhead press', 3, 8, 10, null),
      ex('Lat pulldown', 3, 10, 12, null),
      ex('DB bicep curl', 2, 12, 12, null, 'weight', 'kg per hand'),
      ex('Triceps pushdown', 2, 12, 12, null)
    ]},
    { id: 'lowerA', name: 'Lower A', dow: 2, type: 'lift', focus: 'Strength', exercises: [
      ex('Back squat', 4, 6, 8, null),
      ex('Romanian deadlift', 3, 8, 10, null),
      ex('Leg press', 3, 10, 12, null),
      ex('Leg curl', 3, 12, 12, null),
      ex('Calf raise', 3, 15, 15, null)
    ]},
    { id: 'condWed', name: 'Conditioning (Wed)', dow: 3, type: 'cardio', targetMin: 50,
      plan: '30–40 min brisk incline walk or easy cycling + 10 min core', exercises: [] },
    { id: 'upperB', name: 'Upper B', dow: 4, type: 'lift', focus: 'Volume', exercises: [
      ex('Incline DB press', 4, 8, 12, null, 'weight', 'kg per hand'),
      ex('Pull-ups (assisted)', 4, 6, 10, null, 'assist', 'assist kg — lower = stronger'),
      ex('Seated cable row', 3, 10, 12, null),
      ex('DB lateral raise', 3, 15, 15, null, 'weight', 'kg per hand'),
      ex('Face pull', 3, 15, 15, null),
      ex('DB bicep curl', 2, 12, 12, null, 'weight', 'kg per hand')
    ]},
    { id: 'lowerB', name: 'Lower B', dow: 5, type: 'lift', focus: 'Volume', exercises: [
      ex('Deadlift', 3, 5, 5, null),
      ex('Bulgarian split squat', 3, 8, 10, null, 'weight', 'kg per hand, reps per leg'),
      ex('Hip thrust', 3, 10, 10, null),
      ex('Leg press', 2, 12, 15, null),
      ex('Leg extension', 3, 12, 15, null),
      ex('Hanging knee raise', 3, 12, 12, null, 'bw')
    ]},
    { id: 'condSat', name: 'Conditioning (Sat)', dow: 6, type: 'cardio', targetMin: 40,
      plan: '20 min intervals (30 s hard / 90 s easy, bike or rower) + 20 min walk', exercises: [] },
    { id: 'rest', name: 'Rest (Sun)', dow: 0, type: 'rest', plan: 'Rest day + easy walk', exercises: [] }
  ];
}

function defaultProfile() {
  // Neutral first-run profile: no personal data ships with the app. Fill it in on first launch or import a backup.
  return {
    name: '',
    heightIn: null, neckIn: null,
    startWeight: null, startWaist: null,
    targetWeight: null, targetWaist: null,
    startDate: localYmd(new Date()), days: 60,
    proteinTarget: null, calTarget: null, calTolerance: 150,
    sleepTarget: 8, stepsMin: 8000, stepsMax: 10000,
    maintenance: null,
    restLong: 150, restShort: 90, // seconds: first two lifts / everything else
    welcomeQuote: true // line shown once each time the app opens
  };
}
function localYmd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const REQUIRED_PROFILE = [['heightIn', 'Height'], ['neckIn', 'Neck'], ['startWeight', 'Start weight'], ['startWaist', 'Start waist'], ['targetWeight', 'Target weight'], ['targetWaist', 'Target waist'], ['proteinTarget', 'Protein target'], ['calTarget', 'Calorie target']];
function missingProfile(p) { p = p || state.profile; return REQUIRED_PROFILE.filter(([k]) => !(typeof p[k] === 'number' && p[k] > 0)).map(x => x[1]); }
function profileReady(p) { return missingProfile(p).length === 0 && (p || state.profile).startWaist > (p || state.profile).neckIn; }

function defaultState() {
  return {
    version: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    profile: defaultProfile(),
    templates: defaultTemplates(),
    sessions: [],   // {id,date,templateId,templateName,type,exercises:[{name,kind,repMin,repMax,note,exNote,sets:[{w,r,rpe,done}]}],cardio,notes,done,createdAt,startedAt,finishedAt}
    daily: {},      // 'YYYY-MM-DD' -> {weight,waist,calories,protein,steps,workout,notes}
    sleep: []       // {id,date(wake-up date),bed:'HH:MM',wake:'HH:MM',quality,notes,hours}
  };
}

/* ---------- validation / sanitising (used for localStorage loads AND file imports) ---------- */
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const BAD_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
function safeParse(text) {
  if (typeof text !== 'string') throw new Error('Not text');
  if (text.length > MAX_IMPORT_BYTES) throw new Error('File is larger than 5 MB');
  return JSON.parse(text, (k, v) => { if (BAD_KEYS.has(k)) throw new Error(`Unsafe key "${k}" in file`); return v; });
}
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const sStr = (v, max) => (typeof v === 'string' ? v : (typeof v === 'number' && isFinite(v) ? String(v) : '')).slice(0, max || 500);
function sNum(v, lo, hi) {
  if (v === '' || v === null || v === undefined || typeof v === 'boolean') return null;
  const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
  return isFinite(n) && n >= lo && n <= hi ? n : null;
}
const sNumB = (v, lo, hi) => { const n = sNum(v, lo, hi); return n === null ? '' : n; };
const sInt = (v, lo, hi, d) => { const n = sNum(v, lo, hi); return n === null ? d : Math.round(n); };
const sDate = (v, d) => (typeof v === 'string' && DATE_RE.test(v) ? v : d);
const sTime = v => (typeof v === 'string' && TIME_RE.test(v) ? v : null);
const sId = v => (typeof v === 'string' && ID_RE.test(v) ? v : uid());
const sIso = v => (typeof v === 'string' && v.length <= 40 && !isNaN(Date.parse(v)) ? v : null);
const sEnum = (v, list, d) => (list.includes(v) ? v : d);
const sBool = (v, d) => (v === true || v === false ? v : d);
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);

function sanitizeProfile(raw) {
  const d = defaultProfile(), p = isObj(raw) ? raw : {};
  const N = (k, lo, hi) => { const n = sNum(p[k], lo, hi); return n === null ? d[k] : n; };
  return {
    name: sStr(p.name, 60),
    heightIn: N('heightIn', 36, 100), neckIn: N('neckIn', 8, 30),
    startWeight: N('startWeight', 25, 400), startWaist: N('startWaist', 15, 80),
    targetWeight: N('targetWeight', 25, 400), targetWaist: N('targetWaist', 15, 80),
    startDate: sDate(p.startDate, d.startDate), days: sInt(p.days, 7, 366, 60),
    proteinTarget: N('proteinTarget', 1, 600), calTarget: N('calTarget', 500, 10000), calTolerance: N('calTolerance', 0, 2000),
    sleepTarget: N('sleepTarget', 1, 14), stepsMin: N('stepsMin', 0, 100000), stepsMax: N('stepsMax', 0, 100000),
    maintenance: N('maintenance', 500, 10000), restLong: N('restLong', 10, 900), restShort: N('restShort', 10, 900),
    welcomeQuote: sBool(p.welcomeQuote, d.welcomeQuote)
  };
}
function sanitizeExerciseDef(e) {
  e = isObj(e) ? e : {};
  const repMin = sInt(e.repMin, 1, 100, 8);
  return { id: sId(e.id), name: sStr(e.name, 80) || 'Exercise', sets: sInt(e.sets, 1, 20, 3), repMin, repMax: Math.max(repMin, sInt(e.repMax, 1, 100, repMin)),
    start: sNum(e.start, 0, 1000), kind: sEnum(e.kind, ['weight', 'assist', 'bw'], 'weight'), note: sStr(e.note, 120) };
}
function sanitizeTemplate(t) {
  t = isObj(t) ? t : {};
  return { id: sId(t.id), name: sStr(t.name, 60) || 'Day', dow: sInt(t.dow, 0, 6, 1), type: sEnum(t.type, ['lift', 'cardio', 'rest'], 'lift'),
    focus: sStr(t.focus, 40), plan: sStr(t.plan, 200), targetMin: sNumB(t.targetMin, 0, 600), exercises: arr(t.exercises, 40).map(sanitizeExerciseDef) };
}
function sanitizeSession(s) {
  if (!isObj(s)) return null;
  const date = sDate(s.date, null); if (!date) return null;
  const type = sEnum(s.type, ['lift', 'cardio', 'rest'], 'lift');
  const c = isObj(s.cardio) ? s.cardio : null;
  return {
    id: sId(s.id), date, templateId: typeof s.templateId === 'string' && ID_RE.test(s.templateId) ? s.templateId : '', templateName: sStr(s.templateName, 60) || 'Session', type,
    exercises: arr(s.exercises, 40).filter(isObj).map(e => { const def = sanitizeExerciseDef(e); return { name: def.name, kind: def.kind, repMin: def.repMin, repMax: def.repMax, start: def.start, note: def.note, exNote: sStr(e.exNote, 300),
      sets: arr(e.sets, 50).filter(isObj).map(st => ({ w: sNumB(st.w, 0, 1000), r: sNumB(st.r, 0, 1000), rpe: sNumB(st.rpe, 0, 10), done: st.done === true })) }; }),
    cardio: c ? { minutes: sNumB(c.minutes, 0, 1440), activity: sStr(c.activity, 60), notes: sStr(c.notes, 1000), target: sNumB(c.target, 0, 600), core: sNumB(c.core, 0, 600), hr: sNumB(c.hr, 0, 250), intervals: sNumB(c.intervals, 0, 500), km: sNumB(c.km, 0, 500) } : (type === 'cardio' ? { minutes: '', activity: '', notes: '' } : null),
    notes: sStr(s.notes, 2000), done: s.done === true, createdAt: sIso(s.createdAt), startedAt: sIso(s.startedAt) || sIso(s.createdAt), finishedAt: sIso(s.finishedAt)
  };
}
function sanitizeDaily(raw) {
  const out = {}; if (!isObj(raw)) return out;
  Object.keys(raw).slice(0, 5000).forEach(k => {
    if (!DATE_RE.test(k) || !isObj(raw[k])) return;
    const e = raw[k], o = {
      weight: sNum(e.weight, 0, 700), waist: sNum(e.waist, 0, 120), calories: sNum(e.calories, 0, 20000), protein: sNum(e.protein, 0, 2000), steps: sNum(e.steps, 0, 200000),
      workout: e.workout === true, notes: sStr(e.notes, 1000) };
    Object.keys(o).forEach(f => { if (o[f] === null || o[f] === '') delete o[f]; });
    out[k] = o;
  });
  return out;
}
function sanitizeSleep(e) {
  if (!isObj(e)) return null;
  const date = sDate(e.date, null), bed = sTime(e.bed), wake = sTime(e.wake);
  if (!date || !bed || !wake) return null;
  return { id: sId(e.id), date, bed, wake, quality: sNum(e.quality, 1, 5) === null ? null : Math.round(e.quality), notes: sStr(e.notes, 500), hours: sNum(e.hours, 0, 24) };
}
function sanitizeState(raw) {
  if (!isObj(raw)) throw new Error('Not a JSON object');
  const v = sInt(raw.version, 1, 99, 1);
  const s = {
    version: SCHEMA_VERSION, createdAt: sIso(raw.createdAt) || new Date().toISOString(),
    profile: sanitizeProfile(raw.profile),
    templates: arr(raw.templates, 30).map(sanitizeTemplate),
    sessions: arr(raw.sessions, 5000).map(sanitizeSession).filter(Boolean),
    daily: sanitizeDaily(raw.daily),
    sleep: []
  };
  const seen = new Set();
  arr(raw.sleep, 5000).map(sanitizeSleep).filter(Boolean).forEach(e => { if (!seen.has(e.date)) { seen.add(e.date); s.sleep.push(e); } });
  if (!s.templates.length) s.templates = defaultTemplates();
  // v1 -> v2: a set only counts once it is marked done; keep old sets that had reps
  if (v < 2 && Array.isArray(raw.sessions)) raw.sessions.forEach((x, i) => { const cs = s.sessions[i]; if (!cs || !isObj(x)) return; cs.exercises.forEach((e, ei) => e.sets.forEach((st, si) => { const r = (((x.exercises || [])[ei] || {}).sets || [])[si]; if (r && Number(r.r) > 0) st.done = true; })); });
  return s;
}

function loadState() {
  try {
    let raw = localStorage.getItem(STORE_KEY);
    if (!raw) for (const k of LEGACY_KEYS) { raw = localStorage.getItem(k); if (raw) break; }
    if (raw) return sanitizeState(safeParse(raw));
  } catch (e) { console.warn('Could not load saved data', e); }
  return defaultState();
}

let state = loadState();

function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); return true; }
  catch (e) { console.error(e); alert('Could not save — storage may be full or blocked.'); return false; }
}

function validateImport(obj) {
  if (!isObj(obj)) throw new Error('Not a JSON object');
  if (!isObj(obj.profile) || !Array.isArray(obj.templates)) throw new Error('Missing profile/templates — is this a Project K backup?');
  return sanitizeState(obj);
}
