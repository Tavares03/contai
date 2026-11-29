/**
 * Transforma as linhas do extrato em lançamentos do app, decidindo o que é novo,
 * o que já existe, o que é parcela de compra conhecida e o que deve ser ignorado.
 */
import { addMonths, dateInMonth, dayOf, monthDiff, monthOf } from '../dates';
import { hashId } from '../data/store';
import {
  PENDING_CATEGORY_ID,
  PESSOAL,
  type Brand,
  type Category,
  type CategoryRule,
  type Cents,
  type Expense,
  type Income,
  type IncomeAvulsa,
  type IncomeVenda,
  type ISODate,
  type PaymentMethod,
  type SpaceId,
} from '../models';
import { findRule, guessCategory, ignoredReason, normalizeKey, parseInstallment, prettyName } from './categorize';
import type { RawTx, StatementKind } from './parse';

export interface ImportSource {
  kind: StatementKind;
  /** Cartão de crédito (fatura) ou cartão de débito da conta (opcional). */
  cardId: string | null;
  /** Marca do arquivo inteiro (num negócio com marcas); null = Geral. */
  brandId?: string | null;
}

export type RowStatus = 'novo' | 'importado' | 'repetido' | 'parcela' | 'ignorado';
export type RowKind = 'gasto' | 'venda' | 'renda';

export interface ImportRow {
  uid: string;
  importId: string;
  kind: RowKind;
  /** Data da compra (nas parcelas, recuada até a 1ª). */
  date: ISODate;
  /** Valor total (nas parcelas: parcela × número de parcelas). */
  amount: Cents;
  /** Valor da linha no extrato. */
  lineAmount: Cents;
  text: string;
  key: string;
  name: string;
  method: PaymentMethod;
  installment: { index: number; count: number } | null;
  categoryId: string;
  categorySource: 'nome salvo' | 'palavra' | 'pendente' | 'manual' | null;
  status: RowStatus;
  reason: string | null;
  include: boolean;
  /** Gasto lançado à mão que parece ser o mesmo. */
  duplicateOf: Expense | null;
  /** Marca do lançamento (null = Geral). */
  brandId: string | null;
}

export interface PlanContext {
  source: ImportSource;
  space: SpaceId;
  expenses: Expense[];
  incomes: Income[];
  rules: CategoryRule[];
  categories: Category[];
  /** true quando as saídas vêm com sinal positivo no arquivo. */
  expensesPositive: boolean;
  /** Marcas ativas do negócio (para validar a marca lembrada num nome salvo). */
  brands?: Brand[];
}

/** As saídas costumam ser a maioria do extrato: esse é o sinal delas. */
export function guessExpensesPositive(rows: RawTx[]): boolean {
  const pos = rows.filter((r) => r.amount > 0).length;
  return pos > rows.length - pos;
}

/** Mês que a maior parte das linhas (sem parcelas) usa — referência para as datas das parcelas. */
function referenceMonth(rows: RawTx[]): string | null {
  const counts = new Map<string, number>();
  for (const r of rows) {
    if (parseInstallment(r.text)) continue;
    counts.set(monthOf(r.date), (counts.get(monthOf(r.date)) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [m, n] of counts) if (!best || n > (counts.get(best) ?? 0) || (n === counts.get(best) && m > best)) best = m;
  if (best) return best;
  return rows.length ? rows.map((r) => monthOf(r.date)).sort().at(-1)! : null;
}

function shiftDate(date: ISODate, months: number): ISODate {
  return dateInMonth(addMonths(monthOf(date), months), dayOf(date));
}

function daysApart(a: ISODate, b: ISODate): number {
  const da = new Date(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)).getTime();
  const db = new Date(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)).getTime();
  return Math.abs(da - db) / 86400000;
}

const METHOD_FOR_ACCOUNT = (text: string): PaymentMethod => (/\bPIX\b/i.test(text) ? 'pix' : 'debito');

