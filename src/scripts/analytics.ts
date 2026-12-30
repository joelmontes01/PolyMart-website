/** Google Analytics solo después de aceptar, y solo en el dominio real. */
import { INFORMATIVA } from '../lib/mode';
import { GA_ID, decide, safeEvent, safeUrl, type Choice } from '../lib/analytics';

const KEY = 'polymart-medicion-v1';
const REAL = /^(www\.)?polymarts\.com$/.test(location.hostname);
const w = window as unknown as Record<string, unknown>;
let memory: string | null = null, loaded = false;

const stored = () => { try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; } };
export const choice = () => decide(stored(), (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true);

// Google exige recibir el objeto `arguments`, no un arreglo.
function gtag(..._: unknown[]) { window.dataLayer!.push(arguments); }

function start() {
  if (INFORMATIVA || !REAL) return;
  w[`ga-disable-${GA_ID}`] = false;
  window.pm = { track(name, params) { const e = safeEvent(name, params); if (e) try { gtag('event', ...e); } catch { /* la medición nunca detiene el sitio */ } } };
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer ?? [];
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date());
  gtag('config', GA_ID, { page_location: safeUrl(location.href), page_referrer: safeUrl(document.referrer), allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.append(s);
}

function stop() {
  w[`ga-disable-${GA_ID}`] = true;
  window.pm = undefined;
  const root = location.hostname.replace(/^www\./, '');
  for (const c of document.cookie.split('; ')) {
    const name = c.split('=')[0];
    if (/^_ga(_|$)/.test(name)) for (const d of ['', `; domain=${root}`, `; domain=.${root}`]) document.cookie = `${name}=; max-age=0; path=/${d}`;
  }
}

const bar = INFORMATIVA ? null : document.querySelector<HTMLElement>('[data-consent]');
function show(open: boolean) {
  if (!bar) return;
  bar.hidden = !open;
  document.documentElement.style.setProperty('--consent', open ? `${bar.offsetHeight + 8}px` : '0px');
}
function apply() {
  const c = choice();
  if (c === 'si') start(); else stop();
  show(c === null);
  document.dispatchEvent(new CustomEvent('medicion', { detail: c }));
}

export function choose(c: Choice) {
  memory = c;
  try { localStorage.setItem(KEY, c); } catch { /* sin almacenamiento: vale para esta página */ }
  apply();
}

if (!INFORMATIVA) {
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-measure]');
    if (b) choose(b.dataset.measure as Choice);
  });
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { memory = null; apply(); } });
  window.addEventListener('resize', () => { if (bar && !bar.hidden) show(true); });
  apply();
}
