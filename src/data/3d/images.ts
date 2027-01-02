import type { Product3D } from './products';
type Mod = { default: ImageMetadata };
const files = import.meta.glob<Mod>('../../assets/3d/productos/*.webp', { eager: true });
const scenes = import.meta.glob<Mod>('../../assets/3d/escenas/*.webp', { eager: true });
/** Render propio de un producto en un color. Falla al compilar si falta. */
export function productImage(p: Product3D, color: string = p.cover): ImageMetadata {
  const m = files[`../../assets/3d/productos/${p.sku}-${color}.webp`];
  if (!m) throw new Error(`Falta la imagen de ${p.sku} en ${color}`);
  return m.default;
}
export const sceneImage = (name: string): ImageMetadata => {
  const m = scenes[`../../assets/3d/escenas/${name}.webp`];
  if (!m) throw new Error(`Falta la escena ${name}`);
  return m.default;
};