export function buildPlan(raw: RawTx[], ctx: PlanContext): ImportRow[] {
  const sourceKey = `${ctx.space}|${ctx.source.kind}|${ctx.source.cardId ?? 'conta'}`;
  const ref = referenceMonth(raw);
  const existingIds = new Set<string>();
  for (const e of ctx.expenses) {
    existingIds.add(e.id);
    if (e.importId) existingIds.add(e.importId);
  }
  for (const i of ctx.incomes) {
    existingIds.add(i.id);
    if ('importId' in i && i.importId) existingIds.add(i.importId);
  }
  const seenTuples = new Map<string, number>();
  const seenPurchases = new Set<string>();
  const usedManual = new Set<string>();
  const sign = ctx.expensesPositive ? 1 : -1;

  return raw.map((r, idx) => {
    const direction: 'saida' | 'entrada' = Math.sign(r.amount) === sign ? 'saida' : 'entrada';
    const lineAmount = Math.abs(r.amount);
    const key = normalizeKey(r.text);
    const installment = ctx.source.kind === 'cartao' && direction === 'saida' ? parseInstallment(r.text) : null;

    // Data e valor da compra inteira, nas parcelas.
    let date = r.date;
    let amount = lineAmount;
    if (installment) {
      amount = lineAmount * installment.count;
      const back = installment.index - 1;
      // Se a linha já vem com a data original da compra (comum em faturas), não recua.
      const alreadyOriginal = ref !== null && monthDiff(monthOf(r.date), ref) >= back;
      if (back > 0 && !alreadyOriginal) date = shiftDate(r.date, -back);
    }

    // Id que se repete se o mesmo arquivo (ou outra fatura da mesma compra) for importado de novo.
    let importId: string;
    if (installment) {
      importId = hashId(`${sourceKey}|parc|${key}|${installment.count}|${lineAmount}|${monthOf(date)}`, 'im');
    } else if (r.bankId) {
      importId = hashId(`${sourceKey}|id|${r.bankId}|${r.date}|${r.amount}`, 'im');
    } else {
      const tuple = `${r.date}|${r.amount}|${normalizeKey(r.text) || r.text}`;
      const n = (seenTuples.get(tuple) ?? 0) + 1;
      seenTuples.set(tuple, n);
      importId = hashId(`${sourceKey}|${tuple}|${n}`, 'im');
    }

    const method: PaymentMethod = ctx.source.kind === 'cartao' ? 'credito' : METHOD_FOR_ACCOUNT(r.text);
    const kind: RowKind = direction === 'saida' ? 'gasto' : ctx.space !== PESSOAL ? 'venda' : 'renda';

    const row: ImportRow = {
      uid: `${idx}`,
      importId,
      kind,
      date,
      amount,
      lineAmount,
      text: r.text,
      key,
      name: prettyName(r.text) || 'Lançamento do extrato',
      method,
      installment,
      categoryId: PENDING_CATEGORY_ID,
      categorySource: null,
      status: 'novo',
      reason: null,
      include: true,
      duplicateOf: null,
      brandId: ctx.space !== PESSOAL ? (ctx.source.brandId ?? null) : null,
    };

    const ignored = ignoredReason(r.text, direction, ctx.source.kind);
    if (ignored) {
      row.status = 'ignorado';
      row.reason = ignored;
      row.include = false;
      return row;
    }

    if (existingIds.has(importId)) {
      row.status = 'importado';
      row.reason = installment
        ? `Parcela ${installment.index}/${installment.count} de uma compra que já está no app`
        : 'Já importado antes';
      row.include = false;
      return row;
    }

    if (installment) {
      if (seenPurchases.has(importId)) {
        row.status = 'parcela';
        row.reason = `Outra parcela (${installment.index}/${installment.count}) da mesma compra, já na lista`;
        row.include = false;
        return row;
      }
      seenPurchases.add(importId);
    }

    if (kind === 'gasto') {
      // Nome salvo pelo usuário > palavras conhecidas > pendente.
      const rule = findRule(key, ctx.rules);
      const active = new Set(ctx.categories.filter((c) => !c.archived).map((c) => c.id));
      if (rule && active.has(rule.categoryId)) {
        row.categoryId = rule.categoryId;
        row.categorySource = 'nome salvo';
        if (rule.name) row.name = rule.name;
        // O nome salvo pode lembrar a marca também ("IFOOD *FRANGO" → Frango).
        if (rule.brandId && ctx.brands?.some((b) => b.id === rule.brandId)) row.brandId = rule.brandId;
      } else {
        const guess = guessCategory(r.text, ctx.categories, ctx.space);
        if (guess) {
          row.categoryId = guess;
          row.categorySource = 'palavra';
        } else row.categorySource = 'pendente';
      }

      // Gasto lançado à mão com o mesmo valor e data próxima.
      const dup = ctx.expenses.find((e) => {
        if (usedManual.has(e.id) || e.importId) return false;
        if ((e.method === 'credito') !== (method === 'credito')) return false;
        if (installment) {
          return (
            e.installments === installment.count &&
            Math.abs(e.amount - amount) <= installment.count &&
            Math.abs(monthDiff(monthOf(e.date), monthOf(date))) <= 1
          );
        }
        return e.amount === amount && daysApart(e.date, date) <= 3;
      });
      if (dup) {
        usedManual.add(dup.id);
        row.status = 'repetido';
        row.duplicateOf = dup;
        row.reason = 'Parece que você já lançou este gasto';
        row.include = false;
      }
    } else if (kind === 'renda') {
      // No Pessoal o salário costuma já ser renda fixa: entradas vêm desmarcadas.
      row.include = false;
      row.reason = 'Entrada na conta: marque para lançar como renda avulsa';
    }
    return row;
  });
}

