import {
  businessCategoryId,
  FIRST_BUSINESS_ID,
  goalsIdFor,
  type BusinessTemplate,
  type Category,
  type Goals,
  type SpaceId,
} from '../models';

/** Ordem e cores validadas para daltonismo (claro e escuro) — ver docs. */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-comida', name: 'Comida', icon: '🍽️', color: '#eb6834', order: 0 },
  { id: 'cat-mercado', name: 'Mercado', icon: '🛒', color: '#2a78d6', order: 1 },
  { id: 'cat-transporte', name: 'Transporte', icon: '🚌', color: '#1baf7a', order: 2 },
  { id: 'cat-moradia', name: 'Moradia', icon: '🏠', color: '#eda100', order: 3 },
  { id: 'cat-contas', name: 'Contas', icon: '💡', color: '#e87ba4', order: 4 },
  { id: 'cat-saude', name: 'Saúde', icon: '💊', color: '#008300', order: 5 },
  { id: 'cat-roupas', name: 'Roupas', icon: '👕', color: '#6250d6', order: 6 },
  { id: 'cat-lazer', name: 'Lazer', icon: '🎉', color: '#e34948', order: 7 },
  { id: 'cat-educacao', name: 'Educação', icon: '📚', color: '#0f766e', order: 8 },
  { id: 'cat-outros', name: 'Outros', icon: '📦', color: '#8f877a', order: 9 },
];

/** Uma categoria de modelo de negócio: a chave vira o id ("cat-{negócio}-{chave}"). */
interface CategorySeed {
  key: string;
  name: string;
  icon: string;
  color: string;
}

const C = (key: string, name: string, icon: string, color: string): CategorySeed => ({ key, name, icon, color });

/** Todo negócio termina com estas duas; a retirada não entra nos custos. */
const TAIL: CategorySeed[] = [C('outros', 'Outros', '📦', '#8f877a'), C('retirada', 'Retirada (pró-labore)', '💼', '#2b2114')];

export const BUSINESS_TEMPLATES: Record<BusinessTemplate, { label: string; hint: string; icon: string; categories: CategorySeed[] }> = {
  comida: {
    label: 'Comida',
    hint: 'Restaurante, hamburgueria, pizzaria, delivery',
    icon: '🍔',
    categories: [
      C('insumos', 'Insumos e mercadoria', '🥩', '#eb6834'),
      C('bebidas', 'Bebidas', '🥤', '#2a78d6'),
      C('embalagens', 'Embalagens', '🥡', '#eda100'),
      C('aluguel', 'Aluguel', '🏠', '#e87ba4'),
      C('contas', 'Luz, água e gás', '💡', '#008300'),
      C('equipe', 'Equipe', '👥', '#6250d6'),
      C('apps', 'Taxas de app e maquininha', '📱', '#e34948'),
      C('entrega', 'Entrega', '🛵', '#0f766e'),
      C('marketing', 'Marketing', '📣', '#1baf7a'),
      C('impostos', 'Impostos e taxas', '🧾', '#e34948'),
      C('manutencao', 'Manutenção', '🔧', '#8f877a'),
      ...TAIL,
    ],
  },
  servicos: {
    label: 'Serviços',
    hint: 'Freelancer, programador, consultoria, CNPJ de prestador',
    icon: '💻',
    categories: [
      C('ferramentas', 'Ferramentas e assinaturas', '💻', '#6250d6'),
      C('equipamentos', 'Equipamentos', '🖥️', '#2a78d6'),
      C('contador', 'Contador', '🧮', '#eda100'),
      C('impostos', 'Impostos e taxas', '🧾', '#e34948'),
      C('contas', 'Internet e telefone', '📶', '#e87ba4'),
      C('cursos', 'Cursos e livros', '📚', '#0f766e'),
      C('marketing', 'Marketing', '📣', '#1baf7a'),
      C('entrega', 'Transporte', '🚗', '#008300'),
      ...TAIL,
    ],
  },
  loja: {
    label: 'Loja',
    hint: 'Comércio, loja física ou online',
    icon: '🛍️',
    categories: [
      C('insumos', 'Mercadoria', '📦', '#eb6834'),
      C('aluguel', 'Aluguel', '🏠', '#eda100'),
      C('contas', 'Luz, água e internet', '💡', '#e87ba4'),
      C('equipe', 'Equipe', '👥', '#2a78d6'),
      C('entrega', 'Frete e envio', '🚚', '#0f766e'),
      C('embalagens', 'Embalagens', '🎁', '#6250d6'),
      C('apps', 'Taxas de maquininha e marketplace', '💳', '#e34948'),
      C('marketing', 'Marketing', '📣', '#1baf7a'),
      C('impostos', 'Impostos e taxas', '🧾', '#e34948'),
      ...TAIL,
    ],
  },
  geral: {
    label: 'Geral',
    hint: 'Qualquer outro tipo de negócio',
    icon: '💼',
    categories: [
      C('insumos', 'Insumos e mercadoria', '📦', '#eb6834'),
      C('aluguel', 'Aluguel', '🏠', '#eda100'),
      C('contas', 'Luz, água e internet', '💡', '#e87ba4'),
      C('equipe', 'Equipe', '👥', '#2a78d6'),
      C('ferramentas', 'Ferramentas e assinaturas', '💻', '#6250d6'),
      C('impostos', 'Impostos e taxas', '🧾', '#e34948'),
      C('marketing', 'Marketing', '📣', '#1baf7a'),
      C('entrega', 'Entrega e transporte', '🛵', '#0f766e'),
      C('manutencao', 'Manutenção', '🔧', '#008300'),
      ...TAIL,
    ],
  },
};

