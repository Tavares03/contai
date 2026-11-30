import type { ISODate, Month } from './dates';
import type { Cents } from './money';

export type { Cents, ISODate, Month };

export type PaymentMethod = 'pix' | 'dinheiro' | 'debito' | 'credito';

export const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
];

/** Espaço dos dados: 'pessoal' ou o id de um negócio. */
export type SpaceId = string;
export const PESSOAL: SpaceId = 'pessoal';
/** Id do primeiro negócio (criado quando havia um negócio só). */
export const FIRST_BUSINESS_ID = 'negocio';

/** Itens de um negócio têm `space` com o id dele; sem o campo, são do Pessoal. */
export interface Spaced {
  space?: string;
}

export function spaceOf(item: Spaced): SpaceId {
  return item.space && item.space !== PESSOAL ? item.space : PESSOAL;
}

/** Itens de um negócio podem ser de uma marca; sem marca = "Geral" (custo dividido entre as marcas). */
export interface Branded {
  brandId?: string | null;
}

/** Categoria dos gastos que vieram do extrato sem categoria. */
export const PENDING_CATEGORY_ID = 'pendente';

/** Id de uma categoria padrão de um negócio ("cat-n-insumos" no primeiro, "cat-{id}-insumos" nos outros). */
export function businessCategoryId(businessId: string, key: string): string {
  return `cat-${businessId === FIRST_BUSINESS_ID ? 'n' : businessId}-${key}`;
}

/** Categoria do negócio para o dinheiro que o dono tira para si (pró-labore). */
export function retiradaCategoryId(businessId: string): string {
  return businessCategoryId(businessId, 'retirada');
}

/** @deprecated use retiradaCategoryId(id) — mantido para o primeiro negócio. */
export const RETIRADA_CATEGORY_ID = retiradaCategoryId(FIRST_BUSINESS_ID);

export interface Brand {
  id: string;
  name: string;
  color: string;
  archived?: boolean;
}

export type BusinessTemplate = 'comida' | 'servicos' | 'loja' | 'geral';

export interface Business {
  id: string;
  name: string;
  /** Emoji que identifica o negócio. */
  icon: string;
  color: string;
  template: BusinessTemplate;
  order: number;
  brands: Brand[];
  archived?: boolean;
  createdAt: number;
}

export interface Category extends Spaced {
  id: string;
  name: string;
  icon: string;
  color: string;
  order: number;
  archived?: boolean;
}

export interface Card extends Spaced {
  id: string;
  name: string;
  color: string;
  hasDebit: boolean;
  hasCredit: boolean;
  creditLimit: Cents;
  closingDay: number;
  dueDay: number;
  archived?: boolean;
}

export interface Expense extends Spaced, Branded {
  id: string;
  description: string;
  amount: Cents;
  date: ISODate;
  categoryId: string;
  method: PaymentMethod;
  cardId?: string | null;
  installments: number;
  createdAt: number;
  /** Veio do extrato sem categoria (categoryId = 'pendente'). */
  pending?: boolean;
  /** Identificador do lançamento no extrato (evita importar duas vezes). */
  importId?: string | null;
  /** Texto original do extrato. */
  bankText?: string | null;
  /** Texto do extrato normalizado (chave dos nomes salvos). */
  importKey?: string | null;
  /** Gasto fixo que gerou este lançamento. */
  recurringId?: string | null;
}

export interface IncomeAmountEntry {
  from: Month;
  amount: Cents;
}

export interface IncomeFixa extends Spaced, Branded {
  id: string;
  name: string;
  kind: 'fixa';
  startMonth: Month;
  endMonth?: Month | null;
  history: IncomeAmountEntry[];
}

export interface IncomeAvulsa extends Spaced, Branded {
  id: string;
  name: string;
  kind: 'avulsa';
  month: Month;
  amount: Cents;
  importId?: string | null;
}

/** Venda (ou entrada) de um dia — usada no Negócio. */
export interface IncomeVenda extends Spaced, Branded {
  id: string;
  name: string;
  kind: 'venda';
  date: ISODate;
  amount: Cents;
  createdAt?: number;
  importId?: string | null;
}

export type Income = IncomeFixa | IncomeAvulsa | IncomeVenda;

export interface Goals {
  /** 'goals' no Pessoal; 'goals-{id do negócio}' nos negócios. */
  id: string;
  categoryLimits: Record<string, Cents>;
  cardLimitPct: Record<string, number>;
  savingsPct: number | null;
}

/** Gasto que se repete todo mês e entra sozinho no dia escolhido. */
export interface RecurringExpense extends Spaced, Branded {
  id: string;
  description: string;
  amount: Cents;
  categoryId: string;
  method: PaymentMethod;
  cardId?: string | null;
  /** Dia do mês (1–31; meses curtos usam o último dia). */
  day: number;
  startMonth: Month;
  endMonth?: Month | null;
  /** Último mês já lançado. */
  lastMonth?: Month | null;
  createdAt: number;
}

/** Nome do extrato que o usuário pediu para lembrar. */
export interface CategoryRule extends Spaced, Branded {
  id: string;
  /** Texto do extrato normalizado (ex.: "PG *GUILHERME"). */
  key: string;
  categoryId: string;
  /** Nome que aparece no app no lugar do texto do extrato. */
  name?: string | null;
  createdAt: number;
}

/** Formato antigo (um negócio só), lido para migrar para a coleção `businesses`. */
export interface BusinessSettings {
  id: 'business';
  enabled: boolean;
  name: string;
}

export const DEFAULT_BUSINESS: BusinessSettings = {
  id: 'business',
  enabled: false,
  name: 'Meu negócio',
};

export function goalsIdFor(space: SpaceId): string {
  return space === PESSOAL ? 'goals' : `goals-${space}`;
}

