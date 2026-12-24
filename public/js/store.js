// Best scores and settings. The game runs just as well when storage is blocked.
const KEY = 'time-loan-1';
const fresh = () => ({ lang: null, mute: false, account: 'giro', best: {}, daily: {}, goals: [], met: [], runs: 0, taught: false, place: 'haupt', wins: {} });
export function load(storage) {
  try {
    const d = JSON.parse(storage().getItem(KEY));
    const f = fresh();
    if (d && typeof d === 'object') for (const k in f) if (typeof d[k] === typeof f[k] || k === 'lang') { if (Array.isArray(f[k]) === Array.isArray(d[k])) f[k] = d[k] ?? f[k]; }
    return f;
  } catch { return fresh(); }
}
export function save(storage, d) { try { storage().setItem(KEY, JSON.stringify(d)); } catch { /* blocked: play on */ } }
