/* Piece by Piece: weekly planner where finished tasks uncover a picture. */
(function () {
  'use strict';

  const STORE = 'piece-by-piece-v1';
  const S = window.PBPScenes;
  const TYPES = {
    assignment: 'Assignment',
    exam: 'Exam',
    quiz: 'Quiz',
    project: 'Project',
    reading: 'Reading',
    study: 'Study session',
    meeting: 'Meeting',
    other: 'Other',
  };
  const COLORS = ['#5b5bd6', '#e0569b', '#1f9e89', '#e08a00', '#3b82c4', '#8a5cd1', '#c2553a', '#4c9a2a'];
  const $ = (id) => document.getElementById(id);

  // ---------- dates ----------
  const DAY = 864e5;
  function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function daysBetween(a, b) { return Math.round((b - a) / DAY); }
  function mondayOf(d) { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  const fmtShort = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtDay = (d) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  // ---------- state ----------
  let state = load();
  const ui = { view: 'week', week: 1, filterCourse: 'all', filterType: 'all', hideDone: false, flash: null, editing: null };

  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && s.semester && Array.isArray(s.tasks)) return s; } catch (e) { /* ignore */ }
    return null;
  }
  function save() { localStorage.setItem(STORE, JSON.stringify(state)); }
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  const weeks = () => state.semester.weeks;
  const weekStart = (w) => addDays(parseD(state.semester.start), (w - 1) * 7);
  const weekOfDate = (d) => Math.floor(daysBetween(parseD(state.semester.start), d) / 7) + 1;
  const clampWeek = (w) => Math.max(1, Math.min(weeks(), w));
  const currentWeek = () => clampWeek(weekOfDate(today()));
  const semesterOver = () => weekOfDate(today()) > weeks();
  const course = (id) => state.courses.find((c) => c.id === id);
  const isAssessment = (t) => t.type === 'exam' || t.type === 'quiz';
  const tasksIn = (w) => state.tasks.filter((t) => t.week === w);
  // Stable order so each task keeps the same puzzle pieces.
  const pieceOrder = (w) => tasksIn(w).slice().sort((a, b) => (a.created || 0) - (b.created || 0) || (a.id < b.id ? -1 : 1));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function isOverdue(t) {
    if (t.done) return false;
    if (t.due) return parseD(t.due) < today();
    return weekStart(t.week + 1) <= today();
  }
  function weekDone(w) { const ts = tasksIn(w); return ts.length > 0 && ts.every((t) => t.done); }

  // How a week's picture should look right now.
  function revealFor(i, withLabels) {
    const w = i + 1;
    const ts = pieceOrder(w);
    if (ts.length === 0) {
      // An empty week that is already over counts as a free week.
      if (weekStart(w + 1) <= today()) return { mode: 'full' };
      return { mode: 'hidden', label: withLabels ? 'Add tasks to start this picture' : '' };
    }
    if (ts.every((t) => t.done)) return { mode: 'full' };
    const cells = S.tiles(i, ts.length, state.seed);
    const revealed = new Set();
    ts.forEach((t, k) => { if (t.done) revealed.add(k); });
    return { mode: 'tiles', cells, revealed, labels: withLabels ? ts.map((t) => esc(t.title)) : null };
  }

  // ---------- rendering ----------
  function render() {
    if (!state) return;
    $('semTitle').textContent = state.semester.name;
    const total = state.tasks.length, done = state.tasks.filter((t) => t.done).length;
    $('overallBar').style.width = total ? (100 * done / total) + '%' : '0%';
    $('overallText').textContent = `${done} of ${total} done`;
    renderStrip();
    if (ui.view === 'week') {
      $('weekView').hidden = false; $('sceneView').hidden = true;
      renderWeek(); renderAssessments(); renderOverdue(); renderCourses();
    } else {
      $('weekView').hidden = true; $('sceneView').hidden = false;
      renderScene();
    }
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.view === ui.view));
  }

  function renderStrip() {
    const cw = weekOfDate(today());
    let html = '';
    for (let w = 1; w <= weeks(); w++) {
      const ts = tasksIn(w), d = ts.filter((t) => t.done).length;
      const exams = ts.filter((t) => t.type === 'exam').length, quizzes = ts.filter((t) => t.type === 'quiz').length;
      const thumb = S.render({ weeks: weeks(), from: w - 1, to: w - 1, reveal: (i) => revealFor(i, false), seed: state.seed, className: 'thumb', ariaLabel: `Week ${w} picture` });
      const cls = ['chip', w === ui.week ? 'selected' : '', w === cw ? 'current' : '', weekDone(w) ? 'complete' : ''].join(' ');
      html += `<button type="button" class="${cls}" data-week="${w}" title="Week ${w}: ${d}/${ts.length} done">` +
        `<span class="chip-top"><b>W${w}</b><span>${fmtShort(weekStart(w))}</span></span>${thumb}` +
        `<span class="chip-bottom">${exams ? `<span class="pill exam">${exams} exam${exams > 1 ? 's' : ''}</span>` : ''}${quizzes ? `<span class="pill quiz">${quizzes} quiz${quizzes > 1 ? 'zes' : ''}</span>` : ''}${!exams && !quizzes ? `<span class="chip-count">${d}/${ts.length}</span>` : ''}</span></button>`;
    }
    const strip = $('weekStrip');
    strip.innerHTML = html;
    const sel = strip.querySelector('.selected');
    if (sel && !strip.dataset.scrolled) { sel.scrollIntoView({ block: 'nearest', inline: 'center' }); strip.dataset.scrolled = '1'; }
  }

  function renderWeek() {
    const w = ui.week, i = w - 1;
    const start = weekStart(w), end = addDays(start, 6);
    $('weekTitle').textContent = `Week ${w}` + (w === weekOfDate(today()) ? ' · this week' : '');
    $('weekDates').textContent = `${fmtDay(start)} – ${fmtDay(end)}`;
    $('prevWeek').disabled = w <= 1; $('nextWeek').disabled = w >= weeks();

    const ts = pieceOrder(w);
    const doneN = ts.filter((t) => t.done).length;
    let flash = null;
    if (ui.flash && ui.flash.week === w) {
      const k = ts.findIndex((t) => t.id === ui.flash.id);
      if (k >= 0 && ts.length) flash = S.tiles(i, ts.length, state.seed).filter((c) => c.owner === k);
      ui.flash = null;
    }
    $('picture').innerHTML = S.render({ weeks: weeks(), from: i, to: i, reveal: (j) => revealFor(j, true), flash, seed: state.seed, className: 'big', ariaLabel: `Week ${w} picture` });
    $('pieceBar').style.width = ts.length ? (100 * doneN / ts.length) + '%' : '0%';
    $('pieceText').textContent = ts.length ? `${doneN} of ${ts.length} pieces uncovered` : 'No tasks yet';
    const complete = weekDone(w);
    $('sceneName').innerHTML = complete
      ? `Picture complete: <b>${esc(S.themeName(i, weeks()))}</b>`
      : ts.length ? 'Finish every task this week to see the whole picture.' : 'Add this week\'s tasks below. Each one hides a piece of the picture.';
    $('sceneName').classList.toggle('done', complete);

    // task list
    let list = tasksIn(w).filter((t) =>
      (ui.filterCourse === 'all' || t.courseId === ui.filterCourse) &&
      (ui.filterType === 'all' || t.type === ui.filterType || (ui.filterType === 'assess' && isAssessment(t))) &&
      (!ui.hideDone || !t.done));
    list.sort((a, b) => (a.done - b.done) || ((b.priority === 'high') - (a.priority === 'high')) || (isAssessment(b) - isAssessment(a)) || ((a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0));
    const td = today();
    $('taskList').innerHTML = list.length ? list.map((t) => {
      const c = course(t.courseId);
      let dueTxt = '';
      if (t.due) {
        const dd = parseD(t.due), diff = daysBetween(td, dd);
        dueTxt = fmtDay(dd) + (t.done ? '' : diff === 0 ? ' · today' : diff === 1 ? ' · tomorrow' : diff < 0 ? ` · ${-diff} day${diff === -1 ? '' : 's'} late` : diff <= 7 ? ` · in ${diff} days` : '');
      }
      return `<li class="task ${t.done ? 'is-done' : ''} ${t.type} ${t.priority === 'high' ? 'high' : ''} ${isOverdue(t) ? 'late' : ''}" style="--course:${c ? c.color : '#9aa0a8'}">` +
        `<label class="tick"><input type="checkbox" data-toggle="${t.id}" ${t.done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} done"><span></span></label>` +
        `<button type="button" class="task-body" data-edit="${t.id}">` +
        `<span class="task-title">${isAssessment(t) ? `<span class="pill ${t.type}">${TYPES[t.type]}</span>` : ''}${t.priority === 'high' ? '<span class="pill high">High</span>' : ''}${esc(t.title)}</span>` +
        `<span class="task-meta">${c ? `<span class="dot"></span>${esc(c.name)}` : 'No course'} · ${TYPES[t.type] || 'Task'}${dueTxt ? ' · ' + dueTxt : ''}${t.notes ? ' · has notes' : ''}</span>` +
        `</button></li>`;
    }).join('') : `<li class="empty">${tasksIn(w).length ? 'Nothing matches these filters.' : 'No tasks for this week yet. Add your assignments, readings, quizzes and exams above.'}</li>`;
  }

  function renderAssessments() {
    const td = today();
    const up = state.tasks.filter((t) => isAssessment(t) && !t.done && (t.due ? parseD(t.due) >= td : weekStart(t.week + 1) > td))
      .sort((a, b) => (a.due ? parseD(a.due) : weekStart(a.week)) - (b.due ? parseD(b.due) : weekStart(b.week))).slice(0, 6);
    $('assessments').innerHTML = up.length ? up.map((t) => {
      const c = course(t.courseId);
      const when = t.due ? parseD(t.due) : null;
      const diff = when ? daysBetween(td, when) : null;
      const count = when ? (diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : `${diff} days`) : `Week ${t.week}`;
      return `<li><button type="button" class="mini ${t.type}" data-goto="${t.week}" style="--course:${c ? c.color : '#9aa0a8'}">` +
        `<span class="countdown ${diff != null && diff <= 3 ? 'soon' : ''}">${count}</span>` +
        `<span class="mini-text"><b>${esc(t.title)}</b><small><span class="pill ${t.type}">${TYPES[t.type]}</span> ${c ? esc(c.name) : ''}${when ? ' · ' + fmtDay(when) : ''}</small></span></button></li>`;
    }).join('') : '<li class="empty">No exams or quizzes coming up. Add one with the type set to Exam or Quiz.</li>';
  }

  function renderOverdue() {
    const od = state.tasks.filter(isOverdue).sort((a, b) => a.week - b.week);
    $('overdueCard').hidden = od.length === 0;
    $('overdue').innerHTML = od.slice(0, 8).map((t) => {
      const c = course(t.courseId);
      return `<li class="od"><span class="mini-text"><b>${esc(t.title)}</b><small>${c ? esc(c.name) + ' · ' : ''}Week ${t.week}${t.due ? ' · was due ' + fmtShort(parseD(t.due)) : ''}</small></span>` +
        `<span class="od-actions"><button type="button" class="ghost small" data-done="${t.id}">Done</button><button type="button" class="ghost small" data-move="${t.id}">Move to this week</button></span></li>`;
    }).join('') + (od.length > 8 ? `<li class="muted small-text">and ${od.length - 8} more</li>` : '');
  }

  function renderCourses() {
    const td = today();
    $('courseStats').innerHTML = state.courses.length ? state.courses.map((c) => {
      const ts = state.tasks.filter((t) => t.courseId === c.id), d = ts.filter((t) => t.done).length;
      const next = ts.filter((t) => isAssessment(t) && !t.done && t.due && parseD(t.due) >= td).sort((a, b) => (a.due < b.due ? -1 : 1))[0];
      return `<li style="--course:${c.color}"><div class="cs-head"><span class="dot"></span><b>${esc(c.name)}</b><span class="muted">${d}/${ts.length}</span></div>` +
        `<div class="bar thin"><span style="width:${ts.length ? (100 * d / ts.length) : 0}%"></span></div>` +
        `${next ? `<small>Next: <span class="pill ${next.type}">${TYPES[next.type]}</span> ${esc(next.title)}, ${fmtDay(parseD(next.due))}</small>` : ''}</li>`;
    }).join('') : '<li class="empty">Add your courses in Settings.</li>';
  }

  function renderScene() {
    const n = weeks();
    $('panorama').innerHTML = S.render({ weeks: n, from: 0, to: n - 1, reveal: (i) => revealFor(i, false), seed: state.seed, className: 'pano', ariaLabel: 'The whole semester scene' });
    $('panorama').style.width = (n * 260) + 'px';
    let labels = '';
    for (let w = 1; w <= n; w++) labels += `<span>${weekDone(w) || (tasksIn(w).length === 0 && weekStart(w + 1) <= today()) ? esc(S.themeName(w - 1, n)) : 'Week ' + w}</span>`;
    $('panoramaLabels').innerHTML = labels;
    $('panoramaLabels').style.width = (n * 260) + 'px';

    const total = state.tasks.length, done = state.tasks.filter((t) => t.done).length;
    const asmt = state.tasks.filter(isAssessment), asmtDone = asmt.filter((t) => t.done).length;
    let fullWeeks = 0;
    for (let w = 1; w <= n; w++) if (weekDone(w)) fullWeeks++;
    const allDone = total > 0 && done === total;
    $('sceneTitle').textContent = allDone || semesterOver() ? `${state.semester.name}: the whole picture` : 'Your semester scene so far';
    $('sceneSub').textContent = allDone
      ? 'Every task finished. This is the semester you built, piece by piece.'
      : semesterOver() ? 'The semester is over. Here is everything you uncovered.' : 'Each week adds its picture to this landscape. Finish a week to see its part in full.';
    $('sceneStats').innerHTML =
      stat(done, 'tasks finished', total) + stat(fullWeeks, 'weeks fully uncovered', n) + stat(asmtDone, 'exams & quizzes done', asmt.length) +
      stat(total ? Math.round(100 * done / total) + '%' : '0%', 'of the scene uncovered');
  }
  const stat = (v, label, of) => `<div class="stat"><b>${v}${of != null ? `<small> / ${of}</small>` : ''}</b><span>${label}</span></div>`;

  // ---------- actions ----------
  function toggle(id, on) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    const wasComplete = weekDone(t.week);
    t.done = on; t.doneAt = on ? Date.now() : null;
    save();
    if (on) ui.flash = { week: t.week, id: t.id };
    render();
    if (on && !wasComplete && weekDone(t.week)) celebrate(t.week);
    else if (on) toast(`Piece uncovered. ${tasksIn(t.week).filter((x) => !x.done).length} to go this week.`);
  }

  function celebrate(w) {
    const n = weeks();
    const finished = state.tasks.length && state.tasks.every((t) => t.done);
    $('celebrateEyebrow').textContent = finished ? 'Semester complete' : `Week ${w} complete`;
    $('celebrateTitle').textContent = finished ? 'You finished everything. Go see your whole scene!' : `You uncovered ${S.themeName(w - 1, n)}`;
    $('celebratePic').innerHTML = S.render({ weeks: n, from: w - 1, to: w - 1, seed: state.seed, className: 'big' });
    $('celebrate').hidden = false;
    $('celebrate').dataset.finished = finished ? '1' : '';
    confetti();
  }
  function confetti() {
    const box = $('celebrate');
    box.querySelectorAll('.confetti').forEach((e) => e.remove());
    for (let i = 0; i < 60; i++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.style.left = Math.random() * 100 + 'vw';
      s.style.background = COLORS[i % COLORS.length];
      s.style.animationDelay = Math.random() * 0.6 + 's';
      s.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
      s.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(s);
    }
  }

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function weekForDue(due, fallback) {
    if (!due) return fallback;
    const w = weekOfDate(parseD(due));
    if (w < 1 || w > weeks()) toast('That date is outside the semester, so it was put in the nearest week.');
    return clampWeek(w);
  }

  function addTask(e) {
    e.preventDefault();
    const title = $('fTitle').value.trim();
    if (!title) return;
    const due = $('fDue').value || null;
    const base = { title, courseId: $('fCourse').value || null, type: $('fType').value, priority: $('fPriority').value, notes: '', done: false };
    const firstWeek = weekForDue(due, ui.week);
    const copies = [];
    if ($('fRepeat').checked) {
      const until = Math.max(firstWeek, Number($('fRepeatUntil').value));
      for (let w = firstWeek; w <= until; w++) copies.push({ week: w, due: due ? iso(addDays(parseD(due), (w - firstWeek) * 7)) : null });
    } else copies.push({ week: firstWeek, due });
    const now = Date.now();
    copies.forEach((c, k) => state.tasks.push(Object.assign({ id: uid(), created: now + k }, base, c)));
    save();
    $('fTitle').value = ''; $('fDue').value = ''; $('fRepeat').checked = false; $('fRepeatUntil').disabled = true;
    if (firstWeek !== ui.week) { ui.week = firstWeek; toast(`Added to week ${firstWeek}, based on the due date.`); }
    else toast(copies.length > 1 ? `Added to weeks ${copies[0].week}–${copies[copies.length - 1].week}.` : 'Task added. A new piece is hiding in the picture.');
    render();
    $('fTitle').focus();
  }

  function openEdit(id) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    ui.editing = id;
    fillCourseSelect($('eCourse'), true); fillTypeSelect($('eType'), false); fillWeekSelect($('eWeek'));
    $('eTitle').value = t.title; $('eCourse').value = t.courseId || ''; $('eType').value = t.type;
    $('eDue').value = t.due || ''; $('eWeek').value = String(t.week); $('ePriority').value = t.priority || 'normal'; $('eNotes').value = t.notes || '';
    $('editDialog').showModal();
  }
  function saveEdit(e) {
    e.preventDefault();
    const t = state.tasks.find((x) => x.id === ui.editing);
    if (!t) return;
    t.title = $('eTitle').value.trim() || t.title;
    t.courseId = $('eCourse').value || null;
    t.type = $('eType').value;
    const due = $('eDue').value || null;
    t.week = due && due !== t.due ? weekForDue(due, t.week) : Number($('eWeek').value);
    t.due = due;
    t.priority = $('ePriority').value;
    t.notes = $('eNotes').value.trim();
    save();
    $('editDialog').close();
    render();
  }

  // ---------- selects ----------
  function fillCourseSelect(sel, allowNone) {
    sel.innerHTML = (allowNone ? '<option value="">No course</option>' : '') + state.courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  }
  function fillTypeSelect(sel, withAll) {
    sel.innerHTML = (withAll ? '<option value="all">All types</option><option value="assess">Exams &amp; quizzes</option>' : '') +
      Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  }
  function fillWeekSelect(sel) {
    let h = '';
    for (let w = 1; w <= weeks(); w++) h += `<option value="${w}">Week ${w} (${fmtShort(weekStart(w))})</option>`;
    sel.innerHTML = h;
  }
  function refreshForm() {
    fillCourseSelect($('fCourse'), true);
    if (state.courses.length) $('fCourse').value = state.courses[0].id;
    fillTypeSelect($('fType'), false);
    fillWeekSelect($('fRepeatUntil'));
    $('fRepeatUntil').value = String(weeks());
    $('filterCourse').innerHTML = '<option value="all">All courses</option>' + state.courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
    $('filterCourse').value = state.courses.some((c) => c.id === ui.filterCourse) ? ui.filterCourse : 'all';
    fillTypeSelect($('filterType'), true);
    $('filterType').value = ui.filterType;
  }

  // ---------- setup / settings ----------
  let draftCourses = [];
  function openSetup(first) {
    const sem = state ? state.semester : { name: '', start: iso(mondayOf(today())), weeks: 16 };
    draftCourses = state ? state.courses.map((c) => Object.assign({}, c)) : [];
    $('setupHeading').textContent = first ? 'Welcome to Piece by Piece' : 'Settings';
    $('setupIntro').hidden = !first;
    $('btnExport').hidden = !state;
    $('btnReset').hidden = !state;
    $('setupCancel').hidden = first;
    $('sName').value = sem.name; $('sStart').value = sem.start; $('sWeeks').value = sem.weeks;
    renderCourseEditor();
    $('setupDialog').showModal();
  }
  function renderCourseEditor() {
    $('courseEditor').innerHTML = draftCourses.map((c, k) =>
      `<li><input type="color" value="${c.color}" data-color="${k}" aria-label="Color for ${esc(c.name)}"><input value="${esc(c.name)}" data-name="${k}" maxlength="40" aria-label="Course name"><button type="button" class="ghost small" data-remove="${k}" aria-label="Remove ${esc(c.name)}">Remove</button></li>`).join('') ||
      '<li class="muted small-text">No courses yet.</li>';
  }
  function addDraftCourse() {
    const name = $('newCourse').value.trim();
    if (!name) return;
    draftCourses.push({ id: uid(), name, color: COLORS[draftCourses.length % COLORS.length] });
    $('newCourse').value = '';
    renderCourseEditor();
  }
  function saveSetup(e) {
    e.preventDefault();
    if ($('newCourse').value.trim()) addDraftCourse();
    const sem = { name: $('sName').value.trim() || 'My semester', start: $('sStart').value, weeks: Math.max(1, Math.min(30, Number($('sWeeks').value) || 16)) };
    const fresh = !state;
    if (fresh) state = { version: 1, seed: Math.floor(Math.random() * 1e6), semester: sem, courses: [], tasks: [] };
    state.semester = sem;
    state.courses = draftCourses.filter((c) => c.name.trim());
    state.tasks.forEach((t) => { t.week = clampWeek(t.week); });
    save();
    $('setupDialog').close();
    if (fresh) ui.week = currentWeek();
    ui.week = clampWeek(ui.week);
    refreshForm();
    render();
  }

  function loadSample() {
    if (state && state.tasks.length && !confirm('Replace your current planner with a sample semester?')) return;
    // Sample semester that is already 14 weeks in, so you can see pictures at every stage.
    const start = addDays(mondayOf(today()), -13 * 7);
    const C = [
      { id: uid(), name: 'BMIS 235', color: '#5b5bd6' },
      { id: uid(), name: 'ACCT 260', color: '#1f9e89' },
      { id: uid(), name: 'ECON 201', color: '#e0569b' },
      { id: uid(), name: 'MATH 148', color: '#e08a00' },
    ];
    const tasks = [];
    let created = 1;
    const add = (w, day, courseIdx, type, title, priority) => {
      const due = iso(addDays(start, (w - 1) * 7 + day));
      tasks.push({ id: uid(), created: created++, title, courseId: C[courseIdx].id, type, week: w, due, priority: priority || 'normal', notes: '', done: false });
    };
    for (let w = 1; w <= 16; w++) {
      add(w, 0, 0, 'reading', `Read chapter ${w} notes`);
      add(w, 2, 1, 'assignment', `Homework set ${w}`);
      add(w, 3, 3, 'assignment', `Problem set ${w}`);
      if (w % 2 === 0) add(w, 4, 2, 'reading', `Econ article response ${w / 2}`);
      if (w % 3 === 1) add(w, 4, 0, 'project', `Final project milestone ${Math.ceil(w / 3)}`);
      if (w % 4 === 2) add(w, 1, 1, 'quiz', `Accounting quiz ${Math.ceil(w / 4)}`);
      if (w === 5 || w === 11) add(w, 3, 3, 'quiz', `Math quiz ${w === 5 ? 1 : 2}`);
      if (w === 8) { add(w, 2, 2, 'exam', 'Econ midterm', 'high'); add(w, 3, 1, 'exam', 'Accounting midterm', 'high'); add(w, 1, 2, 'study', 'Study session: Econ midterm'); }
      if (w === 15) add(w, 4, 3, 'quiz', 'Math quiz 3');
      if (w === 16) { add(w, 1, 2, 'exam', 'Econ final', 'high'); add(w, 2, 1, 'exam', 'Accounting final', 'high'); add(w, 3, 3, 'exam', 'Math final', 'high'); add(w, 4, 0, 'project', 'Present final project', 'high'); }
    }
    const td = today();
    tasks.forEach((t) => {
      const due = parseD(t.due);
      if (t.week <= 12) t.done = !(t.week === 12 && t.type === 'reading');
      else if (t.week === 13) t.done = due < td && t.type !== 'quiz';
      else if (t.week === 14) t.done = due < td;
      if (t.done) t.doneAt = due.getTime();
    });
    state = { version: 1, seed: Math.floor(Math.random() * 1e6), semester: { name: 'Sample semester', start: iso(start), weeks: 16 }, courses: C, tasks };
    save();
    if ($('setupDialog').open) $('setupDialog').close();
    ui.week = currentWeek();
    delete $('weekStrip').dataset.scrolled;
    refreshForm();
    render();
    toast('Sample semester loaded. Erase it in Settings when you are ready to plan your own.');
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'piece-by-piece-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function importData(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const s = JSON.parse(r.result);
        if (!s || !s.semester || !Array.isArray(s.tasks) || !Array.isArray(s.courses)) throw new Error('bad');
        state = s; save();
        $('setupDialog').close();
        ui.week = currentWeek();
        refreshForm(); render(); toast('Backup imported.');
      } catch (e) { toast('That file is not a Piece by Piece backup.'); }
    };
    r.readAsText(file);
  }

  function downloadScene() {
    const n = weeks();
    const svg = S.render({ weeks: n, from: 0, to: n - 1, reveal: (i) => revealFor(i, false), seed: state.seed });
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const scale = 2, canvas = document.createElement('canvas');
      canvas.width = n * S.W * scale; canvas.height = S.H * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = (state.semester.name || 'semester').replace(/[^\w-]+/g, '-') + '-scene.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    };
    img.src = url;
  }

  // ---------- events ----------
  function bind() {
    document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { ui.view = b.dataset.view; render(); }));
    $('btnSettings').addEventListener('click', () => openSetup(false));
    $('btnToday').addEventListener('click', () => { ui.week = currentWeek(); ui.view = 'week'; delete $('weekStrip').dataset.scrolled; render(); });
    $('prevWeek').addEventListener('click', () => { ui.week = clampWeek(ui.week - 1); render(); });
    $('nextWeek').addEventListener('click', () => { ui.week = clampWeek(ui.week + 1); render(); });
    $('weekStrip').addEventListener('click', (e) => { const b = e.target.closest('[data-week]'); if (b) { ui.week = Number(b.dataset.week); ui.view = 'week'; render(); } });
    $('addForm').addEventListener('submit', addTask);
    $('fRepeat').addEventListener('change', () => { $('fRepeatUntil').disabled = !$('fRepeat').checked; });
    $('filterCourse').addEventListener('change', (e) => { ui.filterCourse = e.target.value; render(); });
    $('filterType').addEventListener('change', (e) => { ui.filterType = e.target.value; render(); });
    $('filterHideDone').addEventListener('change', (e) => { ui.hideDone = e.target.checked; render(); });
    $('taskList').addEventListener('change', (e) => { if (e.target.dataset.toggle) toggle(e.target.dataset.toggle, e.target.checked); });
    $('taskList').addEventListener('click', (e) => { const b = e.target.closest('[data-edit]'); if (b) openEdit(b.dataset.edit); });
    $('assessments').addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (b) { ui.week = Number(b.dataset.goto); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
    $('overdue').addEventListener('click', (e) => {
      const d = e.target.closest('[data-done]'), m = e.target.closest('[data-move]');
      if (d) { ui.week = state.tasks.find((t) => t.id === d.dataset.done).week; toggle(d.dataset.done, true); }
      if (m) {
        const t = state.tasks.find((x) => x.id === m.dataset.move);
        t.week = currentWeek(); t.due = null; save(); ui.week = t.week; render();
        toast(`Moved to week ${t.week}.`);
      }
    });
    $('editForm').addEventListener('submit', saveEdit);
    $('eCancel').addEventListener('click', () => $('editDialog').close());
    $('eDelete').addEventListener('click', () => {
      if (!confirm('Delete this task?')) return;
      state.tasks = state.tasks.filter((t) => t.id !== ui.editing); save(); $('editDialog').close(); render();
    });
    $('setupForm').addEventListener('submit', saveSetup);
    $('setupCancel').addEventListener('click', () => $('setupDialog').close());
    $('setupDialog').addEventListener('cancel', (e) => { if (!state) e.preventDefault(); });
    $('addCourse').addEventListener('click', addDraftCourse);
    $('newCourse').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addDraftCourse(); } });
    $('courseEditor').addEventListener('input', (e) => {
      const k = e.target.dataset.name ?? e.target.dataset.color;
      if (k == null) return;
      if (e.target.dataset.name != null) draftCourses[k].name = e.target.value; else draftCourses[k].color = e.target.value;
    });
    $('courseEditor').addEventListener('click', (e) => { const b = e.target.closest('[data-remove]'); if (b) { draftCourses.splice(Number(b.dataset.remove), 1); renderCourseEditor(); } });
    $('btnSample').addEventListener('click', loadSample);
    $('btnExport').addEventListener('click', exportData);
    $('importFile').addEventListener('change', (e) => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ''; });
    $('btnReset').addEventListener('click', () => {
      if (!confirm('Erase every task and course in this browser? This cannot be undone. Export a backup first if you want to keep it.')) return;
      localStorage.removeItem(STORE); state = null; $('setupDialog').close(); openSetup(true);
    });
    $('btnDownload').addEventListener('click', downloadScene);
    $('celebrateClose').addEventListener('click', () => {
      $('celebrate').hidden = true;
      if ($('celebrate').dataset.finished) { ui.view = 'scene'; render(); }
    });
  }

  bind();
  if (!state) openSetup(true);
  else { ui.week = currentWeek(); refreshForm(); render(); }
})();
