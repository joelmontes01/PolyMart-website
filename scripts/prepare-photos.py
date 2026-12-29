"""Genera los recortes de charola que usa el configurador.

Entrada:  originals/*.jpg  (fotos de PolyMart tal como vienen de Drive)
Salida:   src/assets/trays/<color>.png  (1200x900, fondo transparente)
          src/data/tray-colors.json     (color medido, usado en los círculos)

Uso: npm run photos     (requiere: pip install pillow numpy scipy)

Qué hace: endereza la perspectiva, recorta la charola y quita fondo y sombra.
Los tonos se conservan, salvo tres correcciones documentadas en ASSET_SOURCES.md:
  - gris:   la foto de catálogo sale casi negra; se iguala al gris de
            originals/real-gris-frontal.jpg (foto real sin retoque).
  - café:   sale rojizo; se lleva al café de las fotos en servicio
            (originals/catalogo-*-cafe.jpg).
  - blanco: se corrige la exposición, porque sale gris medio.
"""
import json, pathlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'originals', ROOT / 'src/assets/trays'
W, H, SS = 1200, 900, 3
RADIUS = 0.118      # radio de esquina / ancho
INSET = 5           # px que se recortan del borde para no arrastrar fondo

def load(name): return Image.open(SRC / name).convert('RGB')

def color_mask(im):
    a = np.asarray(im).astype(int)
    m = (a.max(2) - a.min(2)) > 60
    m = ndimage.binary_fill_holes(ndimage.binary_opening(m, iterations=2))
    lab, n = ndimage.label(m)
    return lab == 1 + np.argmax(ndimage.sum(m, lab, range(1, n + 1)))

def corners(mask):
    """Ajusta una recta a cada lado y devuelve las 4 intersecciones."""
    ys, xs = np.where(mask); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    cx = np.arange(int(x0 + .2*(x1-x0)), int(x1 - .2*(x1-x0)))
    cy = np.arange(int(y0 + .25*(y1-y0)), int(y1 - .25*(y1-y0)))
    top = np.polyfit(cx, [np.argmax(mask[:, x]) for x in cx], 1)
    bot = np.polyfit(cx, [mask.shape[0]-1-np.argmax(mask[::-1, x]) for x in cx], 1)
    lef = np.polyfit(cy, [np.argmax(mask[y]) for y in cy], 1)
    rig = np.polyfit(cy, [mask.shape[1]-1-np.argmax(mask[y, ::-1]) for y in cy], 1)
    def hit(h, v):
        y = (h[0]*v[1] + h[1]) / (1 - h[0]*v[0]); return (v[0]*y + v[1], y)
    return [hit(top, lef), hit(top, rig), hit(bot, rig), hit(bot, lef)]

def rectify(im, quad):
    dst = [(0, 0), (W, 0), (W, H), (0, H)]; A, b = [], []
    for (x, y), (u, v) in zip(dst, quad):
        A += [[x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]]; b += [u, v]
    return im.transform((W, H), Image.PERSPECTIVE, np.linalg.solve(np.array(A, float), np.array(b, float)), Image.BICUBIC)

def alpha():
    m = Image.new('L', (W*SS, H*SS), 0); i = INSET*SS
    ImageDraw.Draw(m).rounded_rectangle([i, i, W*SS-i, H*SS-i], RADIUS*W*SS, fill=255)
    return m.resize((W, H), Image.LANCZOS)

def surface(im):
    a = np.asarray(im)[H//4:3*H//4, W//5:4*W//5].reshape(-1, 3)
    return np.median(a, 0)

def retone(im, target):
    """Lleva la superficie al tono pedido sin perder sombras ni textura."""
    a = np.asarray(im).astype(float) / 255; m = surface(im) / 255; t = np.array(target) / 255
    out = a * t / m if t.mean() < m.mean() else a ** (np.log(t) / np.log(m))
    return Image.fromarray((np.clip(out, 0, 1) * 255).round().astype('uint8'))

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    q_blue = corners(color_mask(load('charola-mediana-azul.jpg')))
    q_brown = corners(color_mask(load('charola-mediana-cafe.jpg')))
    red = load('charola-mediana-rojo-alta.jpg')
    real = np.asarray(load('real-gris-frontal.jpg'))[180:560, 220:740].reshape(-1, 3)
    gray = np.median(real, 0); print('gris real medido', gray)
    white = load('charola-mediana-blanco.jpg')
    jobs = {
        'rojo': (red, corners(color_mask(red)), None),
        'azul': (load('charola-mediana-azul.jpg'), q_blue, None),
        'negro': (load('charola-mediana-negro.jpg'), q_brown, None),
        'cafe': (load('charola-mediana-cafe.jpg'), q_brown, (104, 53, 31)),
        'gris': (white, q_blue, gray),
        'blanco': (white, q_blue, (238, 238, 235)),
        'beige': (load('charola-mediana-beige.jpg'), q_blue, None),
    }
    a, colors = alpha(), {}
    for name, (im, quad, tone) in jobs.items():
        t = rectify(im, quad)
        if tone is not None: t = retone(t, tone)
        colors[name] = '#%02X%02X%02X' % tuple(int(round(v)) for v in surface(t))
        t = t.convert('RGBA'); t.putalpha(a); t.save(OUT / f'{name}.png', optimize=True)
    (ROOT / 'src/data/tray-colors.json').write_text(json.dumps(colors, indent=2) + '\n'); print(colors)

if __name__ == '__main__': main()
