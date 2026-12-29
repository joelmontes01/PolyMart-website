import { MAX_BOXES, SIZES, COLORS, cmLabel, colorName, inchesLabel, minBoxes, mxn, num, plural, sizeById, type ColorId, type SizeId } from '../lib/catalog';
import { clampBoxes, lineColorLabel, lineEstimate, linePieces, normalizeLine, type Line } from '../lib/quote';
import { quote } from './quote-store';
import { openQuote } from './quote-ui';
import { Scene } from './scene';
import { toast } from './toast';

const root = document.querySelector<HTMLElement>('[data-configurator]');
if (root) init(root);

function init(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const form = $<HTMLFormElement>('form'), boxes = $<HTMLInputElement>('[name=boxes]'), custom = $<HTMLInputElement>('[name=custom]');
  const scene = new Scene($<SVGSVGElement>('svg[data-scene]'));
  const syncUrl = root.hasAttribute('data-sync-url');
  let started = false;

  const pick = (name: string, value: string) => {
    const input = form.querySelector<HTMLInputElement>(`[name=${name}][value="${value}"]`);
    if (input) input.checked = true;
  };
  const line = (): Line => {
    const d = new FormData(form);
    return normalizeLine({ size: d.get('size'), color: d.get('color'), custom: d.get('custom'), boxes: d.get('boxes') })!;
  };

  function render(keepTyping = false) {
    const l = line(), s = sizeById(l.size), min = minBoxes(l.size, l.color), special = l.color === 'especial';
    if (!keepTyping) boxes.value = String(l.boxes);
    boxes.min = String(min);
    $<HTMLButtonElement>('[data-dec]').disabled = l.boxes <= min;
    $<HTMLButtonElement>('[data-inc]').disabled = l.boxes >= MAX_BOXES;
    scene.update(l);

    const pieces = linePieces(l), est = lineEstimate(l);
    root.querySelectorAll('[data-o=name]').forEach((n) => { n.textContent = `${s.name}, ${special ? 'color especial' : colorName(l.color).toLowerCase()}`; });
    $('[data-o=color]').textContent = special ? 'Especial' : colorName(l.color);
    $('[data-o=per]').textContent = `${s.piecesPerBox} piezas por caja`;
    $('[data-o=math]').textContent = `${plural(l.boxes, 'caja', 'cajas')} × ${s.piecesPerBox}`;
    root.querySelectorAll('[data-o=pieces]').forEach((n) => { n.textContent = num(pieces); });
    root.querySelectorAll('[data-o=price]').forEach((n) => { n.textContent = est === null ? 'Por cotizar' : mxn(est); });
    $('[data-o=price-note]').textContent = est === null ? 'Sujeto a confirmación' : 'IVA incluido, de referencia';
    $('[data-special]').hidden = !special;
    $('[data-o=special-min]').textContent = `${min} cajas (${num(min * s.piecesPerBox)} piezas)`;
    $<HTMLElement>('[data-stage]').style.setProperty('--c', special ? '#b9b3a5' : `var(--tray-${l.color})`);
    root.querySelectorAll<HTMLButtonElement>('[data-boxes]').forEach((b) => {
      b.disabled = Number(b.dataset.boxes) < min;
      b.setAttribute('aria-pressed', String(Number(b.dataset.boxes) === l.boxes));
    });

    if (syncUrl && started) {
      const p = new URLSearchParams(location.search);
      p.set('tamano', l.size); p.set('color', l.color); p.set('cajas', String(l.boxes));
      try { history.replaceState(null, '', `?${p}${location.hash}`); } catch { /* vista incrustada: la URL no cambia */ }
    }
  }

  function announce() {
    const l = line();
    $('[data-live]').textContent = `Charola ${sizeById(l.size).name.toLowerCase()}, ${lineColorLabel(l).toLowerCase()}. ${plural(l.boxes, 'caja', 'cajas')}, ${plural(linePieces(l), 'pieza', 'piezas')}.`;
  }
  const changed = (keep = false) => {
    if (!started) { started = true; window.pm?.track('quote_start', { location: 'configurador' }); }
    render(keep); announce();
  };

  // Al salir de "color especial" se recupera la cantidad que había antes.
  let normalBoxes = 1, wasSpecial = false;
  form.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'color') {
      const special = t.value === 'especial';
      if (special && !wasSpecial) normalBoxes = clampBoxes(boxes.value, 'chica', 'rojo');
      if (!special && wasSpecial) boxes.value = String(normalBoxes);
      wasSpecial = special;
    }
    if (t.name === 'size' && wasSpecial) boxes.value = '0';
    if (t.name === 'size' || t.name === 'color') window.pm?.track('product_view', { [t.name]: t.value });
    changed();
  });
  boxes.addEventListener('input', () => { if (boxes.value !== '') changed(true); });
  boxes.addEventListener('focus', () => boxes.select());
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const n = line().boxes;
    if (b.hasAttribute('data-dec')) boxes.value = String(n - 1);
    else if (b.hasAttribute('data-inc')) boxes.value = String(n + 1);
    else if (b.dataset.boxes) boxes.value = b.dataset.boxes;
    else return;
    changed();
  });

  const add = () => {
    const l = line();
    if (l.color === 'especial' && !l.custom) {
      custom.setAttribute('aria-invalid', 'true');
      $('[data-custom-error]').hidden = false;
      custom.focus();
      return;
    }
    quote.add([l]);
    window.pm?.track('add_to_quote', { size: l.size, color: l.color, boxes: l.boxes });
    toast(`Agregado: ${plural(l.boxes, 'caja', 'cajas')} de charola ${sizeById(l.size).name.toLowerCase()}, ${lineColorLabel(l).toLowerCase()}`, { label: 'Ver lista', run: openQuote });
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); render(); add(); });
  root.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => { render(); add(); }));
  custom.addEventListener('input', () => { custom.removeAttribute('aria-invalid'); $('[data-custom-error]').hidden = true; });

  $('[data-share]').addEventListener('click', async (e) => {
    const btn = e.currentTarget as HTMLButtonElement, l = line(), s = sizeById(l.size);
    btn.disabled = true;
    try {
      const png = await scene.toPng(`Charola ${s.name.toLowerCase()} · ${lineColorLabel(l)}`,
        `${inchesLabel(s)} (${cmLabel(s)}) · ${plural(l.boxes, 'caja', 'cajas')}, ${plural(linePieces(l), 'pieza', 'piezas')}`);
      const file = new File([png], `polymart-${l.size}-${l.color}-${l.boxes}-cajas.png`, { type: 'image/png' });
      const touch = matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(png); a.download = file.name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        toast('Imagen guardada en tus descargas');
      }
    } catch (err) { if ((err as Error).name !== 'AbortError') toast('No se pudo crear la imagen. Intenta de nuevo.'); }
    btn.disabled = false;
  });

  /** Carga una configuración desde fichas, enlaces u otras secciones. */
  function load(size?: string | null, color?: string | null, n?: string | null) {
    if (SIZES.some((s) => s.id === size)) pick('size', size as SizeId);
    if (color === 'especial' || COLORS.some((c) => c.id === color)) pick('color', color as ColorId);
    wasSpecial = line().color === 'especial';
    if (n) boxes.value = n;
  }
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-configure]');
    if (!b) return;
    e.preventDefault();
    load(b.dataset.configure, b.dataset.color);
    changed();
    root.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    form.querySelector<HTMLInputElement>('[name=size]:checked')?.focus({ preventScroll: true });
  });

  const p = new URLSearchParams(location.search);
  load(p.get('tamano'), p.get('color'), p.get('cajas'));
  render();

  // La barra inferior solo aparece mientras el botón de agregar no está a la vista.
  const bar = $('[data-bar]'), submit = $('[data-summary] button');
  const seen = new Map<Element, boolean>();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((x) => seen.set(x.target, x.isIntersecting));
    bar.classList.toggle('show', !!seen.get(form) && !seen.get(submit));
  });
  io.observe(form); io.observe(submit);
}
