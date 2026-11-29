/**
 * Leitura de extratos (OFX e CSV) no próprio aparelho.
 * Nada aqui depende de Angular: entra texto, sai lista de lançamentos.
 */
import type { Cents, ISODate } from '../models';

/** Um lançamento como veio do arquivo. Valor com o sinal do arquivo. */
export interface RawTx {
  date: ISODate;
  amount: Cents;
  text: string;
  /** Identificador do banco (OFX FITID ou coluna de id do CSV). */
  bankId?: string;
}

export type StatementKind = 'cartao' | 'conta';

export interface ParsedOfx {
  kind: StatementKind | null;
  rows: RawTx[];
}

/** Texto do arquivo: UTF-8 quando possível, senão Windows-1252 (comum em bancos). */
export function decodeStatement(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function looksLikeOfx(text: string): boolean {
  return /<OFX>|OFXHEADER|<STMTTRN>/i.test(text.slice(0, 5000)) || /<STMTTRN>/i.test(text);
}

export function looksLikePdf(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

const pad = (n: number) => String(n).padStart(2, '0');

function validDate(y: number, m: number, d: number): ISODate | null {
  if (!(y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/**
 * Datas como aparecem em extratos brasileiros: 05/11/2026, 05/11/26, 2026-11-05,
 * 05-11-2026, 05.11.2026, 20261105 e 05/11 (sem ano: o mais recente até `today`).
 */
export function parseDate(input: string, today: ISODate): ISODate | null {
  const s = input.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = /^(\d{4})(\d{2})(\d{2})/.exec(s);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return validDate(y, +m[2], +m[1]);
  }
  m = /^(\d{1,2})[/.-](\d{1,2})$/.exec(s);
  if (m) {
    const year = +today.slice(0, 4);
    const d = validDate(year, +m[2], +m[1]);
    if (d && d > today) return validDate(year - 1, +m[2], +m[1]);
    return d;
  }
  // "05 NOV" / "05 nov 2026"
  m = /^(\d{1,2})\s*(?:de\s+)?([a-zç]{3})[a-zç]*\.?(?:\s*(?:de\s+)?(\d{4}))?$/i.exec(s);
  if (m) {
    const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const en = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const key = m[2].toLowerCase();
    let idx = months.indexOf(key);
    if (idx < 0) idx = en.indexOf(key);
    if (idx < 0) return null;
    if (m[3]) return validDate(+m[3], idx + 1, +m[1]);
    const year = +today.slice(0, 4);
    const d = validDate(year, idx + 1, +m[1]);
    if (d && d > today) return validDate(year - 1, idx + 1, +m[1]);
    return d;
  }
  return null;
}

/**
 * Valores: 1.234,56 · -12,34 · R$ 12,34 · 12.34 · (12,34) · 12,34- · 12,34 D.
 * Devolve centavos com sinal, ou null se não for um valor.
 */
export function parseAmount(input: string): Cents | null {
  let s = input.replace(/[\s ]/g, '').replace(/^R\$/i, '').replace(/R\$/gi, '');
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (/[dD]$/.test(s)) {
    negative = true;
    s = s.slice(0, -1);
  } else if (/[cC]$/.test(s)) {
    s = s.slice(0, -1);
  }
  if (s.endsWith('-')) {
    negative = true;
    s = s.slice(0, -1);
  }
  if (s.startsWith('-')) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  s = s.replace(/^R\$/i, '');
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  let intPart: string;
  let decPart = '';
  if (lastComma >= 0 && lastDot >= 0) {
    const dec = Math.max(lastComma, lastDot);
    intPart = s.slice(0, dec).replace(/[.,]/g, '');
    decPart = s.slice(dec + 1);
  } else if (lastComma >= 0) {
    const parts = s.split(',');
    if (parts.length > 2) {
      intPart = parts.join('');
    } else {
      intPart = parts[0];
      decPart = parts[1];
    }
  } else if (lastDot >= 0) {
    const parts = s.split('.');
    // 1.234 ou 1.234.567: separador de milhar; 12.34: decimal.
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3 && parts[0] !== '0')) {
      intPart = parts.join('');
    } else {
      intPart = parts[0];
      decPart = parts[1];
    }
  } else {
    intPart = s;
  }
  if (decPart.length > 2) decPart = decPart.slice(0, 2);
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(decPart)) return null;
  const cents = parseInt(intPart || '0', 10) * 100 + parseInt((decPart + '00').slice(0, 2), 10);
  return negative ? -cents : cents;
}

// ---------------------------------------------------------------- OFX

function ofxTag(block: string, tag: string): string | null {
  const m = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(block);
  return m ? m[1].trim() : null;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'");
}

export function parseOfx(text: string, today: ISODate): ParsedOfx {
  const kind: StatementKind | null = /<CCSTMTRS>|CREDITCARDMSGSRSV1/i.test(text)
    ? 'cartao'
    : /<STMTRS>|BANKMSGSRSV1/i.test(text)
      ? 'conta'
      : null;
  const rows: RawTx[] = [];
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  for (const raw of blocks) {
    const block = raw.split(/<\/STMTTRN>/i)[0];
    const date = parseDate((ofxTag(block, 'DTPOSTED') ?? ofxTag(block, 'DTUSER') ?? '').slice(0, 8), today);
    const amount = parseAmount(ofxTag(block, 'TRNAMT') ?? '');
    if (!date || amount === null || amount === 0) continue;
    const name = decodeEntities(ofxTag(block, 'NAME') ?? '');
    const memo = decodeEntities(ofxTag(block, 'MEMO') ?? '');
    const textParts = [name, memo].filter((p, i, all) => p && all.indexOf(p) === i);
    const fitId = ofxTag(block, 'FITID');
    rows.push({
      date,
      amount,
      text: textParts.join(' - ') || 'Lançamento sem descrição',
      ...(fitId ? { bankId: fitId } : {}),
    });
  }
  return { kind, rows };
}

// ---------------------------------------------------------------- CSV

export interface CsvTable {
  delimiter: string;
  rows: string[][];
}

function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 15).join('\n');
  const count = (ch: string) => {
    let n = 0;
    let quoted = false;
    for (const c of sample) {
      if (c === '"') quoted = !quoted;
      else if (c === ch && !quoted) n += 1;
    }
    return n;
  };
  const candidates = [';', ',', '\t', '|'];
  return candidates.reduce((best, ch) => (count(ch) > count(best) ? ch : best), ';');
}

