/** Formata os dígitos do telefone (sem DDI) como (DD) 9XXXX-XXXX. */
export function formatPhone(digits: string): string {
  const d = digits.replace(/\D/g, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Telefone válido para o portal: DDD + 8 ou 9 dígitos (espelha backend/lib/phone.ts). */
export function telefoneValido(valor: string): boolean {
  const n = valor.replace(/\D/g, '').length;
  return n >= 10 && n <= 11;
}
