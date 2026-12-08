/* Supabase project for syncing between devices. Both values come from the
 * Supabase dashboard: Project Settings > API. The "anon public" key is meant to
 * be public; the database's row-level security keeps each person's data private.
 * Never put the "service_role" key here. Leave both empty to turn sync off. */
window.PBP_SYNC = {
  url: '',
  anonKey: '',
};
