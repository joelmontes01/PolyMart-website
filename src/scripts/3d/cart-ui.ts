import { colorLabel3D, lineKey3D, listMessage, MAX_QTY } from '../../lib/quote-3d';
import { productBySku, productPath } from '../../data/3d/products';
import { toast } from '../toast';
import { cart } from './cart';
import { openChannel } from './channel';

const drawer = document.getElementById('drawer-3d') as HTMLDialogElement;
const $ = <T extends HTMLElement>(s: string) => drawer.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = $('[data-lines-3d]');
const badges = document.querySelectorAll<HTMLElement>('[data-count-3d]');

cart.subscribe(({ lines, identity }) => {
  const active = document.activeElement as HTMLElement | null, act = list.contains(active) ? active?.dataset.act : undefined, key = active?.closest<HTMLElement>('[data-key]')?.dataset.key;
  list.innerHTML = lines.map((l) => {
    const p = productBySku(l.sku)!, extra = [colorLabel3D(l.color), l.option, l.text && `Texto: ${l.text}`].filter(Boolean).map((t) => esc(t as string)).join(' · ');
    return `<li data-key="${esc(lineKey3D(l))}"><div><h3><a href="${productPath(p)}">${p.name}</a></h3><p class="small muted">${extra}</p></div><span></span>
      <div class="stepper" role="group" aria-label="Cantidad de ${p.name}"><button type="button" data-act="dec" aria-label="Quitar una pieza"${l.qty <= 1 ? ' disabled' : ''}>−</button><input data-act="qty" type="number" inputmode="numeric" min="1" max="${MAX_QTY}" value="${l.qty}" aria-label="Cantidad"><button type="button" data-act="inc" aria-label="Agregar una pieza"${l.qty >= MAX_QTY ? ' disabled' : ''}>+</button></div>
      <button type="button" class="link del" data-act="remove" aria-label="Quitar ${p.name} de la lista">Quitar</button></li>`;
  }).join('');
  if (act && key) { const row = [...list.querySelectorAll<HTMLElement>('[data-key]')].find((r) => r.dataset.key === key), t = row?.querySelector<HTMLButtonElement>(`[data-act="${act}"]`); (t?.disabled ? row?.querySelector<HTMLElement>('input') : t)?.focus(); }
  $('[data-empty-3d]').hidden = lines.length > 0; $('[data-full-3d]').hidden = !lines.length;
  $('[data-ref-3d]').textContent = identity.reference;
  const n = lines.reduce((a, l) => a + l.qty, 0);
  badges.forEach((b) => { b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n; b.closest('button')?.setAttribute('aria-label', n ? `Abrir mi selección 3D, ${n} ${n === 1 ? 'pieza' : 'piezas'}` : 'Abrir mi selección 3D, vacía'); });
});
const keyOf = (el: Element) => el.closest<HTMLElement>('[data-key]')!.dataset.key!;
list.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button[data-act]'); if (!b) return;
  const key = keyOf(b), line = cart.get().lines.find((l) => lineKey3D(l) === key); if (!line) return;
  if (b.dataset.act === 'remove') { const before = cart.get(); cart.remove(key); (list.querySelector<HTMLElement>('[data-act=remove]') ?? $('[data-empty-3d] a')).focus(); toast('Pieza eliminada', { label: 'Deshacer', run: () => cart.restore(before) }); }
  else cart.setQty(key, line.qty + (b.dataset.act === 'inc' ? 1 : -1));
});
list.addEventListener('change', (e) => { const i = e.target as HTMLInputElement; if (i.dataset.act === 'qty') cart.setQty(keyOf(i), Number(i.value)); });

const message = () => listMessage(cart.get().lines, cart.get().identity.reference);
$('[data-wa-3d]').addEventListener('click', (e) => { e.preventDefault(); if (cart.get().lines.length) { openChannel('whatsapp', message(), cart.get().identity.reference); cart.markSent(); } });
$('[data-mail-3d]').addEventListener('click', (e) => { e.preventDefault(); if (cart.get().lines.length) { openChannel('email', message(), cart.get().identity.reference); cart.markSent(); } });
$('[data-copy-3d]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(message()); toast('Lista copiada'); cart.markSent(); } catch { toast('No se pudo copiar. Usa WhatsApp o correo.'); } });
$('[data-clear-3d]').addEventListener('click', () => { const before = cart.get(); cart.clear(); $('[data-empty-3d] a').focus(); toast('Lista vacía', { label: 'Deshacer', run: () => cart.restore(before) }); });
document.addEventListener('click', (e) => {
  const t = e.target as Element;
  if (t.closest('[data-open-3d]')) { e.preventDefault(); if (!drawer.open) drawer.showModal(); }
  if (t.closest('[data-close-3d]') || t === drawer) drawer.close();
});
