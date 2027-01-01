import { COLORS, MAX_BOXES, cmLabel, inchesLabel, minBoxes, mxn, num, plural, sizeById, type ColorId } from '../lib/catalog';
import { clampBoxes, lineColorLabel, lineEstimate, lineKey, linePieces, quoteMessage, specialRequirements, totals, type Line } from '../lib/quote';
import { INFORMATIVA } from '../lib/mode';
import { submitLead } from './lead';
import { quote } from './quote-store';
import { toast } from './toast';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const track = (event: string, data?: Record<string, unknown>) => window.pm?.track(event, data);

function lineHtml(l: Line): string {
  const s = sizeById(l.size), key = esc(lineKey(l)), min = minBoxes(l.size, l.color), est = lineEstimate(l);
  const name = `${s.name}, ${esc(lineColorLabel(l))}`;
  const color = l.color === 'especial'
    ? `<span class="q-color">${esc(lineColorLabel(l))}</span>`
    : `<label class="q-color"><span class="sr">Color de ${s.name}</span><select data-act="color">${COLORS.map((c) =>
      `<option value="${c.id}"${c.id === l.color ? ' selected' : ''}>${c.name}</option>`).join('')}</select></label>`;
  return `<li class="q-line" data-key="${key}">
    <span class="mini ${l.color}" style="--c:var(--tray-${l.color})" aria-hidden="true"></span>
    <div class="q-main">
      <h3>Charola ${s.name.toLowerCase()}</h3>
      <p class="small muted">${inchesLabel(s)} · ${cmLabel(s)}</p>
      ${color}
    </div>
    <button type="button" class="q-del" data-act="remove" aria-label="Quitar ${name}"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14"/></svg></button>
    <div class="q-foot">
      <div class="stepper" role="group" aria-label="Cajas de ${name}">
        <button type="button" data-act="dec" aria-label="Quitar una caja"${l.boxes <= min ? ' disabled' : ''}>−</button>
        <input data-act="boxes" type="number" inputmode="numeric" min="${min}" max="${MAX_BOXES}" value="${l.boxes}" aria-label="Número de cajas">
        <button type="button" data-act="inc" aria-label="Agregar una caja"${l.boxes >= MAX_BOXES ? ' disabled' : ''}>+</button>
      </div>
      <p class="nums"><strong>${plural(linePieces(l), 'pieza', 'piezas')}</strong><br><span class="small muted">${est === null ? 'Precio por cotizar' : mxn(est)}</span></p>
    </div>
  </li>`;
}