/** Encaixes do Pipo: cada um recebe no máximo uma peça. */
export const MASCOT_SLOTS = [
  'head',
  'clip',
  'ears',
  'eyes',
  'top',
  'outer',
  'scarf',
  'neck',
  'brooch',
  'watch',
  'bracelet',
  'ring',
  'feet',
  'bag',
  'hand',
] as const;
export type MascotSlot = (typeof MASCOT_SLOTS)[number];

/** Uma peça vestida: id do catálogo e, se a peça tiver, a cor escolhida. */
export interface MascotPiece {
  id: string;
  color?: string;
}

/** Níveis da moeda, do começo ao topo: bronze (5 e 10 centavos), prata (50 centavos) e ouro (1 real). */
export const COIN_TIERS = ['bronze', 'prata', 'ouro'] as const;
export type CoinTier = (typeof COIN_TIERS)[number];

/** Cor da moeda: automática (segue o nível), um nível já alcançado, uma cor especial ou personalizada. */
export const COIN_CHOICES = [
  'auto',
  'bronze',
  'prata',
  'ouro',
  'rose',
  'menta',
  'lavanda',
  'ceu',
  'custom',
] as const;
export type CoinChoice = (typeof COIN_CHOICES)[number];

/** Visual escolhido para o mascote. */
export interface MascotLook {
  v: 2;
  items: Partial<Record<MascotSlot, MascotPiece>>;
  coin: CoinChoice;
  customColor: string | null;
  /** Maior nível que a moeda já alcançou (libera as cores). */
  best: CoinTier;
}

export const DEFAULT_LOOK: MascotLook = {
  v: 2,
  items: {},
  coin: 'auto',
  customColor: null,
  best: 'bronze',
};

/** Visual antigo (desenho em SVG) para o Pipo 3D. */
const LEGACY: Record<string, Record<string, [MascotSlot, MascotPiece]>> = {
  head: {
    bone: ['head', { id: 'bone' }],
    gorro: ['head', { id: 'gorro' }],
    chapeu: ['head', { id: 'bucket' }],
    coroa: ['head', { id: 'coroa' }],
    fone: ['ears', { id: 'headphone' }],
    faixa: ['head', { id: 'faixa' }],
    festa: ['head', { id: 'chapeu-festa' }],
  },
  eyes: {
    oculos: ['eyes', { id: 'redondo' }],
    escuros: ['eyes', { id: 'sol-retangular' }],
    monoculo: ['eyes', { id: 'redondo' }],
  },
  neck: {
    corrente: ['neck', { id: 'corrente-ouro' }],
    cachecol: ['scarf', { id: 'cachecol' }],
    gravata: ['outer', { id: 'blazer' }],
    borboleta: ['top', { id: 'camisa-botao' }],
    medalha: ['neck', { id: 'medalha' }],
  },
  extra: {
    maleta: ['hand', { id: 'maleta' }],
    mochila: ['bag', { id: 'mochila' }],
    relogio: ['watch', { id: 'analogico' }],
    cafe: ['hand', { id: 'cafe' }],
    celular: ['hand', { id: 'celular' }],
    sacola: ['bag', { id: 'tote' }],
  },
  feet: {
    creme: ['feet', { id: 'street', color: 'cream' }],
    vermelho: ['feet', { id: 'street', color: 'wine' }],
    azul: ['feet', { id: 'retro-tenis', color: 'blue' }],
    preto: ['feet', { id: 'street', color: 'black' }],
  },
};

const PIECE_ID = /^[a-z0-9-]{1,40}$/;
const PIECE_COLOR = /^([a-z]{2,12}|#[0-9a-f]{6})$/i;
const HEX = /^#[0-9a-f]{6}$/i;

function piece(raw: unknown): MascotPiece | null {
  if (!raw || typeof raw !== 'object') return null;
  const { id, color } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || !PIECE_ID.test(id)) return null;
  return typeof color === 'string' && PIECE_COLOR.test(color) ? { id, color } : { id };
}

/** Lê um visual salvo (ou de backup). Aceita o formato antigo e descarta o que for inválido. */
export function normalizeLook(raw: unknown): MascotLook {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const items: Partial<Record<MascotSlot, MascotPiece>> = {};
  if (src['v'] === 2) {
    const rawItems = (
      src['items'] && typeof src['items'] === 'object' ? src['items'] : {}
    ) as Record<string, unknown>;
    for (const slot of MASCOT_SLOTS) {
      const p = piece(rawItems[slot]);
      if (p) items[slot] = p;
    }
  } else {
    for (const [field, map] of Object.entries(LEGACY)) {
      const hit = map[src[field] as string];
      if (hit) items[hit[0]] = { ...hit[1] };
    }
  }
  const coin = (COIN_CHOICES as readonly string[]).includes(src['coin'] as string)
    ? (src['coin'] as CoinChoice)
    : 'auto';
  const customColor =
    typeof src['customColor'] === 'string' && HEX.test(src['customColor'])
      ? src['customColor']
      : null;
  const best = (COIN_TIERS as readonly string[]).includes(src['best'] as string)
    ? (src['best'] as CoinTier)
    : 'bronze';
  return {
    v: 2,
    items,
    coin: coin === 'custom' && !customColor ? 'auto' : coin,
    customColor,
    best,
  };
}

export interface FinanceData {
  categories: Category[];
  cards: Card[];
  expenses: Expense[];
  incomes: Income[];
  goals: Goals;
}

/** Dinheiro que o dono tirou do negócio: não entra nos custos dele (vira renda no Pessoal). */
export function isRetirada(e: Pick<Expense, 'categoryId' | 'space'>): boolean {
  const space = spaceOf(e);
  return space !== PESSOAL && e.categoryId === retiradaCategoryId(space);
}
