import { digitsToCents, formatBRL, formatPct, parseBRL } from './money';

const norm = (s: string) => s.replace(/\s/g, ' ');

describe('formatBRL', () => {
  it('formata centavos como reais', () => {
    expect(norm(formatBRL(123456))).toBe('R$ 1.234,56');
  });

  it('mostra sinal negativo quando pedido', () => {
    const s = formatBRL(-500, { sign: true });
    expect(s).toContain('-');
    expect(s).toContain('5,00');
  });

  it('mostra + para positivo quando sign=true', () => {
    expect(formatBRL(500, { sign: true })).toContain('+');
  });

  it('formato compacto sem centavos', () => {
    expect(norm(formatBRL(176000, { compact: true }))).toBe('R$ 1.760');
  });
});

describe('digitsToCents', () => {
  it('preenche da direita', () => {
    expect(digitsToCents('1')).toBe(1);
    expect(digitsToCents('1234')).toBe(1234);
    expect(digitsToCents('')).toBe(0);
  });

  it('ignora o que não é dígito', () => {
    expect(digitsToCents('R$ 12,34')).toBe(1234);
  });
});

describe('parseBRL', () => {
  it('entende formato brasileiro', () => {
    expect(parseBRL('1.234,56')).toBe(123456);
    expect(parseBRL('12,5')).toBe(1250);
    expect(parseBRL('12')).toBe(1200);
    expect(parseBRL('R$ 3.000,00')).toBe(300000);
  });

  it('recusa texto inválido', () => {
    expect(parseBRL('abc')).toBeNull();
    expect(parseBRL('')).toBeNull();
  });
});

describe('formatPct', () => {
  it('null e infinito viram traço', () => {
    expect(formatPct(null)).toBe('—');
    expect(formatPct(Infinity)).toBe('—');
    expect(formatPct(NaN)).toBe('—');
  });

  it('arredonda', () => {
    expect(formatPct(30.4)).toBe('30%');
    expect(formatPct(12.345, 1)).toBe('12,3%');
  });
});