export function parseCsv(text: string): CsvTable {
  const clean = text.replace(/^﻿/, '');
  const delimiter = detectDelimiter(clean);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (c === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some((x) => x !== '')) rows.push(row);
  return { delimiter, rows };
}

/** Qual coluna é o quê. Valor numa coluna só, ou separado em entrada/saída. */
export interface CsvMapping {
  /** Linha do cabeçalho (-1 se não houver). */
  headerRow: number;
  date: number;
  text: number[];
  amount: number | null;
  credit: number | null;
  debit: number | null;
  id: number | null;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const HEAD = {
  date: /^(data|date|dt)\b|^data\s|^dia$|data.*(compra|lancamento|transacao|movimento|operacao)/,
  text: /descri|historico|^hist|^title$|titulo|estabelecimento|^lancamento|detalhe|^memo$|^nome|complemento|favorecido|^local/,
  amount: /^valor|^amount$|quantia|montante|^value$|^vlr/,
  credit: /credito|entrada|receita|^credit/,
  debit: /debito|saida|despesa|^debit/,
  id: /identificador|^id$|^fitid|codigo da transacao|^documento$|^doc$/,
  skip: /saldo|categoria|category|parcela|cotacao|dolar|^tipo$/,
};

function headerScore(row: string[]): number {
  let score = 0;
  for (const cell of row) {
    const c = norm(cell);
    if (!c) continue;
    if (HEAD.date.test(c) || HEAD.text.test(c) || HEAD.amount.test(c) || HEAD.credit.test(c) || HEAD.debit.test(c)) score += 1;
  }
  return score;
}

/** Tenta entender as colunas sozinho. null quando não dá para ter certeza. */
export function detectCsvMapping(table: CsvTable, today: ISODate): CsvMapping | null {
  const { rows } = table;
  let headerRow = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    if (headerScore(rows[i]) >= 2) {
      headerRow = i;
      break;
    }
  }
  if (headerRow >= 0) {
    const head = rows[headerRow].map(norm);
    const find = (re: RegExp, except: number[] = []) => head.findIndex((h, i) => !except.includes(i) && re.test(h));
    const date = find(HEAD.date);
    const id = find(HEAD.id, [date]);
    const used = [date, id].filter((i) => i >= 0);
    let amount = head.findIndex((h, i) => !used.includes(i) && HEAD.amount.test(h) && !HEAD.skip.test(h));
    let credit: number | null = null;
    let debit: number | null = null;
    if (amount < 0) {
      const c = find(HEAD.credit, used);
      const d = find(HEAD.debit, used);
      if (c >= 0 && d >= 0) {
        credit = c;
        debit = d;
      }
    }
    const taken = [date, id, amount, credit ?? -1, debit ?? -1];
    const text = head
      .map((h, i) => (!taken.includes(i) && HEAD.text.test(h) && !HEAD.skip.test(h) ? i : -1))
      .filter((i) => i >= 0);
    if (date >= 0 && (amount >= 0 || (credit !== null && debit !== null)) && text.length) {
      const mapping: CsvMapping = {
        headerRow,
        date,
        text,
        amount: amount >= 0 ? amount : null,
        credit,
        debit,
        id: id >= 0 ? id : null,
      };
      return rowsFromCsv(table, mapping, today).rows.length ? mapping : null;
    }
  }
  return guessHeaderless(table, today, headerRow);
}

