// Imagen que aparece al compartir el sitio (1200×630). Uso: npm run og
import sharp from 'sharp';
const bg = Buffer.from('<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="g" cx="75%" cy="45%"><stop stop-color="#17506F"/><stop offset="1" stop-color="#0A2A3F"/></radialGradient></defs><rect width="1200" height="630" fill="url(#g)"/></svg>');
const layers = [];
for (const [i, c] of ['negro', 'cafe', 'gris', 'blanco', 'beige', 'azul', 'rojo'].entries()) {
  const tray = await sharp(`src/assets/trays/${c}.png`).resize(430).toBuffer();
  const input = await sharp(tray).affine([[.92, .42], [-.34, .58]], { background: '#0000' }).png().toBuffer();
  layers.push({ input, left: 590, top: 268 - i * 41 });
}
const word = await sharp('src/assets/brand/wordmark-light.png').resize({ height: 74 }).toBuffer();
const symbol = await sharp('src/assets/brand/symbol.png').resize({ height: 104 }).toBuffer();
const text = (t, dpi) => ({ text: { text: `<span foreground="white">${t}</span>`, font: 'Archivo, Liberation Sans, sans bold', rgba: true, dpi } });
layers.push({ input: symbol, left: 70, top: 70 }, { input: word, left: 226, top: 98 },
  { input: text('Charolas para el\nritmo de tu\noperación', 330), left: 74, top: 262 });
await sharp(bg).composite(layers).jpeg({ quality: 86, mozjpeg: true }).toFile('public/og/polymart.jpg');
