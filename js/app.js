/* Project K — app shell: navigation, event wiring, init */
'use strict';
const RENDERERS = { dashboard: renderDashboard, profile: renderProfile, goals: renderGoals, workout: renderWorkout, sleep: renderSleep, daily: renderDaily, data: renderData };

function render() {
  try { RENDERERS[ui.tab](); }
  catch (e) { console.error(e); $('#tab-' + ui.tab).innerHTML = `<div class="empty">Something went wrong rendering this view: ${esc(e.message)}</div>`; }
  const pl = plan(); const sub = $('#hdr-sub'); if (sub) sub.textContent = dayLabel();
}
function showTab(tab) {
  if (!RENDERERS[tab]) tab = 'dashboard';
  ui.tab = tab;
  $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $$('.tab').forEach(s => s.classList.toggle('active', s.id === 'tab-' + tab));
  if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
  render(); window.scrollTo(0, 0);
}

function onClick(ev) {
  const tabBtn = ev.target.closest('#tabs button'); if (tabBtn) { showTab(tabBtn.dataset.tab); return; }
  const stp = ev.target.closest('[data-stp]'); if (stp) { stepperClick(stp); return; }
  const el = ev.target.closest('[data-action]'); if (!el) return;
  const a = el.dataset.action;
  switch (a) {
    case 'go-workout': ui.wkView = 'log'; ui.wkDate = todayStr(); ui.wkSessionId = null; showTab('workout'); if (!sessionsOn(todayStr()).length) { const t = templateForDate(todayStr()); if (t && t.type !== 'rest') { const s = newSession(todayStr(), t); ui.wkSessionId = s.id; renderWorkout(); } } return;
    case 'rest-adj': if (ui.restEnd) { ui.restEnd += Number(el.dataset.s) * 1000; ui.restTotal = Math.max(1, ui.restTotal + Number(el.dataset.s)); ui.restOverAt = null; tickWorkoutTimers(); } return;
    case 'rest-skip': ui.restEnd = null; tickWorkoutTimers(); return;
    case 'go-tab': showTab(el.dataset.t); return;
    case 'go-daily': ui.dailyDate = todayStr(); showTab('daily'); return;
    case 'go-sleep': ui.sleepDate = todayStr(); showTab('sleep'); return;
    case 'save-profile': saveProfileForm(); return;
    case 'sleep-save': saveSleep(); return;
    case 'sleep-range': ui.sleepRange = +el.dataset.n; renderSleep(); return;
    case 'sleep-edit': ui.sleepDate = el.dataset.d; renderSleep(); window.scrollTo(0, 0); return;
    case 'sleep-del': if (confirm('Delete this night?')) { state.sleep = state.sleep.filter(s => s.date !== el.dataset.d); saveState(); renderSleep(); } return;
    case 'daily-save': saveDaily(); return;
    case 'daily-edit': ui.dailyDate = el.dataset.d; renderDaily(); window.scrollTo(0, 0); return;
    case 'daily-del': if (confirm('Delete this day\'s entry?')) { delete state.daily[el.dataset.d]; saveState(); renderDaily(); } return;
    case 'export-json': download(`project-k-backup-${todayStr()}.json`, JSON.stringify(state, null, 2), 'application/json'); toast('Backup downloaded'); return;
    case 'export-csv': exportCSV(el.dataset.k); return;
    case 'reset-all': if (confirm('Erase ALL data? Export a backup first. This cannot be undone.') && confirm('Really erase everything?')) { state = defaultState(); saveState(); toast('All data erased'); render(); } return;
  }
  if (ui.tab === 'workout') workoutAction(a, el);
}
function onInput(ev) {
  const el = ev.target;
  if (el.id === 'welcome-toggle') {
    if (ev.type !== 'change') return;
    state.profile.welcomeQuote = el.checked === true;
    state.profile = sanitizeProfile(state.profile);
    saveState();
    toast(state.profile.welcomeQuote ? 'Welcome quote on' : 'Welcome quote off');
    return;
  }
  if (ui.tab === 'workout') { workoutInput(ev); return; }
  if (ui.tab === 'sleep') {
    if (el.id === 'sl-bed' || el.id === 'sl-wake') updateSleepPreview();
    if (el.id === 'sl-date' && ev.type === 'change' && el.value) { ui.sleepDate = el.value; renderSleep(); }
  }
  if (ui.tab === 'daily') {
    if (el.id === 'dl-weight' || el.id === 'dl-waist') updateDailyPreview();
    if (el.id === 'dl-date' && ev.type === 'change' && el.value) { ui.dailyDate = el.value; renderDaily(); }
  }
  if (el.classList && el.classList.contains('js-import') && ev.type === 'change' && el.files && el.files[0]) { importFile(el.files[0]); el.value = ''; }
}

function init() {
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', ev => { const el = ev.target; if (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'date' || el.type === 'file' || el.dataset.xf || el.dataset.tf) onInput(ev); });
  window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
  window.addEventListener('storage', e => { if (e.key === STORE_KEY) { state = loadState(); render(); } });
  showTab(location.hash.slice(1) || 'dashboard');
  tickClock(); setInterval(tickClock, 1000);
  showWelcomeOnce();
}
init();