/** Sem cabeçalho reconhecível: acha a coluna de datas, a de valores e a de texto mais longo. */
function guessHeaderless(table: CsvTable, today: ISODate, headerRow: number): CsvMapping | null {
  const body = table.rows.slice(headerRow + 1, headerRow + 41);
  if (!body.length) return null;
  const cols = Math.max(...body.map((r) => r.length));
  const ratio = (fn: (v: string) => boolean, col: number) =>
    body.filter((r) => r[col] !== undefined && r[col] !== '' && fn(r[col])).length / body.length;
  let date = -1;
  let amount = -1;
  let text = -1;
  let bestText = 0;
  for (let c = 0; c < cols; c++) {
    if (date < 0 && ratio((v) => parseDate(v, today) !== null, c) >= 0.7) {
      date = c;
      continue;
    }
    if (amount < 0 && ratio((v) => parseAmount(v) !== null && /\d[.,]\d{2}\s*[-DC]?$|^-?\d+$/.test(v.trim()), c) >= 0.7) {
      amount = c;
      continue;
    }
    const avgLen = body.reduce((s, r) => s + (r[c]?.length ?? 0), 0) / body.length;
    const textual = ratio((v) => /[a-zA-ZÀ-ú]{3}/.test(v), c);
    if (textual >= 0.6 && avgLen > bestText) {
      bestText = avgLen;
      text = c;
    }
  }
  if (date < 0 || amount < 0 || text < 0) return null;
  return { headerRow, date, text: [text], amount, credit: null, debit: null, id: null };
}

export function rowsFromCsv(
  table: CsvTable,
  mapping: CsvMapping,
  today: ISODate,
): { rows: RawTx[]; skipped: number } {
  const out: RawTx[] = [];
  let skipped = 0;
  for (let i = mapping.headerRow + 1; i < table.rows.length; i++) {
    const r = table.rows[i];
    const date = parseDate(r[mapping.date] ?? '', today);
    let amount: Cents | null = null;
    if (mapping.amount !== null) amount = parseAmount(r[mapping.amount] ?? '');
    else if (mapping.credit !== null && mapping.debit !== null) {
      const c = parseAmount(r[mapping.credit] ?? '');
      const d = parseAmount(r[mapping.debit] ?? '');
      if (c) amount = Math.abs(c);
      else if (d) amount = -Math.abs(d);
    }
    const text = mapping.text
      .map((c) => (r[c] ?? '').trim())
      .filter((t, idx, all) => t && all.indexOf(t) === idx)
      .join(' - ');
    if (!date || amount === null || amount === 0) {
      if (r.some((x) => x)) skipped += 1;
      continue;
    }
    const bankId = mapping.id !== null ? (r[mapping.id] ?? '').trim() : '';
    out.push({ date, amount, text: text || 'Lançamento sem descrição', ...(bankId ? { bankId } : {}) });
  }
  return { rows: out, skipped };
}
