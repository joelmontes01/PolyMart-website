import { mergeLines, lineKey3D, newIdentity3D, nextIdentity3D, normalizeIdentity3D, normalizeLine, normalizeLines3D, type Line3D } from '../../lib/quote-3d';
import type { QuoteIdentity } from '../../lib/lead';

/** Lista propia de PolyMart 3D. No comparte nada con la cotización de charolas. */
const KEY = 'polymart-3d-lista-v1';
interface State { lines: Line3D[]; identity: QuoteIdentity }
const listeners = new Set<(s: State) => void>();
function read(): State {
  try { const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { lines: normalizeLines3D(raw?.lines), identity: normalizeIdentity3D(raw?.identity) ?? newIdentity3D() }; }
  catch { return { lines: [], identity: newIdentity3D() }; }
}
let state = read();
function commit(next: Partial<State>) {
  state = { ...state, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* modo privado: la lista vive en memoria */ }
  listeners.forEach((fn) => fn(state));
}
export const cart = {
  get: () => state,
  subscribe(fn: (s: State) => void) { listeners.add(fn); fn(state); },
  add(line: Line3D) { commit({ lines: mergeLines(state.lines, [line]), ...(!state.lines.length && state.identity.revision > 0 && { identity: newIdentity3D() }) }); },
  setQty(key: string, qty: number) { commit({ lines: state.lines.map((l) => (lineKey3D(l) === key ? normalizeLine({ ...l, qty })! : l)) }); },
  remove: (key: string) => commit({ lines: state.lines.filter((l) => lineKey3D(l) !== key) }),
  clear: () => commit({ lines: [] }),
  restore: (s: State) => commit(s),
  markSent(): QuoteIdentity { commit({ identity: nextIdentity3D(state.identity, state.lines, new Date()) }); return state.identity; },
};
window.addEventListener('storage', (e) => { if (e.key === KEY) { state = read(); listeners.forEach((fn) => fn(state)); } });
