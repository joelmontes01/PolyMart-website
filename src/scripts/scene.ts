/** Escena SVG que dibuja la configuración elegida: charola a escala, cotas y cajas. */
import { SIZES, colorName, inchesLabel, num, plural, sizeById, type ColorId, type SizeId } from '../lib/catalog';

export interface SceneState { size: SizeId; color: ColorId; custom?: string; boxes: number }

const NS = 'http://www.w3.org/2000/svg';
const PX_PER_INCH = 31, CX = 400;
const BASE = { w: 16 * PX_PER_INCH, h: 12 * PX_PER_INCH };
const FLOOR = 692, COLS = 8, MAX_DRAWN = 24, BOX = { w: 74, h: 42, d: 11, gap: 7 };
const LAYER = 5;
/** Con pocas cajas se dibujan más grandes para que no se pierdan en la escena. */
const boxScale = (n: number) => (n <= 3 ? 1.7 : n <= 5 ? 1.4 : 1);

const el = (name: string, attrs: Record<string, string | number>, parent?: Element) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent?.append(node);
  return node;
};

export class Scene {
  private images: Record<string, string>;
  private hex: Record<string, string>;
  private state?: SceneState;
  private front = 0;
  private token = 0;
  private q = <T extends SVGElement>(name: string) => this.svg.querySelector<T>(`[data-s="${name}"]`)!;

