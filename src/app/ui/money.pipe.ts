import { Pipe, type PipeTransform } from '@angular/core';
import { formatBRL, formatPct } from '../core/money';

@Pipe({ name: 'brl' })
export class BrlPipe implements PipeTransform {
  transform(cents: number | null | undefined, mode: 'full' | 'compact' | 'sign' = 'full'): string {
    if (cents === null || cents === undefined) return '—';
    if (mode === 'compact') return formatBRL(cents, { compact: true });
    if (mode === 'sign') return formatBRL(cents, { sign: true });
    return formatBRL(cents);
  }
}

@Pipe({ name: 'pct' })
export class PctPipe implements PipeTransform {
  transform(value: number | null | undefined, decimals = 0): string {
    return formatPct(value ?? null, decimals);
  }
}
