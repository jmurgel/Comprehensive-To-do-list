/* Smart paste: turn a pasted syllabus / Canvas schedule into dated tasks.
 * No AI and no network: it finds dates, splits table columns, and guesses
 * each line's type from its words. The planner shows a preview to fix.
 */
(function (global) {
  'use strict';

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const RE_MD = new RegExp('\\b' + MON + '\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b', 'i');      // Sept. 15, October 7
  const RE_DM = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]' + MON + '\\b', 'i');      // 15-Sep, 3 Dec
  const RE_NUM = /(^|[^\w.:/-])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?![\w/-]|:\d)/;     // 9/15, 9-29, 12/16/2026
  const WEEKDAY = /^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|rsday|urday)?\b[,.]?\s*/i;
  const SKIP = /^(at \d.*|\d+\s*(pts|points)|no class(es)?( meeting)?|holiday|.*\bthanksgiving\b.*|.*\bno class\b.*|halloween|syllabus day|week( of)?\s*\d*|wk\s*\d+|date|topics?|reading|assignments?|due|homework due dates?|class day|tbd|tba|\d+)$/i;

  function daysIn(y, m) { return new Date(y, m, 0).getDate(); }
  function pad(n) { return String(n).padStart(2, '0'); }

  function findDate(s, opts) {
    const c = [];
    let m = RE_MD.exec(s);
    if (m) c.push({ index: m.index, length: m[0].length, mo: MONTHS[m[1].slice(0, 3).toLowerCase()], d: +m[2] });
    m = RE_DM.exec(s);
    if (m) c.push({ index: m.index, length: m[0].length, mo: MONTHS[m[2].slice(0, 3).toLowerCase()], d: +m[1] });
    m = RE_NUM.exec(s);
    if (m) {
      const idx = m.index + m[1].length, len = m[0].length - m[1].length;
      const before = s.slice(Math.max(0, idx - 14), idx), after = s.slice(idx + len, idx + len + 12);
      const looksLikeRange = /(pp?\.?|pages?|ch(?:apter)?s?\.?|questions?|books?|notes?|parts?|units?|#)\s*$/i.test(before) ||
        /^\s*(pages?|pp|hours?|hrs?|minutes?|mins?|points?|pts|people|students|weeks?|days?|%)/i.test(after);
      if (!looksLikeRange) c.push({ index: idx, length: len, mo: +m[2], d: +m[3] });
    }
    const ok = c.filter((x) => x.mo >= 1 && x.mo <= 12 && x.d >= 1).sort((a, b) => a.index - b.index);
    for (const x of ok) {
      let y = opts.year;
      if (x.mo < opts.startMonth - 2) y += 1; // e.g. January dates in a fall-to-spring schedule
      if (x.d > daysIn(y, x.mo)) continue;
      return { index: x.index, length: x.length, iso: `${y}-${pad(x.mo)}-${pad(x.d)}` };
    }
    return null;
  }

  function clean(s) {
    s = s.replace(/\s+/g, ' ').trim();
    for (let k = 0; k < 2; k++) s = s.replace(WEEKDAY, '');
    s = s.replace(/[\s,-]*\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|rsday|urday)?\.?\s*$/i, '');
    s = s.replace(/^(\d{1,2}\s*)?[-–:|,.)]+\s*/, '')
      .replace(/^(due|homework due|assignment due)\s*[:-]\s*/i, '')
      .replace(/^[-–:|,.;\s]+|[-–:|,;\s]+$/g, '')
      .replace(/\s*\/\s*$/, '')
      .trim();
    if (s.length > 120) s = s.slice(0, 117).trim() + '…';
    return s ? s[0].toUpperCase() + s.slice(1) : s;
  }

  function guessType(s) {
    const t = s.toLowerCase();
    if (/\bquiz/.test(t)) return 'quiz';
    if (/\b(review|study (for|session|guide)|prep for|exam prep)\b/.test(t)) return 'study';
    if (/\b(exam|midterm|test\b|test \d)/.test(t) || /\bfinal\b(?!\s*(project|presentation|paper|assignments?|reflection|report|evaluation|extra credit))/.test(t)) return 'exam';
    if (/\b(present|presentation|project|group work)\b/.test(t)) return 'project';
    if (/\b(meeting|club)\b/.test(t)) return 'meeting';
    if (/\b(due|assignment|homework|hw\b|submit|essay|paper|report|worksheet|case|lab\b|reflection|kahoot|survey|resume|problem set|practice|form)\b/.test(t) || /\b(ca|ta)-\d/.test(t)) return 'assignment';
    if (/\b(read|reading|chapter|ch\.?\s*\d|pp?\.\s*\d|pages?\b|book \d|article)\b/.test(t)) return 'reading';
    return 'other';
  }

  /* parse(text, { year, startMonth }) -> [{ title, date|null, type, include }] */
  function parse(text, opts) {
    const out = [], seen = new Set();
    let current = null;
    for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
      if (!raw.trim()) continue;
      // Table rows paste with tabs, pipes or wide gaps between columns.
      const cells = raw.split(/\t+|\s{3,}|\s\|\s/).map((c) => c.trim()).filter(Boolean);
      let lineDate = null;
      const texts = [];
      for (const cell of cells) {
        const d = findDate(cell, opts);
        if (d) {
          const rest = cell.slice(0, d.index) + ' ' + cell.slice(d.index + d.length);
          if (!lineDate) { lineDate = d.iso; if (clean(rest).length > 2) texts.push({ t: rest, date: null }); }
          else texts.push({ t: rest, date: d.iso }); // a second date in the row, e.g. a due date column
        } else texts.push({ t: cell, date: null });
      }
      if (lineDate) current = lineDate;
      for (const { t, date: own } of texts) {
        const title = clean(t);
        if (title.length < 3 || SKIP.test(title) || /^[\d\s/.,-]+$/.test(title)) continue;
        const date = own || lineDate || current;
        const key = title.toLowerCase() + '|' + date;
        if (seen.has(key)) continue;
        seen.add(key);
        const type = guessType(title);
        out.push({ title, date, type, include: type !== 'other' });
      }
    }
    return out;
  }

  global.SmartPaste = { parse, guessType, findDate };
})(window);
