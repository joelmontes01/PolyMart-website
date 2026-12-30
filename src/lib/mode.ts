/**
 * Versión del sitio, elegida al compilar con PUBLIC_MODO_SITIO.
 *  - "informativa": sin Analytics, sin campos de datos personales y sin conectores.
 *  - sin valor o "completa": todas las funciones; publicar exige los datos legales.
 * Ver docs/LANZAMIENTO.md
 */
export const INFORMATIVA: boolean = import.meta.env.PUBLIC_MODO_SITIO === 'informativa';
