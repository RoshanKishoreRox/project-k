# Project K

A private, on-device 60-day body recomposition tracker: workouts logged down to the rep, sleep, daily habits and body composition. It's plain HTML + CSS + JavaScript with **no build step, no backend, no external requests, no analytics and no third-party fonts or CDNs**.

## Privacy
- The app ships with an **empty profile**. On first launch you either fill in your profile or import a backup file.
- Everything you enter is stored only in your browser's `localStorage` on that device (key `projectk.v1`). Nothing is uploaded anywhere. The site makes no network requests beyond loading its own files.
- Which welcome line comes next is a separate number on the device (`projectk.welcomeNext`). It is not personal data and is not part of the backup. The on/off switch lives with the rest of your settings inside the backup.
- Clearing browser/site data, using private browsing, or switching device/browser means an empty tracker. **Export a backup regularly** (Data → Export backup) and keep it somewhere private.
- **Never commit backup files or personal data to this repository.** `.gitignore` blocks `*backup*.json`, `*.csv` and `*.zip` as a safety net.
- Search engines are asked not to index the site (`<meta name="robots" content="noindex, nofollow">`). The URL is still public, so anyone who has it can open the (empty) app, but they can't see your data because it lives only on your device.

## Security
- A strict Content-Security-Policy (meta tag) allows scripts only from this site (`script-src 'self'`, no inline scripts) and blocks network connections (`connect-src 'none'`), plugins, frames, `<base>` and form submission. Inline `style="…"` attributes are allowed because the UI uses them for bar widths and chart colours. `<style>` elements are not allowed.
- `referrer` is set to `no-referrer`.
- All user-entered text is HTML-escaped before rendering.
- Backup import: JSON only, maximum 5 MB, rejects non-objects and `__proto__` / `constructor` / `prototype` keys. Every field is type-checked, range-checked and length-limited (dates, times, ids and enums are validated) before anything is saved. The same sanitiser runs on every load from `localStorage`.
- CSV exports guard against spreadsheet formula injection: text cells starting with `=`, `+`, `-`, `@`, tab or CR are prefixed with `'`.

## Health note
This is a tracking tool, not medical advice. Get your doctor's clearance before starting or changing a training program, especially after surgery or injury.

## Features
- **Home**: live clock, day X of the plan, today's habits, weight/waist/body fat/BMI, today's workout with one-tap start, last night's sleep, weight-vs-plan chart, habit heat map.
- **Profile**: start / current / target profiles (US Navy body fat, BMI, fat and lean mass), a gap table, the weekly pace you need, and editable targets.
- **Goals**: days elapsed/remaining, progress bars, weekly checkpoints (expected vs actual), habit goals with streaks and hit rates.
- **Train**: a built-in 4-day upper/lower split plus 2 conditioning days. Starting weights are blank: set your own in Templates, or they fill in from your first session. Steppers handle weight, assist kg and reps (±2.5 kg / ±1). Sets prefill from last session. Done ✓ logs a set and starts a rest timer. There's a sticky session timer, previous-session numbers, PR badges and progression hints, plus history, per-exercise progress charts and editable templates.
- **Sleep**: bedtime and wake time (handles crossing midnight), hours, hit/miss against the target, 7/30-night chart, averages, sleep debt and consistency.
- **Daily**: weight, waist, calories, protein and steps via steppers, with charts and a weekly summary.
- **Welcome quote**: one line when you open the app (not when you switch tabs). Fifteen lines, in order, then they repeat. Tap anywhere or Continue to dismiss; otherwise it fades after about 8 seconds. Turn it off under Data. The switch is included in the JSON backup.
- **Data**: export/import a JSON backup, CSV exports, the welcome-quote switch, erase all.
- Installable to the home screen (manifest, PNG + SVG icons, Apple web-app meta).

## Run locally
```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Deploy to GitHub Pages
1. Create a new **public** repository (e.g. `project-k`).
2. Push the contents of this folder to the repo root:
   ```bash
   cd project-k
   git init && git add . && git commit -m "Project K"
   git branch -M main
   git remote add origin https://github.com/<your-username>/project-k.git
   git push -u origin main
   ```
3. In the repo go to **Settings → Pages → Build and deployment → Source: Deploy from a branch**, set Branch **main**, folder **/ (root)**, and **Save**.
4. The site goes live at `https://<your-username>.github.io/project-k/` (GitHub Pages serves it over HTTPS). Open it on your phone, then **Share → Add to Home Screen**.
5. First launch: **Import backup** (or fill in your profile).

## Formulas
- US Navy body fat (men, inches): `86.010 × log10(waist − neck) − 70.041 × log10(height) + 36.76`
- BMI: `kg / (height_m)²`. Estimated 1RM (Epley): `weight × (1 + reps / 30)`. Volume: `Σ kg × reps`.

## Files
```
index.html            app shell, CSP, PWA meta
manifest.webmanifest  home-screen install manifest
icon.svg, icons/      app icons (SVG + 180/192/512 PNG)
css/styles.css        styles
js/store.js           data model, neutral defaults, validation/sanitising, localStorage
js/calc.js            dates, body composition, habits/streaks, lifting analytics
js/charts.js          dependency-free SVG charts
js/views-*.js         UI views
js/welcome.js         welcome quote, once per open
js/app.js             event wiring + init
.nojekyll             serve files as-is on GitHub Pages
```
