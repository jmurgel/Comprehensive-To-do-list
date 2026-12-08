/* Piece by Piece: sync progress between devices with Supabase.
 *
 * Everything still saves in this browser first (localStorage). When signed in,
 * each change is merged with the copy saved online, so a phone and a laptop
 * end up with the same check-marks, tasks, reflections and goals.
 *
 * Merging rule: for each item, the most recent change wins. Nothing is lost
 * when two devices change different things.
 *
 * Setup lives in js/sync-config.js (Supabase project URL and its public
 * "anon" key). Without it, the Sync button stays hidden and the app works
 * exactly as before.
 */
(function () {
  'use strict';

  const TABLE = 'progress';
  const DEFAULTS = () => ({ done: {}, doneAt: {}, custom: [], hidden: [], reflections: {}, goals: [], classes: [], removed: {} });

  // ---------- merging two saved copies ----------
  const stamp = (x) => (x && (x.updated || x.created)) || 0;
  function mergeById(a, b, removed) {
    const map = new Map();
    for (const x of (a || []).concat(b || [])) {
      if (!x || !x.id) continue;
      const have = map.get(x.id);
      if (!have || stamp(x) > stamp(have)) map.set(x.id, x);
    }
    return [...map.values()].filter((x) => !(removed[x.id] && removed[x.id] >= stamp(x)));
  }
  function merge(L, R) {
    L = Object.assign(DEFAULTS(), L); R = Object.assign(DEFAULTS(), R);
    const out = Object.assign({}, R, L);
    const removed = Object.assign({}, R.removed);
    for (const [k, t] of Object.entries(L.removed)) removed[k] = Math.max(removed[k] || 0, t);
    out.removed = removed;

    out.done = {}; out.doneAt = {};
    const ids = new Set(Object.keys(L.done).concat(Object.keys(R.done)));
    for (const id of ids) {
      const tl = L.doneAt[id] || 0, tr = R.doneAt[id] || 0;
      let v;
      if (tl > tr) v = L.done[id];
      else if (tr > tl) v = R.done[id];
      else v = id in L.done && id in R.done ? (L.done[id] || R.done[id]) : (id in L.done ? L.done[id] : R.done[id]);
      out.done[id] = v;
      if (tl || tr) out.doneAt[id] = Math.max(tl, tr);
    }
    out.hidden = [...new Set(L.hidden.concat(R.hidden))];
    out.custom = mergeById(L.custom, R.custom, removed);
    out.goals = mergeById(L.goals, R.goals, removed);
    out.classes = mergeById(L.classes, R.classes, removed);
    out.reflections = Object.assign({}, R.reflections);
    for (const [w, r] of Object.entries(L.reflections)) if (!out.reflections[w] || stamp(r) >= stamp(out.reflections[w])) out.reflections[w] = r;
    out.dataVersion = Math.max(L.dataVersion || 0, R.dataVersion || 0) || undefined;
    return out;
  }
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }
  const same = (a, b) => stable(a) === stable(b);

  // ---------- talking to Supabase ----------
  const cfg = window.PBP_SYNC || {};
  const ready = !!(cfg.url && cfg.anonKey && window.supabase && window.supabase.createClient);
  let client = null, user = null, hooks = null, timer = null, busy = false, again = false, status = 'off';

  function setStatus(s, detail) { status = s; if (hooks) hooks.onStatus(s, detail, user); }

  async function syncNow() {
    if (!client || !user) return;
    if (busy) { again = true; return; }
    busy = true; setStatus('syncing');
    try {
      const { data: row, error } = await client.from(TABLE).select('data').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      const local = hooks.getState();
      const merged = row && row.data ? merge(local, row.data) : merge(local, {});
      if (!same(merged, local)) hooks.setState(merged);
      if (!row || !same(merged, row.data)) {
        const { error: e2 } = await client.from(TABLE).upsert({ user_id: user.id, data: merged, updated_at: new Date().toISOString() });
        if (e2) throw e2;
      }
      setStatus('synced');
    } catch (err) {
      setStatus(navigator.onLine === false ? 'offline' : 'error', err && err.message);
    } finally {
      busy = false;
      if (again) { again = false; syncNow(); }
    }
  }
  function changed() { if (!user) return; clearTimeout(timer); timer = setTimeout(syncNow, 700); }

  async function signIn(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    user = data.user; await syncNow();
  }
  async function signUp(email, password) {
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) throw error;
    if (!data.session) throw new Error('Check your email to confirm your account, then sign in.');
    user = data.user; await syncNow();
  }
  async function signOut() { await client.auth.signOut(); user = null; setStatus('signedOut'); }

  async function init(h) {
    hooks = h;
    if (!ready) { setStatus('off'); return; }
    client = window.supabase.createClient(cfg.url, cfg.anonKey);
    // Pick up changes made on other devices (each check does nothing while signed out).
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
    window.addEventListener('online', syncNow);
    setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 30000);
    const { data } = await client.auth.getSession();
    user = data && data.session ? data.session.user : null;
    if (!user) { setStatus('signedOut'); return; }
    await syncNow();
  }

  window.PBPSync = { init, changed, syncNow, signIn, signUp, signOut, merge, isReady: () => ready, email: () => (user && user.email) || '', status: () => status };
})();
