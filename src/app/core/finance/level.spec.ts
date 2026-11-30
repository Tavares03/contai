import { describe, expect, it } from 'vitest';
import { coinTier, countActiveDays, GOLD, SILVER } from './level';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 29, 12);

describe('coinTier', () => {
  it('começa em bronze, sem dados', () => {
    const r = coinTier({ firstAt: null, activeDays: 0, mood: 'feliz', hasData: false, now });
    expect(r.tier).toBe('bronze');
    expect(r.next).toBe('prata');
  });

  it('vira prata com tempo de uso e mês estável', () => {
    const r = coinTier({
      firstAt: now - SILVER.days * DAY,
      activeDays: SILVER.activeDays,
      mood: 'tranquilo',
      hasData: true,
      now,
    });
    expect(r.tier).toBe('prata');
    expect(r.missing.length).toBeGreaterThan(0);
  });

  it('volta para bronze quando o mês fica ruim', () => {
    const r = coinTier({
      firstAt: now - 100 * DAY,
      activeDays: 60,
      mood: 'triste',
      hasData: true,
      now,
    });
    expect(r.tier).toBe('bronze');
    expect(r.economy).toBe('ruim');
  });

  it('chega ao ouro com muito uso e mês ótimo', () => {
    const r = coinTier({
      firstAt: now - GOLD.days * DAY,
      activeDays: GOLD.activeDays,
      mood: 'radiante',
      hasData: true,
      now,
    });
    expect(r.tier).toBe('ouro');
    expect(r.next).toBeNull();
    expect(r.missing).toEqual([]);
  });

  it('fica na prata se o tempo de ouro chegou mas o mês só está estável', () => {
    const r = coinTier({
      firstAt: now - 90 * DAY,
      activeDays: 50,
      mood: 'apreensivo',
      hasData: true,
      now,
    });
    expect(r.tier).toBe('prata');
    expect(r.missing.some((m) => m.includes('20%'))).toBe(true);
  });
});

describe('countActiveDays', () => {
  it('conta dias diferentes', () => {
    expect(countActiveDays([now, now + 1000, now + DAY, 0])).toBe(2);
  });
});
