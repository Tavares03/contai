import {
  addMonths,
  currentMonth,
  dateInMonth,
  daysInMonth,
  monthLabel,
  monthLong,
  monthOf,
  shortMonthLabel,
  todayISO,
} from './dates';

describe('dates', () => {
  it('todayISO usa a data local, não UTC', () => {
    expect(todayISO(new Date(2026, 10, 28, 23, 30))).toBe('2026-11-28');
    expect(todayISO(new Date(2026, 0, 5, 0, 10))).toBe('2026-01-05');
  });

  it('currentMonth usa a data local', () => {
    expect(currentMonth(new Date(2026, 10, 30, 23, 59))).toBe('2026-11');
  });

  it('monthOf', () => {
    expect(monthOf('2026-11-28')).toBe('2026-11');
  });

  it('addMonths atravessa anos', () => {
    expect(addMonths('2026-11', 2)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-05', 0)).toBe('2026-05');
    expect(addMonths('2026-05', -17)).toBe('2024-12');
  });

  it('daysInMonth', () => {
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2026-11')).toBe(30);
  });

  it('dateInMonth limita ao último dia', () => {
    expect(dateInMonth('2026-02', 31)).toBe('2026-02-28');
    expect(dateInMonth('2026-11', 5)).toBe('2026-11-05');
  });

  it('rótulos em português', () => {
    expect(monthLabel('2026-11')).toBe('Novembro 2026');
    expect(monthLabel('2027-03')).toBe('Março 2027');
    expect(shortMonthLabel('2026-11')).toBe('nov');
    expect(monthLong('2026-09')).toBe('setembro de 2026');
  });
});
