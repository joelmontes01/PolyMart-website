/**
 * Identidad del responsable para el aviso de privacidad. Los valores llegan de
 * los secretos AVISO_NOMBRE y AVISO_DOMICILIO; nunca se escriben en el repositorio.
 * Los mensajes describen el problema sin repetir el valor.
 */
export interface Legal { name: string; address: string }
const tidy = (v?: string) => (v ?? '').replace(/\s+/g, ' ').trim();
const FISCAL = /\b[A-ZÑ&]{3,4}[ -]?\d{6}[ -]?[A-Z0-9]{3}\b|\b[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d\b|\bR\.? ?F\.? ?C\b|\bCURP\b/i;
const PLACEHOLDER = /pendiente|por definir|ejemplo|ficticio|x{3,}|\[|\]|<|>|@/i;

export function readLegal(env: Record<string, string | undefined>): Legal {
  return { name: tidy(env.AVISO_NOMBRE), address: tidy(env.AVISO_DOMICILIO) };
}

export function legalProblems({ name, address }: Legal): string[] {
  const out: string[] = [];
  if (!name) out.push('Falta AVISO_NOMBRE.');
  else if (!/^[\p{L}.'’ -]{5,120}$/u.test(name) || name.split(' ').length < 2 || PLACEHOLDER.test(name)) out.push('AVISO_NOMBRE debe ser el nombre legal completo, solo con letras.');
  if (!address) out.push('Falta AVISO_DOMICILIO.');
  else {
    if (address.length < 30 || address.length > 300 || !/\b\d{5}\b/.test(address) || !address.includes(',') || PLACEHOLDER.test(address)) out.push('AVISO_DOMICILIO debe incluir calle, número, colonia, municipio, estado y código postal.');
    if (/apartado postal/i.test(address)) out.push('AVISO_DOMICILIO no puede ser un apartado postal.');
  }
  if (FISCAL.test(name) || FISCAL.test(address)) out.push('Los datos del aviso parecen incluir una clave fiscal o de identidad. Quítala.');
  return out;
}
