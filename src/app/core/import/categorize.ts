/**
 * Nomes do extrato: normalização, nomes salvos pelo usuário e palavras conhecidas.
 */
import { businessCategoryId, PESSOAL as PESSOAL_SPACE, type Category, type CategoryRule, type SpaceId } from '../models';

/** Maiúsculas, sem acento, espaços únicos. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[•·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const INSTALLMENT = /\bPARC(?:ELA)?\.?\s*(\d{1,2})\s*(?:\/|DE)\s*(\d{1,2})\b|(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})\s*$/i;

/** "Parcela 3/10", "PARC 03/10", "LOJA 3/10" → { index: 3, count: 10 }. */
export function parseInstallment(text: string): { index: number; count: number } | null {
  const m = INSTALLMENT.exec(normalizeText(text));
  if (!m) return null;
  const index = parseInt(m[1] ?? m[3], 10);
  const count = parseInt(m[2] ?? m[4], 10);
  if (!(count >= 2 && count <= 48 && index >= 1 && index <= count)) return null;
  return { index, count };
}

/**
 * Chave do nome no extrato: sem trechos com números (códigos, datas, CPF mascarado)
 * e sem a parcela. "PG *GUILHERME 8273645" → "PG *GUILHERME".
 */
export function normalizeKey(text: string): string {
  const t = normalizeText(text).replace(new RegExp(INSTALLMENT.source, 'gi'), ' ');
  const tokens = t
    .split(/[\s\-–—_,;:|/\\()[\]{}]+/)
    .filter((tok) => tok && !/\d/.test(tok) && /[A-Z*&]/.test(tok))
    .map((tok) => tok.replace(/^[.'"]+|[.'"]+$/g, ''))
    .filter(Boolean);
  return tokens.join(' ').slice(0, 80).trim();
}

/** Nome legível para o app: sem a parcela e, se vier tudo em maiúsculas, com só a 1ª letra de cada palavra. */
export function prettyName(text: string): string {
  let t = text
    .replace(new RegExp(INSTALLMENT.source, 'gi'), ' ')
    .replace(/[•·]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+-\s*$/, '')
    .trim();
  if (t === t.toUpperCase() && /[A-Z]/.test(t)) {
    t = t.toLowerCase().replace(/(^|[\s*/-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
  }
  return t.slice(0, 80);
}

/** O nome salvo vale quando é igual à chave ou aparece dentro dela (para nomes com 4+ letras). */
export function ruleMatches(ruleKey: string, key: string): boolean {
  if (!ruleKey || !key) return false;
  if (ruleKey === key) return true;
  return ruleKey.length >= 4 && (` ${key} `.includes(` ${ruleKey} `) || key.startsWith(ruleKey));
}

/** O nome salvo mais específico (maior) que vale para a chave. */
export function findRule(key: string, rules: CategoryRule[]): CategoryRule | null {
  let best: CategoryRule | null = null;
  for (const r of rules) {
    if (ruleMatches(r.key, key) && (!best || r.key.length > best.key.length)) best = r;
  }
  return best;
}

interface Hint {
  /** Ids das categorias padrão, na ordem de preferência. */
  ids: string[];
  /** Nome de categoria criada pelo usuário que também serve. */
  name: RegExp;
  words: RegExp;
  not?: RegExp;
}

const PESSOAL: Hint[] = [
  {
    ids: ['cat-comida'],
    name: /COMID|ALIMENT|RESTAUR|LANCHE|DELIVERY/,
    words:
      /IFOOD|\bIFD\b|RAPPI|AIQFOME|ZE DELIVERY|RESTAUR|LANCHON|PADARIA|PANIFIC|PIZZ|BURGER|HAMBURG|MC ?DONALD|SUBWAY|STARBUCKS|\bCAFE\b|CAFETERIA|SORVET|ACAI|CHURRASC|BOTECO|OUTBACK|COCO BAMBU|HABIBS|SPOLETO|GIRAFFAS|DOCERIA|CONFEITAR|BAR E RESTAURANTE|LANCHES|SALGADOS|SUSHI|TEMAKI/,
  },
  {
    ids: ['cat-mercado'],
    name: /MERCADO|SUPERMERC|COMPRAS/,
    words:
      /SUPERMERC|\bMERCADO\b|MERCEARIA|ATACAD|ASSAI|CARREFOUR|PAO DE ACUCAR|\bSONDA\b|ZAFFARI|GUANABARA|HORTIFRUTI|SACOLAO|\bMAKRO\b|SAMS CLUB|\bOXXO\b|MINUTO PA|HIROTA|ST MARCHE|SAVEGNAGO|\bCONDOR\b|ANGELONI|BH SUPER|MART MINAS|MUFFATO|DIA BRASIL|NATURAL DA TERRA|QUITANDA|ACOUGUE/,
    not: /MERCADO ?(LIVRE|PAGO)|MERCADOLIVRE|MERCADOPAGO/,
  },
  {
    ids: ['cat-transporte'],
    name: /TRANSPORT|CARRO|COMBUST|MOBILID/,
    words:
      /\bUBER\b|UBER ?TRIP|\b99 ?(APP|POP|TAXI)\b|99APP|CABIFY|\bPOSTO\b|COMBUST|\bSHELL\b|IPIRANGA|PETROBRAS|BR MANIA|ESTACION|ESTAPAR|ZONA AZUL|SEM PARAR|CONECTCAR|VELOE|MOVE MAIS|PEDAGIO|\bMETRO\b|CPTM|BILHETE UNICO|SPTRANS|ONIBUS|RODOVIARIA|BLABLACAR|LOCALIZA|MOVIDA|UNIDAS|AUTO ?PECAS|BORRACHARIA|LAVA ?RAPIDO|DETRAN|IPVA/,
  },
  { ids: ['cat-moradia'], name: /MORADIA|CASA|ALUGUEL/, words: /ALUGUEL|CONDOMIN|QUINTOANDAR|QUINTO ANDAR|\bIPTU\b|LEROY|TELHA NORTE|TOK ?STOK|CAMICADO|ETNA|MOBLY|MADEIRAMADEIRA/ },
  {
    ids: ['cat-contas'],
    name: /CONTAS|SERVICO|CELULAR|INTERNET/,
    words:
      /\bENEL\b|LIGHT S|CEMIG|COPEL|CPFL|CELESC|COELBA|EQUATORIAL|ENERGISA|NEOENERGIA|SABESP|CEDAE|COPASA|SANEPAR|EMBASA|CAGECE|COMGAS|NATURGY|\bCLARO\b|\bVIVO\b|\bTIM\b|\bOI\b|NET SERV|\bSKY\b|TELEFON|BRISANET|INTERNET|ENERGIA ELET|AGUA E ESGOTO|CONTA DE (LUZ|AGUA)/,
  },
  {
    ids: ['cat-saude'],
    name: /SAUDE|FARMAC|ACADEM/,
    words:
      /FARMAC|DROGA|DROGASIL|\bRAIA\b|PAGUE MENOS|PANVEL|NISSEI|VENANCIO|PACHECO|ULTRAFARMA|HOSPITAL|CLINICA|LABORAT|DENTIST|ODONTO|UNIMED|\bAMIL\b|HAPVIDA|SULAMERICA|NOTREDAME|PSICOL|FISIOTER|SMART ?FIT|ACADEMIA|BLUEFIT|BIO RITMO|TOTALPASS|GYMPASS|WELLHUB|OTICA/,
  },
  {
    ids: ['cat-roupas'],
    name: /ROUPA|VESTUAR|MODA/,
    words: /RENNER|RIACHUELO|\bC ?& ?A\b|\bZARA\b|SHEIN|HERING|CENTAURO|NETSHOES|DAFITI|MARISA|PERNAMBUCANAS|\bNIKE\b|ADIDAS|DECATHLON|YOUCOM|AREZZO|CALCADOS|SAPATAR|\bTENIS\b|LUPO|REACT|OSKLEN/,
  },
  {
    ids: ['cat-lazer'],
    name: /LAZER|DIVERS|ASSINAT|STREAMING|VIAGEM/,
    words:
      /NETFLIX|SPOTIFY|DISNEY|\bHBO\b|HBO ?MAX|PRIME ?VIDEO|AMAZON ?PRIME|GLOBOPLAY|DEEZER|YOUTUBE|APPLE\.COM|APPLE COM|GOOGLE PLAY|PLAYSTATION|\bSTEAM\b|\bXBOX\b|NINTENDO|CINEMA|CINEMARK|KINOPLEX|INGRESSO|SYMPLA|EVENTIM|TICKET ?MASTER|TEATRO|BOOKING|AIRBNB|\bHOTEL\b|POUSADA|DECOLAR|\bHURB\b|\bCVC\b|PARAMOUNT|CRUNCHYROLL|TWITCH/,
  },
  {
    ids: ['cat-educacao'],
    name: /EDUCA|ESTUD|CURSO|ESCOLA/,
    words: /ESCOLA|COLEGIO|FACULD|UNIVERS|\bCURSO|UDEMY|ALURA|ROCKETSEAT|COURSERA|DUOLINGO|LIVRAR|SARAIVA|KINDLE|DESCOMPLICA|ANHANGUERA|ESTACIO|UNOPAR|MENSALIDADE/,
  },
];

const NEGOCIO: Hint[] = [
  // Categorias que só alguns modelos têm (comida, serviços, loja): vêm antes das gerais.
  { ids: ['bebidas'], name: /BEBIDA/, words: /AMBEV|COCA ?COLA|HEINEKEN|BEBIDAS|REFRIGERANTE|FEMSA|SOLAR BR/ },
  { ids: ['embalagens'], name: /EMBALAG/, words: /EMBALAG|DESCARTAV|SACOLA/ },
  {
    ids: ['apps'],
    name: /TAXA.*(APP|MAQUIN)|MAQUININHA|MARKETPLACE/,
    words: /\bSTONE\b|CIELO|PAGSEGURO|SUMUP|GETNET|REDE ?CARD|IFOOD.*(TAXA|MENSALIDADE)/,
  },
  { ids: ['contador'], name: /CONTADOR|CONTABIL/, words: /CONTABIL|CONTADOR|CONTABILIZEI|AGILIZE/ },
  { ids: ['equipamentos'], name: /EQUIPAMENT/, words: /KABUM|PICHAU|TERABYTE|APPLE STORE|\bDELL\b|LENOVO|LOGITECH/ },
  { ids: ['cursos'], name: /CURSO|LIVRO/, words: /UDEMY|ALURA|ROCKETSEAT|COURSERA|LIVRAR|KINDLE|HOTMART/ },
  {
    ids: ['ferramentas'],
    name: /FERRAMENT|ASSINAT|SOFTWARE|SISTEMA/,
    words:
      /ANTHROPIC|CLAUDE|OPENAI|CHATGPT|GITHUB|GITLAB|VERCEL|NETLIFY|HEROKU|DIGITALOCEAN|\bAWS\b|AMAZON WEB|GOOGLE ?CLOUD|\bGCP\b|GOOGLE ?WORKSPACE|GSUITE|MICROSOFT|AZURE|OFFICE ?365|ADOBE|CANVA|FIGMA|NOTION|SLACK|\bZOOM\b|JETBRAINS|CURSOR|LINEAR|ATLASSIAN|\bJIRA\b|HOSTINGER|HOSTGATOR|LOCAWEB|REGISTRO\.?BR|GODADDY|CLOUDFLARE|SUPABASE|FIREBASE|DROPBOX|GOOGLE ONE|CONTABIL|CONTADOR|CONTABILIZEI|AGILIZE|\bASAAS\b|\bBLING\b|\bOMIE\b|CONTA AZUL|SAIPOS|GOOMER|ANOTA ?AI|CARDAPIO|STONE|CIELO|PAGSEGURO|SUMUP/,
  },
  {
    ids: ['insumos'],
    name: /INSUMO|MERCADOR|ESTOQUE|MATERIA/,
    words:
      /ATACAD|ASSAI|\bMAKRO\b|SAMS CLUB|\bTENDA\b|ACOUGUE|FRIGORIF|CARNES|HORTIFRUTI|SACOLAO|DISTRIBUID|BEBIDAS|AMBEV|COCA ?COLA|EMBALAG|DESCARTAV|SUPERMERC|\bMERCADO\b|PADARIA|LATICIN|PAPELARIA|FORNECED/,
    not: /MERCADO ?(LIVRE|PAGO)|MERCADOLIVRE|MERCADOPAGO/,
  },
  { ids: ['aluguel'], name: /ALUGUEL|IMOVEL/, words: /ALUGUEL|CONDOMIN|\bIPTU\b/ },
  {
    ids: ['contas'],
    name: /CONTAS|LUZ|AGUA|INTERNET/,
    words: /\bENEL\b|LIGHT S|CEMIG|COPEL|CPFL|CELESC|EQUATORIAL|ENERGISA|NEOENERGIA|SABESP|CEDAE|COPASA|SANEPAR|COMGAS|\bCLARO\b|\bVIVO\b|\bTIM\b|\bOI\b|INTERNET|TELEFON|ENERGIA ELET/,
  },
  {
    ids: ['impostos'],
    name: /IMPOST|TAXA|TRIBUT/,
    words: /PGTO DAS\b|PAGAMENTO DAS\b|\bDAS ?-? ?(MEI|SIMPLES)|SIMPLES NAC|\bDARF\b|\bINSS\b|\bISS\b|\bICMS\b|RECEITA FED|PREFEITURA|TARIFA|ANUIDADE|\bIOF\b|JUROS|ALVARA/,
  },
  {
    ids: ['marketing'],
    name: /MARKETING|PROPAGAND|ANUNCI/,
    words: /FACEBK|FACEBOOK|META ADS|META PLATF|INSTAGRAM|GOOGLE ?\*?ADS|TIKTOK|LINKEDIN|GRAFICA|PANFLET|IMPULSION/,
  },
  {
    ids: ['entrega'],
    name: /ENTREGA|TRANSPORT|FRETE/,
    words: /\bUBER\b|\b99 ?APP\b|LALAMOVE|LOGGI|CORREIOS|JADLOG|MOTOBOY|\bPOSTO\b|COMBUST|\bSHELL\b|IPIRANGA|PETROBRAS|ESTACION|PEDAGIO|SEM PARAR|VELOE|FRETE/,
  },
  {
    ids: ['manutencao'],
    name: /MANUTEN|REPARO|CONSERT/,
    words: /MANUTEN|ASSIST.*TECN|REFRIGERA|ELETRIC|ENCANAD|LEROY|TELHA NORTE|FERRAGEN|MATERIAIS DE CONST|CONSERTO/,
  },
  { ids: ['equipe'], name: /EQUIPE|FUNCION|SALARIO|FOLHA/, words: /SALARIO|FOLHA DE PAG|VALE ?TRANSP|VALE ?REFEI|\bFGTS\b|DIARISTA|FREELA/ },
];

/** Categoria pelas palavras conhecidas, só entre as categorias ativas do espaço. */
export function guessCategory(text: string, categories: Category[], space: SpaceId): string | null {
  const t = normalizeText(text);
  const active = categories.filter((c) => !c.archived);
  const business = space !== PESSOAL_SPACE;
  for (const hint of business ? NEGOCIO : PESSOAL) {
    if (hint.not?.test(t) || !hint.words.test(t)) continue;
    // Nos negócios os ids são "chaves" do modelo (insumos, aluguel…), montados com o id do negócio.
    const ids = business ? hint.ids.map((k) => businessCategoryId(space, k)) : hint.ids;
    const byId = ids.map((id) => active.find((c) => c.id === id)).find(Boolean);
    if (byId) return byId.id;
    const byName = active.find((c) => hint.name.test(normalizeText(c.name)));
    if (byName) return byName.id;
  }
  return null;
}

/** Itens da conta que não são gastos (ou já entram por outro caminho). */
export function ignoredReason(text: string, direction: 'saida' | 'entrada', source: 'cartao' | 'conta'): string | null {
  const t = normalizeText(text);
  if (/^SALDO\b|SALDO (DO DIA|ANTERIOR|FINAL|DISPONIVEL|EM CONTA)|^S ?A ?L ?D ?O$/.test(t)) return 'Linha de saldo';
  if (source === 'cartao') {
    return direction === 'entrada' ? 'Pagamento ou estorno do cartão' : null;
  }
  if (direction === 'saida' && /PAGAMENTO (DE |DA )?FATURA|PAG(TO)?\.? ?FAT|FATURA (DO )?CART|PGTO ?FATURA|PAGAMENTO CARTAO|PAGTO CARTAO/.test(t)) {
    return 'Pagamento de fatura (as compras entram pelo extrato do cartão)';
  }
  if (/APLICACAO|RESGATE|\bRDB\b|\bCDB\b|POUPANCA|TESOURO|INVESTIMENTO|CAIXINHA|PORQUINHO|COFRINHO|GUARDAD[OA] (NA|NO)|DINHEIRO GUARDADO/.test(t)) {
    return 'Investimento ou dinheiro guardado';
  }
  if (direction === 'saida' && /\bSAQUE\b/.test(t)) return 'Saque (o gasto em dinheiro você lança à mão)';
  return null;
}
