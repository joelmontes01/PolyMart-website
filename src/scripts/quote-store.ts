import { addLines, lineKey, normalizeLines, removeLine, updateLine, type Contact, type Line } from '../lib/quote';

const KEY = 'polymart-cotizacion-v1';
interface State { lines: Line[]; contact: Contact }
type Listener = (s: State) => void;

const listeners = new Set<Listener>();

function read(): State {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const c = raw?.contact ?? {};
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    return { lines: normalizeLines(raw?.lines), contact: { name: text(c.name), company: text(c.company), notes: text(c.notes) } };
  } catch { return { lines: [], contact: {} }; }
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
  add: (lines: Line[]) => commit({ lines: addLines(state.lines, lines) }),
  update: (key: string, change: Partial<Line>) => commit({ lines: updateLine(state.lines, key, change) }),
  remove: (line: Line) => commit({ lines: removeLine(state.lines, lineKey(line)) }),
  replace: (lines: Line[]) => commit({ lines: normalizeLines(lines) }),
  setContact: (contact: Contact) => commit({ contact }),
};

window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  state = read();
  listeners.forEach((fn) => fn(state));
});