  constructor(private svg: SVGSVGElement) {
    this.images = JSON.parse(svg.dataset.images!);
    this.hex = JSON.parse(svg.dataset.hex!);
    new ResizeObserver(() => this.fitText()).observe(svg);
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 800));
    idle(() => Object.values(this.images).forEach((src) => { new Image().src = src; }));
  }

  update(next: SceneState) {
    const prev = this.state;
    this.state = next;
    const s = sizeById(next.size);
    const w = s.inches[1] * PX_PER_INCH, h = s.inches[0] * PX_PER_INCH;
    const special = next.color === 'especial';
    const layers = Math.min(8, next.boxes + 1);

    // La charola ocupa, centrada, el espacio que dejan libre las cajas.
    const rows = Math.ceil(Math.min(next.boxes, MAX_DRAWN) / COLS);
    const boxTop = FLOOR - (rows * BOX.h + BOX.d) * boxScale(next.boxes);
    const CY = Math.max(16 + h / 2, (boxTop - layers * LAYER - 42) / 2);
    this.q('tray').style.transform = `translate(${CX}px, ${CY}px) scale(${w / BASE.w}, ${h / BASE.h})`;
    if (!prev || prev.color !== next.color) this.swap(special ? 'blanco' : next.color);
    this.q('special').style.opacity = special ? '1' : '0';

    // Canto de las charolas apiladas debajo de la principal
    const stack = this.q('stack');
    const tone = this.hex[special ? 'blanco' : next.color];
    stack.replaceChildren();
    for (let i = layers; i >= 1; i--) {
      el('rect', { x: -BASE.w / 2 + 2, y: -BASE.h / 2 + 2 + i * LAYER, width: BASE.w - 4, height: BASE.h - 4, rx: BASE.w * .118, fill: tone }, stack);
      el('rect', { x: -BASE.w / 2 + 2, y: -BASE.h / 2 + 2 + i * LAYER, width: BASE.w - 4, height: BASE.h - 4, rx: BASE.w * .118, fill: '#000', 'fill-opacity': i % 2 ? .34 : .18 }, stack);
    }

    // Silueta de los tamaños mayores, como referencia de escala
    this.q('ghosts').style.transform = `translate(${CX}px, ${CY}px)`;
    SIZES.forEach((o) => { this.q(`ghost-${o.id}`).style.opacity = o.inches[0] > s.inches[0] ? '1' : '0'; });

    const bottom = CY + h / 2 + layers * LAYER * (h / BASE.h);
    this.dimension('dim-w', CX - w / 2, bottom + 17, w, 0, `${s.inches[1]}” · ${s.cm[1]} cm`);
    this.dimension('dim-h', CX - w / 2 - 17, CY - h / 2, 0, h, `${s.inches[0]}” · ${s.cm[0]} cm`);
    this.q('shadow').setAttribute('transform', `translate(${CX} ${bottom - 4}) scale(${w / BASE.w} 1)`);
    this.boxes(next, prev);

    const label = `Charola ${s.name.toLowerCase()} de ${inchesLabel(s)}, ${special ? `color especial ${next.custom ?? ''} por confirmar` : `color ${colorName(next.color).toLowerCase()}`}, ${plural(next.boxes, 'caja', 'cajas')}, ${num(next.boxes * s.piecesPerBox)} piezas`;
    this.svg.setAttribute('aria-label', label);
    this.svg.dataset.color = next.color;
    this.svg.dataset.size = next.size;
  }

  private async swap(color: string) {
    const token = ++this.token, src = this.images[color];
    const layers = [this.q<SVGImageElement>('img0'), this.q<SVGImageElement>('img1')];
    if (layers[this.front].getAttribute('href') === src) { this.svg.dataset.shown = color; return; }
    try { const im = new Image(); im.src = src; await im.decode(); } catch { /* se muestra al terminar de cargar */ }
    if (token !== this.token) return;
    const back = layers[1 - this.front];
    back.setAttribute('href', src);
    back.parentElement!.append(back);
    back.style.transition = 'none'; back.style.opacity = '0'; back.getBoundingClientRect();
    back.style.transition = ''; back.style.opacity = '1';
    this.front = 1 - this.front;
    this.svg.dataset.shown = color;
  }

  private dimension(name: string, x: number, y: number, w: number, h: number, text: string) {
    const g = this.q(name), t = g.querySelector('text')!;
    const tick = w ? `M${x} ${y - 6}v12M${x + w} ${y - 6}v12` : `M${x - 6} ${y}h12M${x - 6} ${y + h}h12`;
    g.querySelector('path')!.setAttribute('d', `M${x} ${y}l${w} ${h}${tick}`);
    t.textContent = text;
    g.dataset.x = String(x + w / 2); g.dataset.y = String(y + h / 2);
    this.fitText();
  }

  /** Mantiene legibles los textos aunque la escena se reduzca en celulares. */
  private fitText() {
    const scale = Math.min(this.svg.clientWidth / 800, this.svg.clientHeight / 730) || 1;
    const size = Math.min(34, Math.max(19, 13 / scale));
    const w = this.q('dim-w'), h = this.q('dim-h');
    const set = (g: SVGElement, attrs: Record<string, string | number>) =>
      Object.entries({ 'font-size': size, ...attrs }).forEach(([k, v]) => g.querySelector('text')!.setAttribute(k, String(v)));
    if (w.dataset.x) set(w, { x: w.dataset.x, y: Number(w.dataset.y) + size * 1.15 });
    if (h.dataset.x) set(h, { transform: `translate(${Number(h.dataset.x) - size * .55} ${h.dataset.y}) rotate(-90)` });
    this.q('more-text').setAttribute('font-size', String(size));
    this.q('special-text').setAttribute('font-size', String(size * 1.15));
  }

  private boxes(next: SceneState, prev?: SceneState) {
    const g = this.q('boxes'), shown = Math.min(next.boxes, MAX_DRAWN), had = prev ? Math.min(prev.boxes, MAX_DRAWN) : shown;
    const tone = next.color === 'especial' ? '#EDEAE2' : this.hex[next.color];
    const k = boxScale(next.boxes);
    g.setAttribute('transform', `translate(${CX} ${FLOOR}) scale(${k}) translate(${-CX} ${-FLOOR})`);
    g.replaceChildren();
    for (let i = 0; i < shown; i++) {
      const row = Math.floor(i / COLS), inRow = Math.min(COLS, shown - row * COLS), col = i % COLS;
      const x = CX - (inRow * (BOX.w + BOX.gap) - BOX.gap + BOX.d) / 2 + col * (BOX.w + BOX.gap);
      const y = FLOOR - (row + 1) * BOX.h;
      const b = el('g', { transform: `translate(${x.toFixed(1)} ${y})` }, g);
      const inner = el('g', i >= had ? { class: 'drop', style: `animation-delay:${(i - had) * 35}ms` } : {}, b);
      el('path', { d: `M0 0l${BOX.d} -${BOX.d}h${BOX.w}l-${BOX.d} ${BOX.d}z`, fill: '#DDBB85' }, inner);
      el('path', { d: `M${BOX.w} 0l${BOX.d} -${BOX.d}v${BOX.h}l-${BOX.d} ${BOX.d}z`, fill: '#A67F49' }, inner);
      el('rect', { width: BOX.w, height: BOX.h, fill: '#C89F65' }, inner);
      el('rect', { x: BOX.w / 2 - 5, width: 10, height: BOX.h, fill: '#fff', 'fill-opacity': .22 }, inner);
      el('path', { d: `M0 .5h${BOX.w}M.5 0v${BOX.h}`, stroke: '#8A6636', 'stroke-opacity': .35 }, inner);
      el('rect', { x: BOX.w - 27, y: BOX.h - 21, width: 20, height: 14, rx: 3.5, fill: tone, stroke: '#fff', 'stroke-width': 1.5 }, inner);
    }
    const more = next.boxes - shown;
    this.q('more').style.opacity = more ? '1' : '0';
    this.q('more-text').textContent = more ? `+ ${plural(more, 'caja', 'cajas')} más` : '';
  }

  /** PNG de lo que se ve en pantalla, con un pie que resume la configuración. */
  async toPng(title: string, detail: string): Promise<Blob> {
    const copy = this.svg.cloneNode(true) as SVGSVGElement;
    const front = this.q<SVGImageElement>(`img${this.front}`);
    copy.querySelectorAll('image').forEach((n) => n.remove());
    const blob = await (await fetch(front.getAttribute('href')!)).blob();
    const data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = no; r.readAsDataURL(blob); });
    el('image', { href: data, x: -BASE.w / 2, y: -BASE.h / 2, width: BASE.w, height: BASE.h, preserveAspectRatio: 'none' }, copy.querySelector('[data-s="images"]')!);
    // Fijar como atributo lo que en la página llega por CSS
    copy.querySelectorAll<SVGElement>('[style]').forEach((n) => {
      if (n.style.opacity) n.setAttribute('opacity', n.style.opacity);
      if (n.style.transform) n.setAttribute('transform', n.style.transform.replace(/px/g, ''));
      n.removeAttribute('style');
    });
    copy.querySelectorAll('text').forEach((t) => t.setAttribute('font-family', 'Arial, sans-serif'));
    copy.setAttribute('width', '1600'); copy.setAttribute('height', '1460');
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
    try {
      const im = new Image(); im.src = url; await im.decode();
      const c = document.createElement('canvas'); c.width = 1600; c.height = 1760;
      const x = c.getContext('2d')!;
      x.fillStyle = '#E9E4D9'; x.fillRect(0, 0, 1600, 1760);
      x.drawImage(im, 0, 30, 1600, 1460);
      x.fillStyle = '#0A2A3F'; x.fillRect(0, 1530, 1600, 230);
      const font = (px: number, weight: number) => `${weight} ${px}px "Archivo Variable", Arial, sans-serif`;
      x.fillStyle = '#fff'; x.font = font(58, 700); x.fillText(title, 70, 1628, 1460);
      x.fillStyle = '#C3D2DC'; x.font = font(38, 500); x.fillText(detail, 70, 1696, 1130);
      x.textAlign = 'right'; x.fillText('polymarts.com', 1530, 1696);
      return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('sin imagen'))), 'image/png'));
    } finally { URL.revokeObjectURL(url); }
  }
}
