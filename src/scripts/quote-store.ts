import { INFORMATIVA } from '../lib/mode';
import { newIdentity, nextIdentity, normalizeIdentity, type QuoteIdentity } from '../lib/lead';
import { addLines, lineKey, normalizeLines, removeLine, updateLine, type Contact, type Line } from '../lib/quote';

const KEY = 'polymart-cotizacion-v1';
export interface State { lines: Line[]; contact: Contact; identity: QuoteIdentity }
type Listener = (s: State) => void;

const listeners = new Set<Listener>();

function read(): State {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const c = (!INFORMATIVA && raw?.contact) || {};
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    return { lines: normalizeLines(raw?.lines), contact: { name: text(c.name), company: text(c.company), notes: text(c.notes) }, identity: normalizeIdentity(raw?.identity) ?? newIdentity() };
  } catch { return { lines: [], contact: {}, identity: newIdentity() }; }
}

let state = read();

function commit(next: Partial<State>, notify = true) {
  state = { ...state, ...next };
  // En modo privado puede fallar: la lista sigue funcionando en memoria.
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ }
  if (notify) listeners.forEach((fn) => fn(state));
}

export const quote = {
  get: () => state,
  subscribe(fn: Listener) { listeners.add(fn); fn(state); },
  /** Una lista nueva, después de vaciar otra ya enviada, estrena referencia. */
  add: (lines: Line[]) => commit({ lines: addLines(state.lines, lines), ...(!state.lines.length && state.identity.revision > 0 && { identity: newIdentity() }) }),
  update: (key: string, change: Partial<Line>) => commit({ lines: updateLine(state.lines, key, change) }),
  remove: (line: Line) => commit({ lines: removeLine(state.lines, lineKey(line)) }),
  clear: () => commit({ lines: [] }),
  /** Deshacer: recupera la lista con su misma referencia. */
  restore: (before: State) => commit({ lines: before.lines, identity: before.identity }),
  /** Registra el intento de envío y devuelve la referencia y revisión que le corresponden. */
  markSent(): QuoteIdentity { commit({ identity: nextIdentity(state.identity, state.lines, state.contact, new Date()) }, false); return state.identity; },
  /** Borra de este navegador la lista, los datos opcionales y la referencia. */
  forget: () => commit({ lines: [], contact: {}, identity: newIdentity() }),
  setContact: (contact: Contact) => commit({ contact }),
};

if (state.lines.length) commit({}, false); // guarda la referencia recién creada

window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  state = read();
  listeners.forEach((fn) => fn(state));
});
