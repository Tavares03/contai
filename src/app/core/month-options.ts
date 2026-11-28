import { addMonths, currentMonth, monthLabel } from './dates';
import type { Month } from './models';

/** Opções de mês para um <select>: 24 meses para trás e 12 para frente (inclui `ensure`). */
export function monthOptions(ensure?: Month | null): { value: Month; label: string }[] {
  const now = currentMonth();
  const list = Array.from({ length: 37 }, (_, i) => addMonths(now, 12 - i));
  if (ensure && !list.includes(ensure)) list.push(ensure);
  return list.sort((a, b) => (a < b ? 1 : -1)).map((value) => ({ value, label: monthLabel(value) }));
}
