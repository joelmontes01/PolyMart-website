import { toast } from '../toast';
/** Abre WhatsApp o correo con el mensaje escrito. La persona decide si lo envía. */
export function openChannel(kind: 'whatsapp' | 'email', text: string, reference: string) {
  const d = document.getElementById('drawer-3d')!.dataset;
  if (kind === 'email') { location.assign(`mailto:${d.email}?subject=${encodeURIComponent(`Solicitud PolyMart 3D ${reference}`)}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`); return; }
  const url = `https://wa.me/${d.phone}?text=${encodeURIComponent(text)}`, tab = window.open(url, '_blank');
  if (tab) tab.opener = null; else location.assign(url);
  toast(`Toca enviar en WhatsApp para que recibamos tu solicitud ${reference}`);
}
