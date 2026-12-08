/* Piece by Piece: Jordan's Fall 2026 planner.
 * Coursework comes built in (js/data.js). Everything Jordan changes is saved in
 * this browser only (localStorage): check-marks, added tasks and classes,
 * weekly reflections and goals.
 */
(function () {
  'use strict';

  const DATA = window.PBP_DATA;
  const S = window.PBPScenes;
  const STORE = 'pbp-fall2026-v1';
  const SEED = 260235;
  const TYPES = { assignment: 'Assignment', exam: 'Exam', quiz: 'Quiz', project: 'Project', reading: 'Reading', study: 'Study', meeting: 'Meeting', errand: 'To-do', other: 'Other' };
  const LIFE = [
    { id: 'life-personal', name: 'Personal', color: '#e8368f', full: 'Life' },
    { id: 'life-health', name: 'Health & fitness', color: '#22c55e', full: 'Life' },
    { id: 'life-work', name: 'Work & money', color: '#0ea5e9', full: 'Life' },
    { id: 'life-people', name: 'Friends & family', color: '#ff7849', full: 'Life' },
    { id: 'life-errands', name: 'Errands & home', color: '#eab308', full: 'Life' },
  ];
  const FACES = [
    { v: 1, e: '😣', label: 'Rough' }, { v: 2, e: '😕', label: 'Meh' }, { v: 3, e: '😐', label: 'Okay' },
    { v: 4, e: '🙂', label: 'Good' }, { v: 5, e: '🥰', label: 'Amazing' },
  ];
  const BOLTS = ['Barely', 'A little', 'Some', 'Very', 'Super'];
  // Jordan's weekly class schedule. days: 1 = Monday … 5 = Friday. Times are 24-hour.
  const SCHEDULE = [
    { name: 'Principles of Management', short: 'MGMT', c: 'mgmt', days: [2, 4], start: '08:00', end: '09:15' },
    { name: 'Human Ecology', short: 'BIOL 104', c: 'biol', days: [3, 5], start: '09:05', end: '09:55' },
    { name: 'Philosophy of Human Nature', short: 'PHIL 201', c: 'phil', days: [2, 4], start: '09:30', end: '10:45' },
    { name: 'Financial Accounting', short: 'ACCT 260', c: 'acct', days: [1, 3, 5], start: '10:10', end: '11:00' },
    { name: 'Business Management Information Systems', short: 'BMIS 235', c: 'bmis', days: [2, 4], start: '11:00', end: '12:15' },
    { name: 'Human Ecology Lab', short: 'BIOL 104L', c: 'lab', days: [1], start: '12:35', end: '15:05' },
    { name: 'JFVP meeting', short: 'Justice for Fraud Victims', c: 'club', days: [5], start: '12:30', end: '14:30', meeting: true },
    { name: 'JFVP meeting', short: 'Justice for Fraud Victims', c: 'club', days: [1], start: '15:30', end: '17:30', meeting: true },
    { name: 'Justice for Fraud Victims class', short: 'JFVP', c: 'jfvp', color: '#d6246e', days: [2, 4], start: '17:05', end: '18:20' },
  ];
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- dates ----------
  function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function daysBetween(a, b) { return Math.round((b - a) / 864e5); }
  const fmtShort = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtDay = (d) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtLong = (d) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  const WEEKS = DATA.semester.weeks;
  const START = parseD(DATA.semester.start);
  const weekStart = (w) => addDays(START, (w - 1) * 7);
  const rawWeekOf = (d) => Math.floor(daysBetween(START, d) / 7) + 1;
  const clampWeek = (w) => Math.max(1, Math.min(WEEKS, w));
  const currentWeek = () => clampWeek(rawWeekOf(today()));

  // ---------- saved state ----------
  const BLANK = () => ({ done: {}, doneAt: {}, custom: [], hidden: [], reflections: {}, goals: [], classes: [], removed: {} });
  let saved = BLANK();
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (s) saved = Object.assign(saved, s); } catch (e) { /* fresh start */ }
  delete saved.font; delete saved.accent; delete saved.theme;
  const saveLocal = () => localStorage.setItem(STORE, JSON.stringify(saved));
  const persist = () => { saveLocal(); if (window.PBPSync) window.PBPSync.changed(); };
  // Swap in progress that came from another tab or device, then redraw.
  function applyState(next) {
    Object.keys(saved).forEach((k) => delete saved[k]);
    Object.assign(saved, BLANK(), next);
    saveLocal(); refresh(); render();
  }
  if ((saved.dataVersion || 1) !== (DATA.version || 1)) {
    // Version 3 pre-checks earlier weeks: keep Jordan's own marks for everything else.
    if (saved.dataVersion === 2 && DATA.version === 3) DATA.tasks.forEach((t) => { if (t.done) delete saved.done[t.id]; });
    else saved.done = {};
    saved.dataVersion = DATA.version || 1; persist();
  }

  const classes = () => DATA.courses.filter((c) => c.id !== 'club').concat(saved.classes);
  const areas = () => classes().concat([DATA.courses.find((c) => c.id === 'club')].filter(Boolean), LIFE);
  const area = (id) => areas().find((c) => c.id === id);
  const isLife = (t) => !t.c || t.c === 'club' || String(t.c).startsWith('life-');
  const isAssess = (t) => t.type === 'exam' || t.type === 'quiz';

  function allTasks() {
    const hidden = new Set(saved.hidden);
    const base = DATA.tasks.filter((t) => !hidden.has(t.id)).map((t, i) => Object.assign({}, t, { order: i }));
    const mine = saved.custom.map((t) => Object.assign({}, t, { order: 100000 + (t.created || 0), custom: true }));
    return base.concat(mine).map((t) => Object.assign(t, { done: t.id in saved.done ? saved.done[t.id] : !!t.done }));
  }
  let TASKS = allTasks();
  const refresh = () => { TASKS = allTasks(); };
  const tasksIn = (w) => TASKS.filter((t) => t.week === w);
  const pieceOrder = (w) => tasksIn(w).sort((a, b) => a.order - b.order);
  const weekDone = (w) => { const ts = tasksIn(w); return ts.length > 0 && ts.every((t) => t.done); };
  function isLate(t) {
    if (t.done) return false;
    if (t.due) return parseD(t.due) < today();
    return weekStart(t.week + 1) <= today();
  }

  function revealFor(i, withLabels) {
    const w = i + 1;
    const ts = pieceOrder(w);
    if (!ts.length) return weekStart(w + 1) <= today() ? { mode: 'full' } : { mode: 'hidden', label: withLabels ? 'Nothing here yet' : '' };
    if (ts.every((t) => t.done)) return { mode: 'full' };
    const revealed = new Set();
    ts.forEach((t, k) => { if (t.done) revealed.add(k); });
    return { mode: 'tiles', cells: S.tiles(i, ts.length, SEED), revealed, labels: withLabels ? ts.map((t) => esc(t.title)) : null };
  }

  // ---------- routing ----------
  const ui = { view: 'home', week: currentWeek(), hideDone: false, show: 'all', flash: null, preview: null };
  function readHash() {
    const h = location.hash;
    const m = h.match(/^#week-(\d+)$/);
    if (m) { ui.view = 'week'; ui.week = clampWeek(Number(m[1])); }
    else if (h === '#goals') ui.view = 'goals';
    else if (h === '#schedule') ui.view = 'schedule';
    else if (h === '#import') ui.view = 'import';
    else ui.view = 'home';
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  window.addEventListener('hashchange', () => { readHash(); render(); window.scrollTo({ top: 0 }); });

  // ---------- render ----------
  function render() {
    const total = TASKS.length, done = TASKS.filter((t) => t.done).length;
    $('overallBar').style.width = total ? (100 * done / total) + '%' : '0%';
    $('overallText').textContent = `${done} / ${total} done`;
    $('navWeeks').href = '#week-' + (ui.view === 'week' ? ui.week : currentWeek());
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === ui.view));
    $('weekTabs').hidden = !(ui.view === 'home' || ui.view === 'week');
    if (!$('weekTabs').hidden) renderWeekTabs();
    for (const v of ['home', 'week', 'schedule', 'goals', 'import']) { const el = $(v + 'View'); if (el) el.hidden = ui.view !== v; }
    if (ui.view === 'home') renderHome();
    else if (ui.view === 'schedule') renderSchedule();
    else if (ui.view === 'week') renderWeek();
    else if (ui.view === 'goals') renderGoals();
    else renderImport();
  }

  function renderWeekTabs() {
    const cw = rawWeekOf(today());
    let h = '';
    for (let w = 1; w <= WEEKS; w++) {
      const ts = tasksIn(w), d = ts.filter((t) => t.done).length;
      const exam = ts.some((t) => t.type === 'exam' && !t.done);
      const r = saved.reflections[w];
      const pct = ts.length ? Math.round(100 * d / ts.length) : 0;
      h += `<a href="#week-${w}" class="wk ${ui.view === 'week' && ui.week === w ? 'active' : ''} ${w === cw ? 'now' : ''} ${weekDone(w) ? 'complete' : ''}" style="--p:${pct}%" title="Week ${w}: ${d} of ${ts.length} done">` +
        `<span class="wk-name">Week ${w}</span><span class="wk-sub">${weekDone(w) ? '&#10047; done' : `${d}/${ts.length}`}${exam ? ' <i class="exam-dot" title="Exam this week"></i>' : ''}${r && r.mood ? ' ' + FACES[r.mood - 1].e : ''}</span>` +
        `<span class="wk-bar"></span></a>`;
    }
    const nav = $('weekTabs');
    nav.innerHTML = h;
    const act = nav.querySelector('.active') || nav.querySelector('.now');
    if (act) nav.scrollTo({ left: Math.max(0, act.offsetLeft - nav.clientWidth / 2 + act.clientWidth / 2) });
  }

  const PER_ROW = 4; // the semester picture is shown as rows of 4 weeks, so all of it fits on screen
  function renderHome() {
    let rows = '';
    for (let from = 0; from < WEEKS; from += PER_ROW) {
      const to = Math.min(WEEKS, from + PER_ROW) - 1;
      let labels = '';
      for (let w = from + 1; w <= to + 1; w++) {
        const r = saved.reflections[w];
        labels += `<a href="#week-${w}" class="${weekDone(w) ? 'complete' : ''} ${w === rawWeekOf(today()) ? 'now' : ''}"><b>Week ${w}</b><span>${weekDone(w) ? esc(S.themeName(w - 1, WEEKS)) : fmtShort(weekStart(w))}</span>${r && r.mood ? `<span class="mood">${FACES[r.mood - 1].e}</span>` : ''}</a>`;
      }
      rows += `<div class="pano-row">${S.render({ weeks: WEEKS, from, to, reveal: (i) => revealFor(i, false), seed: SEED, ariaLabel: `Weeks ${from + 1} to ${to + 1} of the semester picture` })}<div class="pano-labels">${labels}</div></div>`;
    }
    $('pano').innerHTML = rows;

    const total = TASKS.length, done = TASKS.filter((t) => t.done).length;
    const as = TASKS.filter(isAssess), asDone = as.filter((t) => t.done).length;
    let full = 0;
    for (let w = 1; w <= WEEKS; w++) if (weekDone(w)) full++;
    $('bigSub').textContent = `${DATA.semester.name} · ${full} of ${WEEKS} pictures complete`;
    const stat = (v, of, label, color) => `<div class="stat" style="--c:${color}"><b>${v}${of != null ? `<small> / ${of}</small>` : ''}</b><span>${label}</span></div>`;
    $('stats').innerHTML = stat(done, total, 'tasks finished', '#ff3d8b') + stat(full, WEEKS, 'weeks complete', '#ff7a1a') +
      stat(asDone, as.length, 'exams & quizzes done', '#2f9bff') + stat(total ? Math.round(100 * done / total) + '%' : '0%', null, 'of the picture uncovered', '#22c55e');

    renderToday();

    const cw = currentWeek(), ts = tasksIn(cw), d = ts.filter((t) => t.done).length;
    const next = ts.filter((t) => !t.done).sort(byDue).slice(0, 4);
    $('thisWeekCard').innerHTML = `<h2>This week · Week ${cw}</h2>` +
      `<a class="tw-pic" href="#week-${cw}">${S.render({ weeks: WEEKS, from: cw - 1, to: cw - 1, reveal: (i) => revealFor(i, false), seed: SEED })}</a>` +
      `<div class="meter"><div class="bar"><span style="width:${ts.length ? 100 * d / ts.length : 0}%"></span></div><span>${d} of ${ts.length} pieces</span></div>` +
      (next.length ? `<ul class="next-list">${next.map((t) => `<li style="--c:${color(t)}"><span class="dot"></span><span class="nl-title">${pills(t)}${esc(t.title)}</span> <small>${dueText(t)}</small></li>`).join('')}</ul>` : '<p class="muted">Everything is done this week!</p>') +
      `<a class="btn small" href="#week-${cw}">Open week ${cw}</a>`;

    const td = today();
    const up = TASKS.filter((t) => isAssess(t) && !t.done && (t.due ? parseD(t.due) >= td : weekStart(t.week + 1) > td)).sort(byDue).slice(0, 5);
    $('upcoming').innerHTML = up.length ? up.map(assessItem).join('') : '<li class="empty">No exams or quizzes left. You did it!</li>';

    const gs = saved.goals.slice().sort((a, b) => goalPct(a) === 100 ? 1 : goalPct(b) === 100 ? -1 : 0).slice(0, 4);
    $('goalMini').innerHTML = gs.length ? gs.map((g) => `<li><a href="#goals"><span class="gm-title">${g.kind === 'academic' ? '🎓' : '🌷'} ${esc(g.title)}</span><span class="bar thin"><span style="width:${goalPct(g)}%"></span></span></a></li>`).join('')
      : '<li class="empty">No goals yet. Add one to aim for something big.</li>';

    const late = TASKS.filter(isLate).sort(byDue);
    $('catchupCard').hidden = !late.length;
    $('catchup').innerHTML = late.slice(0, 8).map((t) =>
      `<li class="late-item" style="--c:${color(t)}"><span class="mini-text"><b>${esc(t.title)}</b><small>${esc(areaName(t))} · Week ${t.week}${t.due ? ' · was due ' + fmtShort(parseD(t.due)) : ''}</small></span>` +
      `<span class="late-actions"><button type="button" class="btn small" data-done="${t.id}">Done</button><a class="btn ghost small" href="#week-${t.week}">Open</a></span></li>`).join('') +
      (late.length > 8 ? `<li class="muted small">and ${late.length - 8} more</li>` : '');
  }

  function renderWeek() {
    const w = ui.week, i = w - 1, start = weekStart(w);
    $('weekTitle').textContent = `Week ${w}` + (w === rawWeekOf(today()) ? ' · this week' : '');
    $('weekDates').textContent = `${fmtDay(start)} – ${fmtDay(addDays(start, 6))}`;
    $('prevWeek').disabled = w <= 1; $('nextWeek').disabled = w >= WEEKS;

    const ts = pieceOrder(w), d = ts.filter((t) => t.done).length;
    let flash = null;
    if (ui.flash && ui.flash.week === w) {
      const k = ts.findIndex((t) => t.id === ui.flash.id);
      if (k >= 0) flash = S.tiles(i, ts.length, SEED).filter((c) => c.owner === k);
      ui.flash = null;
    }
    $('picture').innerHTML = S.render({ weeks: WEEKS, from: i, to: i, reveal: (j) => revealFor(j, true), flash, seed: SEED, ariaLabel: `Week ${w} picture` });
    $('pieceBar').style.width = ts.length ? (100 * d / ts.length) + '%' : '0%';
    $('pieceText').textContent = ts.length ? `${d} of ${ts.length} pieces uncovered` : 'No tasks yet';
    const complete = weekDone(w);
    $('sceneName').innerHTML = complete ? `Picture complete: <b>${esc(S.themeName(i, WEEKS))}</b> &#10047;` : 'Finish everything this week, school and life, to see the whole picture.';
    $('sceneName').classList.toggle('done', complete);

    let list = tasksIn(w);
    if (ui.show === 'school') list = list.filter((t) => !isLife(t));
    if (ui.show === 'life') list = list.filter(isLife);
    if (ui.hideDone) list = list.filter((t) => !t.done);
    const groups = [];
    for (let k = 0; k < 7; k++) {
      const day = addDays(start, k), key = iso(day);
      const items = list.filter((t) => t.due === key).sort(taskSort);
      if (items.length) groups.push({ title: fmtLong(day), today: key === iso(today()), items });
    }
    const anytime = list.filter((t) => !t.due).sort(taskSort);
    if (anytime.length) groups.push({ title: 'Anytime this week', items: anytime });
    $('taskGroups').innerHTML = groups.length ? groups.map((g) =>
      `<div class="day ${g.today ? 'is-today' : ''}"><h3>${g.title}${g.today ? ' <span class="today-tag">today</span>' : ''}</h3><ul class="task-list">${g.items.map(taskItem).join('')}</ul></div>`).join('')
      : `<p class="empty">${tasksIn(w).length ? 'Nothing to show here. ✿' : 'Nothing planned this week yet.'}</p>`;
    document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.show === ui.show));

    const as = tasksIn(w).filter(isAssess).sort(byDue);
    $('weekAssess').innerHTML = as.length ? as.map(assessItem).join('') : '<li class="empty">No exams or quizzes this week.</li>';

    const byA = areas().map((c) => ({ c, ts: tasksIn(w).filter((t) => t.c === c.id) })).filter((x) => x.ts.length);
    const none = tasksIn(w).filter((t) => !t.c);
    if (none.length) byA.push({ c: { name: 'Other', color: '#e8368f', full: '' }, ts: none });
    $('weekCourses').innerHTML = byA.map(({ c, ts: cts }) => {
      const cd = cts.filter((t) => t.done).length;
      return `<li style="--c:${c.color}"><div class="cs-head"><span class="dot"></span><b>${esc(c.name)}</b><small class="muted">${esc(c.full || '')}</small><span class="count">${cd}/${cts.length}</span></div><div class="bar thin"><span style="width:${100 * cd / cts.length}%"></span></div></li>`;
    }).join('') || '<li class="empty">Nothing this week yet.</li>';

    renderReflection(w);
  }

  function renderReflection(w) {
    const r = saved.reflections[w] || {};
    $('faces').innerHTML = FACES.map((f) =>
      `<button type="button" role="radio" aria-checked="${r.mood === f.v}" class="opt ${r.mood === f.v ? 'picked' : ''}" data-mood="${f.v}" title="${f.label}"><span class="big">${f.e}</span><small>${f.label}</small></button>`).join('');
    $('bolts').innerHTML = BOLTS.map((label, k) =>
      `<button type="button" role="radio" aria-checked="${r.prod === k + 1}" class="opt bolt ${r.prod >= k + 1 ? 'lit' : ''} ${r.prod === k + 1 ? 'picked' : ''}" data-prod="${k + 1}" title="${label} productive"><span class="big">⚡</span><small>${label}</small></button>`).join('');
    if (document.activeElement !== $('rWent')) $('rWent').value = r.went || '';
    if (document.activeElement !== $('rBetter')) $('rBetter').value = r.better || '';
    $('rSaved').textContent = r.updated ? 'Saved ✿' : '';
  }

  // ---------- class schedule ----------
  const mins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  function fmtTime(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
  }
  const slotColor = (x) => x.color || (area(x.c) || { color: '#e8368f' }).color;
  const classesOn = (day) => SCHEDULE.filter((x) => x.days.includes(day)).sort((a, b) => mins(a.start) - mins(b.start));
  function nowMins() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }

  function renderToday() {
    const dow = new Date().getDay();
    let day = dow, label = "Today's classes";
    if (dow === 0 || dow === 6) { day = 1; label = 'Monday\'s classes'; }
    const list = classesOn(day), now = nowMins(), isToday = day === dow;
    $('todayTitle').textContent = label;
    $('todayClasses').innerHTML = list.map((x) => {
      const state = !isToday ? '' : now >= mins(x.end) ? 'past' : now >= mins(x.start) ? 'now' : '';
      return `<li class="${state}" style="--c:${slotColor(x)}"><span class="tc-time">${fmtTime(x.start)} – ${fmtTime(x.end)}</span><b>${esc(x.name)}</b><small>${esc(x.short)}${state === 'now' ? ' · happening now' : ''}</small></li>`;
    }).join('') || '<li class="empty">No classes today.</li>';
  }

  function renderSchedule() {
    const seen = new Set(), legend = [];
    SCHEDULE.forEach((x) => { const k = x.c + x.name; if (!seen.has(k) && !(x.meeting && seen.has('meet'))) { seen.add(k); if (x.meeting) seen.add('meet'); legend.push(x); } });
    $('schedLegend').innerHTML = legend.map((x) => `<span style="--c:${slotColor(x)}"><i></i>${esc(x.meeting ? 'JFVP meetings' : x.name)}</span>`).join('');

    const first = 8 * 60, last = 18 * 60 + 30, PX = 1.1; // pixels per minute
    const dow = new Date().getDay();
    let hours = '';
    for (let m = first; m <= last; m += 60) hours += `<span style="top:${(m - first) * PX}px">${fmtTime(Math.floor(m / 60) + ':00')}</span>`;
    let cols = '';
    for (let day = 1; day <= 5; day++) {
      const blocks = classesOn(day).map((x) => {
        const top = (mins(x.start) - first) * PX, h = (mins(x.end) - mins(x.start)) * PX;
        return `<div class="block ${x.meeting ? 'meeting' : ''}" style="--c:${slotColor(x)};top:${top}px;height:${h}px" title="${esc(x.name)} ${fmtTime(x.start)}–${fmtTime(x.end)}">` +
          `<b>${esc(x.name)}</b><small>${fmtTime(x.start)} – ${fmtTime(x.end)}</small></div>`;
      }).join('');
      const nowLine = day === dow && nowMins() >= first && nowMins() <= last ? `<div class="now-line" style="top:${(nowMins() - first) * PX}px"></div>` : '';
      cols += `<div class="tt-col ${day === dow ? 'today' : ''}"><div class="tt-head">${DAY_NAMES[day]}${day === dow ? ' <span class="today-tag">today</span>' : ''}</div><div class="tt-body" style="height:${(last - first) * PX}px">${blocks}${nowLine}</div></div>`;
    }
    $('timetable').innerHTML = `<div class="tt-hours"><div class="tt-head"></div><div class="tt-body" style="height:${(last - first) * PX}px">${hours}</div></div>${cols}`;

    $('schedDays').innerHTML = [1, 2, 3, 4, 5].map((day) => `<div class="sd ${day === dow ? 'today' : ''}"><h3>${DAY_NAMES[day]}</h3><ol class="today-classes">` +
      classesOn(day).map((x) => `<li style="--c:${slotColor(x)}"><span class="tc-time">${fmtTime(x.start)} – ${fmtTime(x.end)}</span><b>${esc(x.name)}</b></li>`).join('') + '</ol></div>').join('');
  }

  // ---------- goals ----------
  function goalPct(g) {
    if (g.achieved) return 100;
    if (!g.steps || !g.steps.length) return 0;
    return Math.round(100 * g.steps.filter((s) => s.done).length / g.steps.length);
  }
  function ring(p, c) {
    const r = 26, C = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" stroke="#ffe0ec" stroke-width="8" fill="none"/>` +
      `<circle cx="32" cy="32" r="${r}" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${(C * p / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/>` +
      `<text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${p}%</text></svg>`;
  }
  function goalCard(g) {
    const p = goalPct(g), c = g.kind === 'academic' ? '#2f9bff' : '#e8368f';
    let when = '';
    if (g.date) {
      const diff = daysBetween(today(), parseD(g.date));
      when = `<span class="g-date">🎯 ${fmtShort(parseD(g.date))}${p < 100 ? (diff >= 0 ? ` · ${diff} days to go` : ' · past target') : ''}</span>`;
    }
    return `<article class="goal ${p === 100 ? 'achieved' : ''}" style="--c:${c}">` +
      `<div class="g-top">${ring(p, c)}<div class="g-text"><h3>${esc(g.title)}</h3>${when}${g.why ? `<p class="g-why">“${esc(g.why)}”</p>` : ''}</div>` +
      `<button type="button" class="remove" data-goal-remove="${g.id}" aria-label="Delete goal ${esc(g.title)}" title="Delete goal">&times;</button></div>` +
      `<ul class="steps">${(g.steps || []).map((s) => `<li><label class="check"><input type="checkbox" data-step="${g.id}:${s.id}" ${s.done ? 'checked' : ''}> <span>${esc(s.text)}</span></label><button type="button" class="remove" data-step-remove="${g.id}:${s.id}" aria-label="Remove step">&times;</button></li>`).join('')}</ul>` +
      `<form class="step-form" data-goal="${g.id}"><input placeholder="Add a step toward this goal" maxlength="120" aria-label="New step"><button type="submit" class="btn small ghost">Add step</button></form>` +
      `<label class="check achieved-toggle"><input type="checkbox" data-achieve="${g.id}" ${g.achieved ? 'checked' : ''}> I achieved this goal!</label></article>`;
  }
  function renderGoals() {
    const by = (k) => saved.goals.filter((g) => g.kind === k);
    $('goalsAcademic').innerHTML = by('academic').map(goalCard).join('') || '<p class="empty">No academic goals yet. What do you want to achieve in school?</p>';
    $('goalsPersonal').innerHTML = by('personal').map(goalCard).join('') || '<p class="empty">No personal goals yet. What do you want for yourself?</p>';
  }
  const findGoal = (id) => saved.goals.find((g) => g.id === id);

  // ---------- smart paste ----------
  function renderImport() {
    const sel = $('pasteClass'), keep = sel.value;
    sel.innerHTML = classes().map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '<option value="__new">+ A new class…</option>';
    if (keep && [...sel.options].some((o) => o.value === keep)) sel.value = keep;
    $('newClassBox').hidden = sel.value !== '__new';
    renderPreview();
  }
  function renderPreview() {
    const p = ui.preview;
    $('previewCard').hidden = !p;
    if (!p) return;
    const n = p.filter((r) => r.include).length;
    $('previewTitle').textContent = `Found ${p.length} line${p.length === 1 ? '' : 's'} · ${n} selected`;
    $('btnImport').textContent = `Add ${n} task${n === 1 ? '' : 's'} to my planner`;
    $('btnImport').disabled = !n;
    $('previewTable').innerHTML = '<thead><tr><th>Add</th><th>Task</th><th>Type</th><th>Date</th><th>Week</th></tr></thead><tbody>' +
      p.map((r, k) => {
        const w = r.date ? rawWeekOf(parseD(r.date)) : null;
        const wk = !r.date ? '<span class="muted">this week</span>' : w < 1 || w > WEEKS ? '<span class="warn">outside semester</span>' : `Week ${w}`;
        return `<tr class="${r.include ? '' : 'off'}"><td><input type="checkbox" data-pv="${k}" data-f="include" ${r.include ? 'checked' : ''} aria-label="Include"></td>` +
          `<td><input data-pv="${k}" data-f="title" value="${esc(r.title)}" aria-label="Task"></td>` +
          `<td><select data-pv="${k}" data-f="type" aria-label="Type">${Object.entries(TYPES).map(([v, l]) => `<option value="${v}" ${v === r.type ? 'selected' : ''}>${l}</option>`).join('')}</select></td>` +
          `<td><input type="date" data-pv="${k}" data-f="date" value="${r.date || ''}" aria-label="Date"></td><td>${wk}</td></tr>`;
      }).join('') + '</tbody>';
  }
  function parsePaste() {
    const text = $('pasteBox').value;
    if (!text.trim()) { toast('Paste a schedule first.'); return; }
    ui.preview = window.SmartPaste.parse(text, { year: START.getFullYear(), startMonth: START.getMonth() + 1 });
    if (!ui.preview.length) { ui.preview = null; toast('I couldn\'t find any tasks in that. Try copying the schedule table.'); }
    renderPreview();
    if (ui.preview) $('previewCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function importPreview() {
    let cid = $('pasteClass').value;
    if (cid === '__new') {
      const name = $('newClassName').value.trim();
      if (!name) { toast('Give the new class a name first.'); $('newClassName').focus(); return; }
      cid = uid('class');
      saved.classes.push({ id: cid, name, color: $('newClassColor').value, full: '' });
    }
    let added = 0, skipped = 0;
    const now = Date.now();
    ui.preview.filter((r) => r.include && r.title.trim()).forEach((r, k) => {
      let week = currentWeek();
      if (r.date) { const w = rawWeekOf(parseD(r.date)); if (w < 1 || w > WEEKS) { skipped++; return; } week = w; }
      const t = { id: uid('my'), created: now + k, title: r.title.trim(), c: cid, type: r.type, week };
      if (r.date) t.due = r.date;
      saved.custom.push(t); added++;
    });
    persist(); refresh();
    ui.preview = null; $('pasteBox').value = ''; $('newClassName').value = '';
    toast(`Added ${added} task${added === 1 ? '' : 's'}` + (skipped ? ` (${skipped} outside the semester were skipped)` : '') + ' ✿');
    go('#home');
  }

  // ---------- markup helpers ----------
  const color = (t) => (area(t.c) || { color: '#e8368f' }).color;
  const areaName = (t) => (area(t.c) || { name: 'Other' }).name;
  function pills(t) {
    return (t.type === 'exam' ? '<span class="pill exam">Exam</span>' : t.type === 'quiz' ? '<span class="pill quiz">Quiz</span>' : '') + (t.high && t.type !== 'exam' ? '<span class="pill high">Big</span>' : '');
  }
  function dueText(t) {
    if (!t.due) return `week ${t.week}`;
    const diff = daysBetween(today(), parseD(t.due));
    if (t.done) return fmtDay(parseD(t.due));
    if (diff === 0) return 'today';
    if (diff === 1) return 'tomorrow';
    if (diff < 0) return `${-diff} day${diff === -1 ? '' : 's'} late`;
    if (diff <= 7) return `in ${diff} days`;
    return fmtDay(parseD(t.due));
  }
  function byDue(a, b) {
    const da = a.due ? parseD(a.due) : addDays(weekStart(a.week), 6), db = b.due ? parseD(b.due) : addDays(weekStart(b.week), 6);
    return da - db || a.order - b.order;
  }
  function taskSort(a, b) { return (a.done - b.done) || (isAssess(b) - isAssess(a)) || (!!b.high - !!a.high) || a.order - b.order; }
  function taskItem(t) {
    return `<li class="task ${t.done ? 'is-done' : ''} ${t.type} ${isLate(t) ? 'late' : ''}" style="--c:${color(t)}">` +
      `<label class="tick"><input type="checkbox" data-toggle="${t.id}" ${t.done ? 'checked' : ''} aria-label="Done: ${esc(t.title)}"><span aria-hidden="true">✓</span></label>` +
      `<div class="task-body"><span class="task-title">${pills(t)}${esc(t.title)}</span>` +
      `<span class="task-meta"><span class="tag">${esc(areaName(t))}</span>${TYPES[t.type] || 'Task'}${!t.due && t.c === 'lab' ? ' · at your lab' : ''}${isLate(t) ? ' · <b>' + dueText(t) + '</b>' : ''}</span>` +
      (t.notes ? `<span class="task-notes">${esc(t.notes)}</span>` : '') + `</div>` +
      `<button type="button" class="remove" data-remove="${t.id}" aria-label="Remove ${esc(t.title)}" title="Remove">&times;</button></li>`;
  }
  function assessItem(t) {
    const when = t.due ? parseD(t.due) : null;
    const diff = when ? daysBetween(today(), when) : null;
    const count = t.done ? 'Done ✓' : when ? (diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff < 0 ? 'Past' : `${diff} days`) : `Week ${t.week}`;
    return `<li><a class="assess ${t.type} ${t.done ? 'is-done' : ''}" href="#week-${t.week}" style="--c:${color(t)}">` +
      `<span class="countdown ${diff != null && diff >= 0 && diff <= 3 && !t.done ? 'soon' : ''}">${count}</span>` +
      `<span class="mini-text"><b>${esc(t.title)}</b><small><span class="pill ${t.type}">${TYPES[t.type]}</span>${esc(areaName(t))}${when ? ' · ' + fmtDay(when) : ''}</small></span></a></li>`;
  }

  // ---------- actions ----------
  function setDone(id, on) {
    const before = TASKS.find((t) => t.id === id);
    if (!before) return;
    const w = before.week, wasComplete = weekDone(w);
    saved.done[id] = on; saved.doneAt[id] = Date.now(); persist(); refresh();
    if (on) ui.flash = { week: w, id };
    render();
    if (on && !wasComplete && weekDone(w)) celebrate(w);
    else if (on) {
      const left = tasksIn(w).filter((t) => !t.done).length;
      toast(left ? `New piece uncovered! ${left} to go this week ✿` : 'Done!');
    }
  }
  function celebrate(w) {
    const finished = TASKS.every((t) => t.done);
    $('celebrateEyebrow').textContent = finished ? 'Semester complete' : `Week ${w} complete`;
    $('celebrateTitle').textContent = finished ? 'You finished the whole semester!' : `You uncovered ${S.themeName(w - 1, WEEKS)}`;
    $('celebratePic').innerHTML = S.render({ weeks: WEEKS, from: w - 1, to: w - 1, seed: SEED });
    $('celebrate').hidden = false;
    $('celebrate').dataset.finished = finished ? '1' : '';
    confetti($('celebrate'));
  }
  function confetti(box) {
    box.querySelectorAll('.confetti').forEach((e) => e.remove());
    for (let k = 0; k < 60; k++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.textContent = ['✿', '★', '♥', '●'][k % 4];
      s.style.left = Math.random() * 100 + 'vw';
      s.style.color = ['#ff3d8b', '#ff7a1a', '#ffc400', '#22c55e', '#2f9bff', '#ff7aa8'][k % 6];
      s.style.fontSize = 14 + Math.random() * 18 + 'px';
      s.style.animationDelay = Math.random() * 0.7 + 's';
      s.style.animationDuration = 2 + Math.random() * 1.6 + 's';
      box.appendChild(s);
    }
  }
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function addTask(e) {
    e.preventDefault();
    const title = $('fTitle').value.trim();
    if (!title) return;
    const due = $('fDue').value || null;
    let week = ui.week;
    if (due) {
      const raw = rawWeekOf(parseD(due));
      if (raw < 1 || raw > WEEKS) { toast('That date is outside the semester.'); return; }
      week = raw;
    }
    const t = { id: uid('my'), created: Date.now(), title, c: $('fCat').value, type: $('fType').value, week };
    if (due) t.due = due;
    saved.custom.push(t); persist(); refresh();
    $('fTitle').value = ''; $('fDue').value = '';
    if (week !== ui.week) { toast(`Added to week ${week}`); go('#week-' + week); } else { toast('Added! A new piece is hiding in the picture.'); render(); }
  }
  function removeTask(id) {
    const t = TASKS.find((x) => x.id === id);
    if (!t || !confirm(`Remove "${t.title}"?`)) return;
    if (t.custom) { saved.custom = saved.custom.filter((x) => x.id !== id); saved.removed[id] = Date.now(); }
    else saved.hidden.push(id);
    delete saved.done[id];
    persist(); refresh(); render();
  }
  let reflTimer;
  function saveReflection(patch) {
    const w = ui.week;
    saved.reflections[w] = Object.assign({}, saved.reflections[w], patch, { updated: Date.now() });
    persist();
    $('rSaved').textContent = 'Saved ✿';
  }

  function downloadPicture() {
    const svg = S.render({ weeks: WEEKS, from: 0, to: WEEKS - 1, reveal: (i) => revealFor(i, false), seed: SEED });
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = WEEKS * S.W * 2; c.height = S.H * 2;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b); a.download = 'my-fall-2026-picture.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    };
    img.src = url;
  }

  // ---------- events ----------
  function fillAddSelects() {
    $('fCat').innerHTML = '<optgroup label="School">' + classes().map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '</optgroup>' +
      '<optgroup label="Life">' + [DATA.courses.find((c) => c.id === 'club')].filter(Boolean).concat(LIFE).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '</optgroup>';
    $('fType').innerHTML = Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('fType').value = 'study';
  }
  fillAddSelects();
  $('fCat').addEventListener('change', (e) => { $('fType').value = String(e.target.value).startsWith('life-') || e.target.value === 'club' ? 'errand' : 'study'; });

  document.addEventListener('change', (e) => {
    const d = e.target.dataset || {};
    if (d.toggle) setDone(d.toggle, e.target.checked);
    else if (d.step) {
      const [gid, sid] = d.step.split(':'); const g = findGoal(gid); const st = g && g.steps.find((s) => s.id === sid);
      if (st) { st.done = e.target.checked; g.updated = Date.now(); const was = g.done100; persist(); renderGoals(); if (goalPct(g) === 100 && !was) { g.done100 = true; persist(); toast('Goal complete! So proud of you ✿'); } }
    } else if (d.achieve) {
      const g = findGoal(d.achieve); if (g) { g.achieved = e.target.checked; g.updated = Date.now(); persist(); renderGoals(); if (g.achieved) { toast('Goal achieved! ✿'); confetti(document.body); setTimeout(() => document.querySelectorAll('body > .confetti').forEach((x) => x.remove()), 4000); } }
    } else if (d.pv != null) {
      const r = ui.preview[Number(d.pv)];
      r[d.f] = d.f === 'include' ? e.target.checked : e.target.value || (d.f === 'date' ? null : '');
      if (d.f === 'title') return;
      renderPreview();
    } else if (e.target.id === 'pasteClass') $('newClassBox').hidden = e.target.value !== '__new';
  });
  document.addEventListener('input', (e) => { const d = e.target.dataset || {}; if (d.pv != null && d.f === 'title') ui.preview[Number(d.pv)].title = e.target.value; });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('.step-form');
    if (!f) return;
    e.preventDefault();
    const inp = f.querySelector('input'), text = inp.value.trim(), g = findGoal(f.dataset.goal);
    if (!text || !g) return;
    g.steps = g.steps || []; g.steps.push({ id: uid('s'), text, done: false }); g.updated = Date.now(); persist(); renderGoals();
    const again = document.querySelector(`.step-form[data-goal="${g.id}"] input`); if (again) again.focus();
  });
  document.addEventListener('click', (e) => {
    const t = e.target;
    const d = t.closest('[data-done]'); if (d) setDone(d.dataset.done, true);
    const r = t.closest('[data-remove]'); if (r) removeTask(r.dataset.remove);
    const m = t.closest('[data-mood]'); if (m) { saveReflection({ mood: Number(m.dataset.mood) }); renderReflection(ui.week); renderWeekTabs(); }
    const p = t.closest('[data-prod]'); if (p) { saveReflection({ prod: Number(p.dataset.prod) }); renderReflection(ui.week); }
    const sh = t.closest('[data-show]'); if (sh) { ui.show = sh.dataset.show; render(); }
    const gr = t.closest('[data-goal-remove]');
    if (gr && confirm('Delete this goal?')) { saved.goals = saved.goals.filter((g) => g.id !== gr.dataset.goalRemove); saved.removed[gr.dataset.goalRemove] = Date.now(); persist(); renderGoals(); }
    const sr = t.closest('[data-step-remove]');
    if (sr) { const [gid, sid] = sr.dataset.stepRemove.split(':'); const g = findGoal(gid); if (g) { g.steps = g.steps.filter((s) => s.id !== sid); g.updated = Date.now(); persist(); renderGoals(); } }
  });
  $('rWent').addEventListener('input', (e) => { clearTimeout(reflTimer); $('rSaved').textContent = 'Saving…'; reflTimer = setTimeout(() => saveReflection({ went: e.target.value }), 400); });
  $('rBetter').addEventListener('input', (e) => { clearTimeout(reflTimer); $('rSaved').textContent = 'Saving…'; reflTimer = setTimeout(() => saveReflection({ better: e.target.value }), 400); });
  $('prevWeek').addEventListener('click', () => go('#week-' + clampWeek(ui.week - 1)));
  $('nextWeek').addEventListener('click', () => go('#week-' + clampWeek(ui.week + 1)));
  $('hideDone').addEventListener('change', (e) => { ui.hideDone = e.target.checked; render(); });
  $('addForm').addEventListener('submit', addTask);
  $('goalForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('gTitle').value.trim();
    if (!title) return;
    saved.goals.push({ id: uid('goal'), title, kind: $('gKind').value, date: $('gDate').value || null, why: $('gWhy').value.trim(), steps: [], created: Date.now() });
    persist();
    $('gTitle').value = ''; $('gDate').value = ''; $('gWhy').value = '';
    renderGoals(); toast('Goal added. You\'ve got this ✿');
  });
  $('btnParse').addEventListener('click', parsePaste);
  $('btnImport').addEventListener('click', importPreview);
  $('btnDownload').addEventListener('click', downloadPicture);
  $('celebrateClose').addEventListener('click', () => { $('celebrate').hidden = true; if ($('celebrate').dataset.finished) go('#home'); });

  // Keep every open tab in step: when another tab saves, reload what it saved and redraw.
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE || !e.newValue) return;
    try {
      const fresh = JSON.parse(e.newValue);
      Object.keys(saved).forEach((k) => delete saved[k]);
      Object.assign(saved, BLANK(), fresh);
      refresh(); render();
    } catch (err) { /* ignore a bad write */ }
  });

  // ---------- sync between devices ----------
  const SYNC_LABEL = { signedOut: 'Sync', syncing: 'Syncing…', synced: 'Synced', offline: 'Offline', error: 'Sync problem' };
  function showSync(stateName, detail) {
    const P = window.PBPSync;
    const on = P && P.isReady();
    $('btnSync').hidden = !on;
    if (!on) return;
    $('btnSync').dataset.state = stateName;
    $('syncLabel').textContent = SYNC_LABEL[stateName] || 'Sync';
    const signedIn = stateName !== 'signedOut';
    $('syncOut').hidden = signedIn; $('syncIn').hidden = !signedIn;
    $('syncWho').textContent = P.email();
    $('syncState').textContent = stateName === 'synced' ? 'Everything is saved online.' : stateName === 'syncing' ? 'Saving…'
      : stateName === 'offline' ? 'You\'re offline. Changes are saved here and will sync when you\'re back online.'
      : stateName === 'error' ? 'Couldn\'t reach the sync service' + (detail ? ' (' + detail + ')' : '') + '. Changes are still saved here.' : '';
  }
  const openSync = () => { $('syncMsg').textContent = ''; $('syncDialog').hidden = false; };
  const closeSync = () => { $('syncDialog').hidden = true; };
  async function doAuth(kind) {
    const email = $('syncEmail').value.trim(), pass = $('syncPass').value;
    if (!email || pass.length < 6) { $('syncMsg').textContent = 'Enter your email and a password of at least 6 characters.'; return; }
    $('syncMsg').textContent = kind === 'up' ? 'Creating your account…' : 'Signing in…';
    try {
      await (kind === 'up' ? window.PBPSync.signUp(email, pass) : window.PBPSync.signIn(email, pass));
      $('syncPass').value = ''; $('syncMsg').textContent = '';
      closeSync(); toast('Synced! Sign in on your other devices too ✿');
    } catch (err) { $('syncMsg').textContent = (err && err.message) || 'Something went wrong. Try again.'; }
  }
  $('btnSync').addEventListener('click', openSync);
  $('syncClose').addEventListener('click', closeSync);
  $('syncDialog').addEventListener('click', (e) => { if (e.target === $('syncDialog')) closeSync(); });
  $('syncForm').addEventListener('submit', (e) => { e.preventDefault(); doAuth('in'); });
  $('syncSignUp').addEventListener('click', () => doAuth('up'));
  $('syncNowBtn').addEventListener('click', () => window.PBPSync.syncNow());
  $('syncSignOut').addEventListener('click', async () => { await window.PBPSync.signOut(); toast('Signed out. Your progress stays on this device.'); });
  if (window.PBPSync) window.PBPSync.init({ getState: () => JSON.parse(JSON.stringify(saved)), setState: applyState, onStatus: showSync });

  readHash();
  render();
})();