export interface PlanResult {
  expenses: Expense[];
  incomes: Income[];
  /** Gastos lançados à mão que ganham o id do extrato (para não perguntar de novo). */
  linked: Expense[];
}

/** Converte as linhas marcadas em itens para gravar. */
export function planToEntries(rows: ImportRow[], source: ImportSource, now = Date.now()): PlanResult {
  const expenses: Expense[] = [];
  const incomes: Income[] = [];
  const linked: Expense[] = [];
  rows.forEach((r, i) => {
    if (r.status === 'repetido' && !r.include && r.duplicateOf) {
      linked.push({ ...r.duplicateOf, importId: r.importId });
      return;
    }
    if (!r.include) return;
    if (r.kind === 'gasto') {
      const pending = r.categoryId === PENDING_CATEGORY_ID;
      const e: Expense = {
        id: r.importId,
        description: r.name,
        amount: r.amount,
        date: r.date,
        categoryId: r.categoryId,
        method: r.method,
        cardId: r.method === 'credito' || r.method === 'debito' ? source.cardId : null,
        installments: r.installment?.count ?? 1,
        createdAt: now + i,
        importId: r.importId,
        bankText: r.text,
        importKey: r.key || null,
      };
      if (pending) e.pending = true;
      if (r.brandId) e.brandId = r.brandId;
      expenses.push(e);
    } else if (r.kind === 'venda') {
      const v: IncomeVenda = {
        id: r.importId,
        name: r.name,
        kind: 'venda',
        date: r.date,
        amount: r.amount,
        createdAt: now + i,
        importId: r.importId,
      };
      if (r.brandId) v.brandId = r.brandId;
      incomes.push(v);
    } else {
      const a: IncomeAvulsa = {
        id: r.importId,
        name: r.name,
        kind: 'avulsa',
        month: monthOf(r.date),
        amount: r.amount,
        importId: r.importId,
      };
      incomes.push(a);
    }
  });
  return { expenses, incomes, linked };
}
