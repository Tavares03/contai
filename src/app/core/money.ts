/** Dinheiro sempre em centavos inteiros. */
export type Cents = number;

const full = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compactFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatBRL(cents: Cents, opts: { sign?: boolean; compact?: boolean } = {}): string {
  const value = (opts.sign ? Math.abs(cents) : cents) / 100;
  const text = (opts.compact ? compactFmt : full).format(value);
  if (!opts.sign) return text;
  if (cents > 0) return `+ ${text}`;
  if (cents < 0) return `- ${text}`;
  return text;
}

/** Máscara de digitação: os dígitos preenchem da direita ("1234" → 12,34). */
export function digitsToCents(input: string): Cents {
  const digits = input.replace(/\D/g, '').slice(0, 13);
  return digits ? parseInt(digits, 10) : 0;
}

/** Converte texto no formato brasileiro ("1.234,56") em centavos. */
export function parseBRL(input: string): Cents | null {
  const cleaned = input.replace(/R\$/i, '').replace(/\s/g, '');
  if (!/^-?[\d.]+(,\d{0,2})?$/.test(cleaned)) return null;
  const [intPart, decPart = ''] = cleaned.split(',');
  const negative = intPart.startsWith('-');
  const intDigits = intPart.replace(/[-.]/g, '');
  if (!intDigits) return null;
  const cents = parseInt(intDigits, 10) * 100 + parseInt((decPart + '00').slice(0, 2), 10);
  return negative ? -cents : cents;
}

export function formatPct(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return (
    new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    }).format(value) + '%'
  );
}

/** Percentual seguro: retorna null quando o divisor é 0. */
export function pctOf(part: number, whole: number): number | null {
  if (!whole) return null;
  return (part / whole) * 100;
}