function mount(root: HTMLElement) {
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const list = $('[data-lines]'), form = $<HTMLFormElement>('[data-contact]');
  const wa = $<HTMLAnchorElement>('[data-wa]'), mail = $<HTMLAnchorElement>('[data-mail]');
  const where = root.dataset.quote!;

  const message = () => quoteMessage(quote.get().lines, quote.get().contact, quote.get().identity.reference);
  // El mensaje se arma al abrir el canal y no queda en `href`: ahí podría leerlo la medición de clics de salida.
  const copy = $<HTMLButtonElement>('[data-copy]');
  const ready = () => quote.get().lines.length > 0 && specialRequirements(quote.get().lines).length === 0;
  const links = () => {
    const text = message();
    return {
      wa: `https://wa.me/${root.dataset.phone}?text=${encodeURIComponent(text)}`,
      mail: `mailto:${root.dataset.email}?subject=${encodeURIComponent(`Solicitud de cotización de charolas ${quote.get().identity.reference}`)}&body=${encodeURIComponent(text.replace(/\*/g, '').replace(/\n/g, '\r\n'))}`,
    };
  };

  quote.subscribe(({ lines, contact, identity }) => {
    // Redibujar sin perder el foco del control que se está usando.
    const active = document.activeElement as HTMLElement | null;
    const act = root.contains(active) ? active?.dataset.act : undefined;
    const key = active?.closest<HTMLElement>('[data-key]')?.dataset.key;
    list.innerHTML = lines.map(lineHtml).join('');
    if (act && key) {
      const row = [...list.querySelectorAll<HTMLElement>('[data-key]')].find((r) => r.dataset.key === key);
      const target = row?.querySelector<HTMLButtonElement>(`[data-act="${act}"]`);
      (target?.disabled ? row?.querySelector<HTMLElement>('input') : target)?.focus();
    }
    const t = totals(lines);
    $('[data-empty]').hidden = lines.length > 0;
    $('[data-full]').hidden = lines.length === 0;
    $('[data-t-boxes]').textContent = num(t.boxes);
    $('[data-t-pieces]').textContent = num(t.pieces);
    $('[data-t-estimate]').textContent = t.hasPriced ? mxn(t.estimate) : 'Por cotizar';
    $('[data-t-special]').hidden = !(t.hasSpecial && t.hasPriced);
    const needs = specialRequirements(lines);
    const warning = $('[data-special-warning]');
    warning.hidden = !needs.length;
    warning.textContent = needs.map((g) => !g.name ? 'Indica el nombre de cada color especial: elimina el renglón sin nombre y vuelve a agregarlo.' : `${g.name}: faltan ${num(g.missing)} piezas para llegar a 504. Combina tamaños con el mismo nombre de color.`).join(' ');
    const blocked = !lines.length || needs.length > 0;
    for (const [a, url] of [[wa, `https://wa.me/${root.dataset.phone}`], [mail, `mailto:${root.dataset.email}`]] as const) {
      a.setAttribute('aria-disabled', String(blocked));
      if (blocked) a.removeAttribute('href'); else a.href = url;
    }
    copy.disabled = blocked;
    $('[data-ref]').textContent = identity.reference;
    if (!contact.name && !contact.company && !contact.notes) form?.reset();
  });

  const lineOf = (el: Element) => {
    const key = el.closest<HTMLElement>('[data-key]')?.dataset.key;
    return quote.get().lines.find((l) => lineKey(l) === key);
  };
  list.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('button[data-act]');
    const line = btn && lineOf(btn);
    if (!btn || !line) return;
    if (btn.dataset.act === 'remove') {
      const before = quote.get();
      quote.remove(line);
      (list.querySelector<HTMLElement>('[data-act="remove"]') ?? $('[data-empty] a, [data-empty] button')).focus();
      toast('Configuración eliminada', { label: 'Deshacer', run: () => quote.restore(before) });
    } else quote.update(lineKey(line), { boxes: line.boxes + (btn.dataset.act === 'inc' ? 1 : -1) });
  });
  list.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    const line = lineOf(el);
    if (!line) return;
    if (el.dataset.act === 'color') quote.update(lineKey(line), { color: el.value as ColorId });
    else quote.update(lineKey(line), { boxes: clampBoxes(el.value, line.size, line.color) });
  });

  if (!INFORMATIVA) {
    const { contact } = quote.get();
    for (const name of ['name', 'company', 'notes'] as const) (form.elements.namedItem(name) as HTMLInputElement).value = contact[name] ?? '';
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('input', () => { quote.setContact(Object.fromEntries(new FormData(form))); });
    $('[data-forget]').addEventListener('click', () => { quote.setContact({}); toast('Datos borrados de este navegador'); });
  }

  wa.addEventListener('click', (e) => {
    e.preventDefault();
    if (!ready()) return;
    const { wa: url } = links(), tab = window.open(url, '_blank');
    if (tab) tab.opener = null; else location.assign(url);
    const ref = submitLead('whatsapp', where); toast(`Toca enviar en WhatsApp para que recibamos tu solicitud ${ref}`);
  });
  mail.addEventListener('click', (e) => { e.preventDefault(); if (!ready()) return; location.assign(links().mail); submitLead('email', where); });
  copy.addEventListener('click', async () => {
    if (!ready()) return;
    try { await navigator.clipboard.writeText(message().replace(/\*/g, '')); toast('Selección copiada'); submitLead('copy', where); }
    catch { toast('No se pudo copiar. Usa WhatsApp o correo.'); }
  });
  $('[data-clear]').addEventListener('click', () => {
    const before = quote.get();
    quote.clear();
    $('[data-empty] a, [data-empty] button').focus();
    toast('Lista vacía', { label: 'Deshacer', run: () => quote.restore(before) });
  });
}

document.querySelectorAll<HTMLElement>('[data-quote]').forEach(mount);

/* Panel lateral y contador del encabezado */
const drawer = document.getElementById('quote-drawer') as HTMLDialogElement | null;
export function openQuote() {
  const inline = document.querySelector<HTMLElement>('main [data-quote]');
  if (inline) inline.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else if (drawer && !drawer.open) { drawer.showModal(); track('quote_start', { location: 'lista' }); }
}
document.addEventListener('click', (e) => {
  const t = e.target as Element;
  if (t.closest('[data-open-quote]')) { e.preventDefault(); openQuote(); }
  if (t.closest('[data-close-quote]') || t === drawer) drawer?.close();
});
const badges = document.querySelectorAll<HTMLElement>('[data-quote-count]');
let last = -1;
quote.subscribe(({ lines }) => {
  const { boxes } = totals(lines);
  badges.forEach((b) => {
    b.textContent = boxes > 99 ? '99+' : String(boxes);
    b.hidden = boxes === 0;
    b.closest('button')?.setAttribute('aria-label', boxes ? `Abrir lista de cotización, ${plural(boxes, 'caja', 'cajas')}` : 'Abrir lista de cotización, vacía');
    if (last >= 0 && boxes > last) b.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 380 });
  });
  last = boxes;
});