/** Categorias de um negócio novo, já com o id e o espaço dele. */
export function businessCategories(businessId: string, template: BusinessTemplate): Category[] {
  return BUSINESS_TEMPLATES[template].categories.map((c, order) => ({
    id: businessCategoryId(businessId, c.key),
    name: c.name,
    icon: c.icon,
    color: c.color,
    order,
    space: businessId,
  }));
}

/** Categorias do primeiro negócio (modelo Geral) — usadas nos testes e na migração. */
export const DEFAULT_BUSINESS_CATEGORIES: Category[] = businessCategories(FIRST_BUSINESS_ID, 'geral');

/** Cores das marcas (as mesmas da paleta, sem o marrom). */
export const BRAND_COLORS = ['#eb6834', '#2a78d6', '#1baf7a', '#eda100', '#e87ba4', '#6250d6', '#e34948', '#0f766e', '#008300'];

/** Emojis oferecidos para os negócios. */
export const BUSINESS_EMOJIS = ['💼', '🍔', '🍕', '🍣', '🥗', '☕', '🍰', '🍺', '🛍️', '👕', '💻', '📸', '✂️', '💅', '🏋️', '🐶', '🚗', '🔧', '🏠', '📦', '🎨', '🎵', '📚', '🌱'];

export const DEFAULT_GOALS: Goals = { id: 'goals', categoryLimits: {}, cardLimitPct: {}, savingsPct: null };
export const DEFAULT_BUSINESS_GOALS: Goals = { ...DEFAULT_GOALS, id: 'goals-negocio' };

export function defaultGoalsFor(space: SpaceId): Goals {
  return { ...DEFAULT_GOALS, id: goalsIdFor(space) };
}

/** Cores oferecidas para categorias e cartões. */
export const SWATCHES = [
  '#eb6834',
  '#2a78d6',
  '#1baf7a',
  '#eda100',
  '#e87ba4',
  '#008300',
  '#6250d6',
  '#e34948',
  '#0f766e',
  '#8f877a',
  '#2b2114',
];

/** Mesmas cores, ajustadas para o fundo escuro. */
export const DARK_SWATCH: Record<string, string> = {
  '#eb6834': '#d95926',
  '#2a78d6': '#3987e5',
  '#1baf7a': '#199e70',
  '#eda100': '#c98500',
  '#e87ba4': '#d55181',
  '#008300': '#0ca30c',
  '#6250d6': '#9085e9',
  '#e34948': '#e66767',
  '#0f766e': '#2a9d8f',
  '#8f877a': '#9a917f',
  '#2b2114': '#b8a985',
};

export const EMOJI_CHOICES = [
  '🍽️', '🛒', '🚌', '🚗', '⛽', '🏠', '💡', '📱', '💊', '🏥', '👕', '👟', '🎉', '🎬', '🎮', '✈️',
  '📚', '🎓', '🐶', '👶', '💇', '🏋️', '🎁', '☕', '🍺', '🍔', '💳', '🧾', '🔧', '📦',
  '💼', '💻', '👥', '📣', '🛵', '🥩', '🥤', '🧀', '🅿️', '🏦',
];
