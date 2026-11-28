/** 'AAAA-MM-DD' */
export type ISODate = string;
/** 'AAAA-MM' */
export type Month = string;

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const pad = (n: number) => String(n).padStart(2, '0');

/** Data de hoje no fuso local do aparelho (nunca UTC). */
export function todayISO(now: Date = new Date()): ISODate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function currentMonth(now: Date = new Date()): Month {
  return monthOf(todayISO(now));
}

export function monthOf(date: ISODate): Month {
  return date.slice(0, 7);
}

export function dayOf(date: ISODate): number {
  return parseInt(date.slice(8, 10), 10);
}

function split(month: Month): [number, number] {
  return [parseInt(month.slice(0, 4), 10), parseInt(month.slice(5, 7), 10)];
}

export function addMonths(month: Month, n: number): Month {
  const [y, m] = split(month);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** Diferença em meses (b - a). */
export function monthDiff(a: Month, b: Month): number {
  const [ya, ma] = split(a);
  const [yb, mb] = split(b);
  return (yb - ya) * 12 + (mb - ma);
}

export function daysInMonth(month: Month): number {
  const [y, m] = split(month);
  return new Date(y, m, 0).getDate();
}

/** Dia dentro do mês, limitado ao último dia (31 em fevereiro → 28/29). */
export function dateInMonth(month: Month, day: number): ISODate {
  return `${month}-${pad(Math.min(Math.max(1, day), daysInMonth(month)))}`;
}

export function monthLabel(month: Month): string {
  const [y, m] = split(month);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Para usar no meio de frases: "setembro de 2026". */
export function monthLong(month: Month): string {
  const [y, m] = split(month);
  return `${MONTHS[m - 1].toLowerCase()} de ${y}`;
}

export function monthName(month: Month): string {
  return MONTHS[split(month)[1] - 1].toLowerCase();
}

export function shortMonthLabel(month: Month): string {
  return MONTHS[split(month)[1] - 1].slice(0, 3).toLowerCase();
}

/** "28 de novembro" / "Hoje" / "Ontem" */
export function dayLabel(date: ISODate, today: ISODate = todayISO()): string {
  if (date === today) return 'Hoje';
  const t = new Date(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  t.setDate(t.getDate() - 1);
  if (date === todayISO(t)) return 'Ontem';
  const d = new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
  const weekday = d.toLocaleDateString('pt-BR', { weekday: 'long' });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${dayOf(date)} de ${monthName(monthOf(date))}`;
}

export function shortDate(date: ISODate): string {
  return `${pad(dayOf(date))}/${date.slice(5, 7)}`;
}
