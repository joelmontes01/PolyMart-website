// Candado de publicación. Nunca imprime los datos legales.
//   node scripts/check-release.mjs           comprueba confirmación, versión y datos
//   node scripts/check-release.mjs --dist    comprueba además el sitio ya compilado
// La versión se elige con PUBLIC_MODO_SITIO: informativa o completa.
import { readFileSync, readdirSync } from 'node:fs';
import { legalProblems, readLegal } from '../src/lib/legal.ts';

const mode = process.env.PUBLIC_MODO_SITIO, legal = readLegal(process.env), problems = [];
if (process.env.CONFIRMAR !== 'PUBLICAR') problems.push('Escribe PUBLICAR en el campo de confirmación.');
if (mode === 'completa') problems.push(...legalProblems(legal));
else if (mode !== 'informativa') problems.push('Elige la versión: informativa o completa.');

if (process.argv.includes('--dist') && !problems.length) {
  const notice = readFileSync('dist/aviso-de-privacidad/index.html', 'utf8');
  if (mode === 'completa') {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const has = (v) => notice.includes(v) || notice.includes(esc(v));
    if (!notice.includes('data-legal="completo"') || !has(legal.name) || !has(legal.address)) problems.push('El aviso compilado no está completo.');
  } else {
    if (!notice.includes('data-legal="provisional"')) problems.push('El aviso compilado no está marcado como provisional.');
    const banned = { Analytics: /googletagmanager|google-analytics|G-B2K4V624GN/, 'la barra de medición': /data-consent/, 'campos de datos personales': /name=\\?["'](name|company|notes|email|phone)\b/, 'un conector': /idempotency-key/i };
    for (const f of readdirSync('dist', { recursive: true })) {
      if (!/\.(html|js)$/.test(f)) continue;
      const text = readFileSync(`dist/${f}`, 'utf8');
      for (const [what, re] of Object.entries(banned)) if (re.test(text)) problems.push(`La versión informativa contiene ${what}: ${f}`);
    }
  }
}
if (problems.length) { console.error(`Publicación detenida:\n${problems.map((p) => `- ${p}`).join('\n')}\nPasos: docs/LANZAMIENTO.md`); process.exit(1); }
console.log(`Publicación confirmada: versión ${mode}.`);
