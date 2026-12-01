/* Project K — welcome quote, once per open. Cycle index is local only; the on/off switch lives on the profile. */
'use strict';
const WELCOME_INDEX_KEY = 'projectk.welcomeNext';
const WELCOME_MS = 8000;
const WELCOME_QUOTES = [
  "Why not you? You got the heart, you got the skill, you got the knowledge. So what the fuck are you waiting for? Is it the perfect moment? Those don't exist. Is it more confidence? Well, confidence shows up after you take action, not before it. So tell me, why are you still playing small?",
  "Nobody is coming to do the reps for you. The version of you that you keep imagining is built one boring set at a time. Go do the set.",
  "You don't need to feel ready. You need to show up. The feeling catches up to the work, never the other way around.",
  "Discipline is just remembering what you want when it's 6am and the bed is warm.",
  "Sixty days from now you'll wish you had started today. Today is here. Start.",
  "Motivation is a guest. Discipline lives here. Stop waiting for the guest.",
  "The mirror doesn't lie, but it does reward patience. Keep stacking the days.",
  "Quiet work. Loud results. Nobody needs to know until they see it.",
  "You've already survived hard things you never chose. This one you chose. Act like it.",
  "Every rep you skip is a vote for the old you. Every rep you finish is a vote for who you said you'd become.",
  "You're not competing with anyone in the room. You're competing with the guy who woke up in your bed yesterday.",
  "Comfort is the slowest way to lose. Get a little uncomfortable today.",
  "You made yourself a promise. Keep it the way you'd keep one to someone you love.",
  "Playing small is a choice. So is playing big. Choose again today.",
  "Don't count the days. Make the days count. Then log them."
];

function readWelcomeIndex() {
  try {
    const raw = localStorage.getItem(WELCOME_INDEX_KEY);
    if (raw === null || !/^\d+$/.test(raw)) return 0;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0 || n >= WELCOME_QUOTES.length) return 0;
    return n;
  } catch (e) { return 0; }
}
function writeWelcomeIndex(n) {
  try { localStorage.setItem(WELCOME_INDEX_KEY, String(n)); }
  catch (e) { /* storage blocked; still show the line */ }
}

function dismissWelcome() {
  const root = document.getElementById('welcome');
  if (!root || root.hidden || root.dataset.closing === '1') return;
  root.dataset.closing = '1';
  clearTimeout(showWelcomeOnce.timer);
  root.classList.remove('show');
  document.body.classList.remove('welcome-open');
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    root.hidden = true;
    root.dataset.closing = '';
    const btn = document.getElementById('welcome-continue');
    if (btn && document.activeElement === btn) btn.blur();
  };
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) root.addEventListener('transitionend', ev => { if (ev.target === root && ev.propertyName === 'opacity') finish(); });
  setTimeout(finish, reduce ? 0 : 700);
}

function showWelcomeOnce() {
  if (showWelcomeOnce.done) return;
  showWelcomeOnce.done = true;
  if (!state || !state.profile || state.profile.welcomeQuote === false) return;
  const root = document.getElementById('welcome');
  const quoteEl = document.getElementById('welcome-quote');
  if (!root || !quoteEl) return;
  const index = readWelcomeIndex();
  quoteEl.textContent = WELCOME_QUOTES[index];
  const countEl = document.getElementById('welcome-count');
  if (countEl) countEl.textContent = (index + 1) + ' / ' + WELCOME_QUOTES.length;
  writeWelcomeIndex((index + 1) % WELCOME_QUOTES.length);
  root.dataset.closing = '';
  root.hidden = false;
  document.body.classList.add('welcome-open');
  const btn = document.getElementById('welcome-continue');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (root.hidden) return;
      root.classList.add('show');
      if (btn) {
        try { btn.focus({ preventScroll: true }); }
        catch (e) { btn.focus(); }
      }
    });
  });
  clearTimeout(showWelcomeOnce.timer);
  showWelcomeOnce.timer = setTimeout(dismissWelcome, WELCOME_MS);
}

function bindWelcome() {
  const root = document.getElementById('welcome');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = '1';
  root.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    dismissWelcome();
  });
  document.addEventListener('keydown', ev => {
    if (!root || root.hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); dismissWelcome(); return; }
    if (ev.key === 'Tab') {
      ev.preventDefault();
      const btn = document.getElementById('welcome-continue');
      if (btn) btn.focus();
    }
  });
}
bindWelcome();
