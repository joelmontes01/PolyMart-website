// Candado de publicación. Nunca imprime los datos legales.
//   node scripts/check-release.mjs           comprueba confirmación y datos
//   node scripts/check-release.mjs --dist    comprueba además el aviso ya compilado
import { readFileSync } from 'node:fs';
import { legalProblems, readLegal } from '../src/lib/legal.ts';

const legal = readLegal(process.env), problems = legalProblems(legal);
if (process.env.CONFIRMAR !== 'PUBLICAR') problems.push('Escribe PUBLICAR en el campo de confirmación.');
if (process.argv.includes('--dist') && !problems.length) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const html = readFileSync('dist/aviso-de-privacidad/index.html', 'utf8'), has = (v) => html.includes(v) || html.includes(esc(v));
  if (!html.includes('data-legal="completo"') || !has(legal.name) || !has(legal.address)) problems.push('El aviso compilado no está completo.');
}
if (problems.length) { console.error(`Publicación detenida:\n${problems.map((p) => `- ${p}`).join('\n')}\nPasos: docs/AVISO-PRIVACIDAD.md`); process.exit(1); }
console.log('Datos legales completos y publicación confirmada.');
