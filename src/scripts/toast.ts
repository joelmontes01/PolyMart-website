let timer = 0;
export function toast(text: string, action?: { label: string; run: () => void }) {
  const el = document.getElementById('toast');
  if (!el) return;
  const button = el.querySelector('button')!;
  el.querySelector('span')!.textContent = text;
  button.hidden = !action;
  if (action) { button.textContent = action.label; button.onclick = () => { hide(); action.run(); }; }
  // Dentro de un <dialog> abierto el aviso debe vivir en él para ser visible.
  (document.querySelector('dialog[open]') ?? document.body).append(el);
  el.classList.add('show');
  clearTimeout(timer);
  timer = window.setTimeout(hide, 6000);
}
function hide() { document.getElementById('toast')?.classList.remove('show'); }
