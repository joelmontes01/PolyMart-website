/**
 * Todas las fotos del sitio. Para cambiar una, reemplaza el archivo o su import;
 * no hace falta tocar componentes. Procedencia: ASSET_SOURCES.md
 */
import { getImage } from 'astro:assets';
import rojo from '../assets/trays/rojo.png';
import azul from '../assets/trays/azul.png';
import negro from '../assets/trays/negro.png';
import cafe from '../assets/trays/cafe.png';
import gris from '../assets/trays/gris.png';
import blanco from '../assets/trays/blanco.png';
import beige from '../assets/trays/beige.png';
import texturaCafe from '../assets/photos/textura-cafe.jpg';
import texturaGris from '../assets/photos/textura-gris.jpg';
import azulMesa from '../assets/photos/azul-mesa.jpg';
import servicioRojo from '../assets/photos/servicio-rojo.jpg';
import servicioCafe from '../assets/photos/servicio-cafe.jpg';
import barraCafe from '../assets/photos/barra-cafe.jpg';
import portada from '../assets/photos/catalogo-portada.jpg';
import hex from './tray-colors.json';
import type { StockColorId } from '../lib/catalog';

export const TRAYS: Record<StockColorId, ImageMetadata> = { rojo, azul, negro, cafe, gris, blanco, beige };
export const TRAY_HEX: Record<StockColorId, string> = hex;
export const PHOTOS = { texturaCafe, texturaGris, azulMesa, servicioRojo, servicioCafe, barraCafe, portada };

export async function trayUrls(width: number): Promise<Record<StockColorId, string>> {
  const entries = await Promise.all(Object.entries(TRAYS).map(async ([id, src]) =>
    [id, (await getImage({ src, width, format: 'webp', quality: 84 })).src] as const));
  return Object.fromEntries(entries) as Record<StockColorId, string>;
}
