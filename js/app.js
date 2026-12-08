/* Piece by Piece: Jordan's Fall 2026 planner.
 * Coursework comes built in (js/data.js). Check-marks, added tasks and weekly
 * reflections are saved in this browser only (localStorage).
 */
(function () {
  'use strict';

  const DATA = window.PBP_DATA;
  const S = window.PBPScenes;
  const STORE = 'pbp-fall2026-v1';
  const TYPES = { assignment: 'Assignment', exam: 'Exam', quiz: 'Quiz', project: 'Project', reading: 'Reading', study: 'Study', meeting: 'Meeting', other: 'Lab / other' };
  const FACES = [
    { v: 1, e: '😣', label: 'Rough week' },
    { v: 2, e: '😕', label: 'Not great' },
    { v: 3, e: '😐', label: 'Okay' },
    { v: 4, e: '🙂', label: 'Good week' },
    { v: 5, e: '🥰', label: 'Amazing week' },
  ];
  const SEED = 260235;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
  const course = (id) => DATA.courses.find((c) => c.id === id);
  const isAssess = (t) => t.type === 'exam' || t.type === 'quiz';

  // ---------- saved state ----------
  let saved = { done: {}, custom: [], hidden: [], reflections: {} };
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (s) saved = Object.assign(saved, s); } catch (e) { /* fresh start */ }
  const persist = () => localStorage.setItem(STORE, JSON.stringify(saved));
  // When the built-in coursework is reset (new data version), clear old check-marks
  // but keep added tasks and weekly reflections.
  if ((saved.dataVersion || 1) !== (DATA.version || 1)) {
    saved.done = {};
    saved.dataVersion = DATA.version || 1;
    persist();
  }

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
  const ui = { view: 'home', week: currentWeek(), hideDone: false, flash: null };
  function readHash() {
    const m = location.hash.match(/^#week-(\d+)$/);
    if (m) { ui.view = 'week'; ui.week = clampWeek(Number(m[1])); } else ui.view = 'home';
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  window.addEventListener('hashchange', () => { readHash(); render(); window.scrollTo({ top: 0 }); });

  // ---------- render ----------
  function render() {
    const total = TASKS.length, done = TASKS.filter((t) => t.done).length;
    $('overallBar').style.width = total ? (100 * done / total) + '%' : '0%';
    $('overallText').textContent = `${done} / ${total} done`;
    renderTabs();
    $('homeView').hidden = ui.view !== 'home';
    $('weekView').hidden = ui.view !== 'week';
    if (ui.view === 'home') renderHome(); else renderWeek();
  }

  function renderTabs() {
    const cw = rawWeekOf(today());
    let h = `<a href="#home" class="tab home-tab ${ui.view === 'home' ? 'active' : ''}">&#9829; Big picture</a>`;
    for (let w = 1; w <= WEEKS; w++) {
      const ts = tasksIn(w), d = ts.filter((t) => t.done).length;
      const exam = ts.some((t) => t.type === 'exam' && !t.done);
      const mood = saved.reflections[w] && saved.reflections[w].mood;
      const face = mood ? FACES[mood - 1].e : '';
      h += `<a href="#week-${w}" class="tab ${ui.view === 'week' && ui.week === w ? 'active' : ''} ${w === cw ? 'now' : ''} ${weekDone(w) ? 'complete' : ''}" title="Week ${w}: ${d}/${ts.length} done">` +
        `<span class="tab-name">Wk ${w}</span><span class="tab-sub">${weekDone(w) ? '&#9829;' : `${d}/${ts.length}`}${exam ? ' <i class="exam-dot" title="Exam this week"></i>' : ''}${face ? ' ' + face : ''}</span></a>`;
    }
    const nav = $('tabs');
    nav.innerHTML = h;
    const act = nav.querySelector('.active') || nav.querySelector('.now');
    if (act) {
      const left = act.offsetLeft - nav.clientWidth / 2 + act.clientWidth / 2;
      nav.scrollTo({ left: Math.max(0, left) });
    }
  }

  const WEEK_PX = 300;
  function renderHome() {
    $('pano').innerHTML = S.render({ weeks: WEEKS, from: 0, to: WEEKS - 1, reveal: (i) => revealFor(i, false), seed: SEED, ariaLabel: 'The whole semester picture' });
    $('pano').style.width = $('panoLabels').style.width = (WEEKS * WEEK_PX) + 'px';
    let labels = '';
    for (let w = 1; w <= WEEKS; w++) {
      const r = saved.reflections[w];
      labels += `<a href="#week-${w}" class="${weekDone(w) ? 'complete' : ''}"><b>Week ${w}</b><span>${weekDone(w) ? esc(S.themeName(w - 1, WEEKS)) : fmtShort(weekStart(w))}</span>${r && r.mood ? `<span class="mood">${FACES[r.mood - 1].e}</span>` : ''}</a>`;
    }
    $('panoLabels').innerHTML = labels;
    const sc = $('panoScroll');
    sc.scrollLeft = Math.max(0, (currentWeek() - 1) * WEEK_PX - sc.clientWidth / 2 + WEEK_PX / 2);

    const total = TASKS.length, done = TASKS.filter((t) => t.done).length;
    const as = TASKS.filter(isAssess), asDone = as.filter((t) => t.done).length;
    let full = 0;
    for (let w = 1; w <= WEEKS; w++) if (weekDone(w)) full++;
    $('bigSub').textContent = `${DATA.semester.name} · ${full} of ${WEEKS} pictures complete`;
    const stat = (v, of, label) => `<div class="stat"><b>${v}${of != null ? `<small> / ${of}</small>` : ''}</b><span>${label}</span></div>`;
    $('stats').innerHTML = stat(done, total, 'tasks finished') + stat(full, WEEKS, 'weeks complete') + stat(asDone, as.length, 'exams & quizzes done') + stat(total ? Math.round(100 * done / total) + '%' : '0%', null, 'of the picture uncovered');

    // this week
    const cw = currentWeek(), ts = tasksIn(cw), d = ts.filter((t) => t.done).length;
    const next = ts.filter((t) => !t.done).sort(byDue).slice(0, 4);
    $('thisWeekCard').innerHTML = `<h2>This week · Week ${cw}</h2>` +
      `<a class="tw-pic" href="#week-${cw}">${S.render({ weeks: WEEKS, from: cw - 1, to: cw - 1, reveal: (i) => revealFor(i, false), seed: SEED })}</a>` +
      `<div class="meter"><div class="bar"><span style="width:${ts.length ? 100 * d / ts.length : 0}%"></span></div><span>${d} of ${ts.length} pieces</span></div>` +
      (next.length ? `<ul class="next-list">${next.map((t) => `<li style="--c:${courseColor(t)}"><span class="dot"></span>${pills(t)}${esc(t.title)} <small>${dueText(t)}</small></li>`).join('')}</ul>` : '<p class="muted">Everything is done this week!</p>') +
      `<a class="btn" href="#week-${cw}">Open week ${cw}</a>`;

    // upcoming exams & quizzes
    const td = today();
    const up = TASKS.filter((t) => isAssess(t) && !t.done && (t.due ? parseD(t.due) >= td : weekStart(t.week + 1) > td)).sort(byDue).slice(0, 6);
    $('upcoming').innerHTML = up.length ? up.map(assessItem).join('') : '<li class="empty">No exams or quizzes left. You did it!</li>';

    // catch up
    const late = TASKS.filter(isLate).sort(byDue);
    $('catchupCard').hidden = !late.length;
    $('catchup').innerHTML = late.slice(0, 8).map((t) =>
      `<li class="late-item" style="--c:${courseColor(t)}"><span class="mini-text"><b>${esc(t.title)}</b><small>${esc(courseName(t))} · Week ${t.week}${t.due ? ' · was due ' + fmtShort(parseD(t.due)) : ''}</small></span>` +
      `<span class="late-actions"><button type="button" class="btn small" data-done="${t.id}">Done</button><a class="btn ghost small" href="#week-${t.week}">Open</a></span></li>`).join('') +
      (late.length > 8 ? `<li class="muted small">and ${late.length - 8} more</li>` : '');
  }

  function renderWeek() {
    const w = ui.week, i = w - 1;
    const start = weekStart(w);
    $('weekTitle').textContent = `Week ${w}` + (w === rawWeekOf(today()) ? ' ♥ now' : '');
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
    $('sceneName').innerHTML = complete ? `Picture complete: <b>${esc(S.themeName(i, WEEKS))}</b> &#9829;` : 'Finish everything this week to see the whole picture.';
    $('sceneName').classList.toggle('done', complete);

    // tasks grouped by day
    let list = tasksIn(w);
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
      : `<p class="empty">${tasksIn(w).length ? 'Everything here is finished. ♥' : 'Nothing planned this week yet.'}</p>`;

    // exams this week
    const as = tasksIn(w).filter(isAssess).sort(byDue);
    $('weekAssess').innerHTML = as.length ? as.map(assessItem).join('') : '<li class="empty">No exams or quizzes this week.</li>';

    // by class
    const byC = DATA.courses.map((c) => ({ c, ts: tasksIn(w).filter((t) => t.c === c.id) })).filter((x) => x.ts.length);
    $('weekCourses').innerHTML = byC.map(({ c, ts: cts }) => {
      const cd = cts.filter((t) => t.done).length;
      return `<li style="--c:${c.color}"><div class="cs-head"><span class="dot"></span><b>${esc(c.name)}</b><small class="muted">${esc(c.full)}</small><span class="count">${cd}/${cts.length}</span></div><div class="bar thin"><span style="width:${100 * cd / cts.length}%"></span></div></li>`;
    }).join('');

    renderReflection(w);
  }

  function renderReflection(w) {
    const r = saved.reflections[w] || {};
    $('faces').innerHTML = FACES.map((f) =>
      `<button type="button" role="radio" aria-checked="${r.mood === f.v}" class="face ${r.mood === f.v ? 'picked' : ''}" data-mood="${f.v}" title="${f.label}"><span>${f.e}</span><small>${f.label}</small></button>`).join('');
    $('rWent').value = r.went || '';
    $('rBetter').value = r.better || '';
    $('rSaved').textContent = r.updated ? 'Saved ♥' : '';
  }

  // ---------- pieces of markup ----------
  const courseColor = (t) => (course(t.c) || { color: '#c9a3b8' }).color;
  const courseName = (t) => (course(t.c) || { name: 'Personal' }).name;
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
    return `<li class="task ${t.done ? 'is-done' : ''} ${t.type} ${isLate(t) ? 'late' : ''}" style="--c:${courseColor(t)}">` +
      `<label class="heart-check"><input type="checkbox" data-toggle="${t.id}" ${t.done ? 'checked' : ''} aria-label="Done: ${esc(t.title)}"><span aria-hidden="true">&#9829;</span></label>` +
      `<div class="task-body"><span class="task-title">${pills(t)}${esc(t.title)}</span>` +
      `<span class="task-meta"><span class="dot"></span>${esc(courseName(t))} · ${TYPES[t.type] || 'Task'}${t.due ? '' : (t.c === 'lab' ? ' · at your lab' : '')}${isLate(t) ? ' · <b>' + dueText(t) + '</b>' : ''}</span>` +
      (t.notes ? `<span class="task-notes">${esc(t.notes)}</span>` : '') + `</div>` +
      `<button type="button" class="remove" data-remove="${t.id}" aria-label="Remove ${esc(t.title)}" title="Remove">&times;</button></li>`;
  }
  function assessItem(t) {
    const when = t.due ? parseD(t.due) : null;
    const diff = when ? daysBetween(today(), when) : null;
    const count = t.done ? 'Done ♥' : when ? (diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff < 0 ? 'Past' : `${diff} days`) : `Week ${t.week}`;
    return `<li><a class="assess ${t.type} ${t.done ? 'is-done' : ''}" href="#week-${t.week}" style="--c:${courseColor(t)}">` +
      `<span class="countdown ${diff != null && diff >= 0 && diff <= 3 && !t.done ? 'soon' : ''}">${count}</span>` +
      `<span class="mini-text"><b>${esc(t.title)}</b><small><span class="pill ${t.type}">${TYPES[t.type]}</span>${esc(courseName(t))}${when ? ' · ' + fmtDay(when) : ''}</small></span></a></li>`;
  }

  // ---------- actions ----------
  function setDone(id, on) {
    const before = TASKS.find((t) => t.id === id);
    if (!before) return;
    const w = before.week, wasComplete = weekDone(w);
    saved.done[id] = on; persist(); refresh();
    if (on) ui.flash = { week: w, id };
    render();
    if (on && !wasComplete && weekDone(w)) celebrate(w);
    else if (on) {
      const left = tasksIn(w).filter((t) => !t.done).length;
      toast(left ? `A new piece! ${left} to go this week ♥` : 'Done!');
    }
  }

  function celebrate(w) {
    const finished = TASKS.every((t) => t.done);
    $('celebrateEyebrow').textContent = finished ? 'Semester complete' : `Week ${w} complete`;
    $('celebrateTitle').textContent = finished ? 'You finished the whole semester!' : `You uncovered ${S.themeName(w - 1, WEEKS)}`;
    $('celebratePic').innerHTML = S.render({ weeks: WEEKS, from: w - 1, to: w - 1, seed: SEED });
    $('celebrate').hidden = false;
    $('celebrate').dataset.finished = finished ? '1' : '';
    const box = $('celebrate');
    box.querySelectorAll('.confetti').forEach((e) => e.remove());
    for (let k = 0; k < 50; k++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.textContent = ['♥', '✿', '★', '♥'][k % 4];
      s.style.left = Math.random() * 100 + 'vw';
      s.style.color = ['#ff4f9a', '#ff9cc2', '#ff7a8a', '#ffd166'][k % 4];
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
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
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
    const t = { id: 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), created: Date.now(), title, c: $('fCourse').value || null, type: $('fType').value, week };
    if (due) t.due = due;
    saved.custom.push(t); persist(); refresh();
    $('fTitle').value = ''; $('fDue').value = '';
    if (week !== ui.week) { toast(`Added to week ${week}`); go('#week-' + week); } else { toast('Added! A new piece is hiding in the picture.'); render(); }
  }

  function removeTask(id) {
    const t = TASKS.find((x) => x.id === id);
    if (!t || !confirm(`Remove "${t.title}"?`)) return;
    if (t.custom) saved.custom = saved.custom.filter((x) => x.id !== id);
    else saved.hidden.push(id);
    delete saved.done[id];
    persist(); refresh(); render();
  }

  let reflTimer;
  function saveReflection(patch) {
    const w = ui.week;
    saved.reflections[w] = Object.assign({}, saved.reflections[w], patch, { updated: Date.now() });
    persist();
    $('rSaved').textContent = 'Saved ♥';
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
  $('fCourse').innerHTML = DATA.courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '<option value="">Personal</option>';
  $('fType').innerHTML = Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('fType').value = 'study';

  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.toggle) setDone(e.target.dataset.toggle, e.target.checked); });
  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-done]'); if (d) setDone(d.dataset.done, true);
    const r = e.target.closest('[data-remove]'); if (r) removeTask(r.dataset.remove);
    const f = e.target.closest('[data-mood]');
    if (f) { saveReflection({ mood: Number(f.dataset.mood) }); renderReflection(ui.week); renderTabs(); }
  });
  $('rWent').addEventListener('input', (e) => { clearTimeout(reflTimer); $('rSaved').textContent = 'Saving…'; reflTimer = setTimeout(() => saveReflection({ went: e.target.value }), 400); });
  $('rBetter').addEventListener('input', (e) => { clearTimeout(reflTimer); $('rSaved').textContent = 'Saving…'; reflTimer = setTimeout(() => saveReflection({ better: e.target.value }), 400); });
  $('prevWeek').addEventListener('click', () => go('#week-' + clampWeek(ui.week - 1)));
  $('nextWeek').addEventListener('click', () => go('#week-' + clampWeek(ui.week + 1)));
  $('hideDone').addEventListener('change', (e) => { ui.hideDone = e.target.checked; render(); });
  $('addForm').addEventListener('submit', addTask);
  $('btnDownload').addEventListener('click', downloadPicture);
  $('celebrateClose').addEventListener('click', () => { $('celebrate').hidden = true; if ($('celebrate').dataset.finished) go('#home'); });

  readHash();
  render();
})();
