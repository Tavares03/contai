import { computed, effect, inject, Injectable } from '@angular/core';
import { FinanceStateService } from './data/finance-state.service';
import { currentMonth, todayISO } from './dates';
import { cardUsage } from './finance/cards';
import { goalStatus } from './finance/goals';
import { mascotMood, type MoodResult } from './finance/mood';
import { allParcels, monthSummary } from './finance/summary';
import { formatPct } from './money';
import { MASCOT_NAME, mascotSvg } from '../ui/mascot/mascot-art';
import type { CoinSide } from '../ui/mascot/mascot';

/** No Negócio margens apertadas são normais: o mascote se preocupa mais tarde. */
const BUSINESS_ALERT_PCT = 95;
const BUSINESS_HAPPY_PCT = 15;

/** Dicas e brincadeiras depois de jogar a moeda para cima. */
const QUIPS = [
  'Tlim! Cada centavo conta.',
  'Guardar um pouquinho todo mês faz a moeda crescer.',
  'Antes de comprar, pergunta: eu preciso ou eu quero?',
  'Lançou o gasto de hoje? Eu fico mais feliz.',
  'Parcelinha pequena também pesa no fim do mês.',
  'Moeda parada não rende. Que tal uma meta de guardar?',
  'Me joga de novo que eu adoro!',
];

/** Humor e fala do mascote, calculados a partir do mês atual. */
@Injectable({ providedIn: 'root' })
export class MascotService {
  private state = inject(FinanceStateService);

  private readonly context = computed(() => {
    // O humor olha o espaço inteiro, sem o filtro de marca.
    const data = this.state.businessData();
    const parcels = this.state.cardParcels();
    const summary = monthSummary(data, currentMonth(), allParcels(data));
    const today = todayISO();
    const usages = new Map(
      this.state
        .activeCards()
        .filter((c) => c.hasCredit)
        .map((c) => [c.id, cardUsage(c, parcels, today)]),
    );
    const goals = goalStatus(data, summary, usages);
    return { summary, goals };
  });

  readonly result = computed<MoodResult>(() => {
    const { summary, goals } = this.context();
    return mascotMood({
      summary,
      goals,
      hasData: this.state.spaceExpenses().length > 0 || this.state.spaceIncomes().length > 0,
      lastLoggedAt: this.state.lastLoggedAt(),
      now: Date.now(),
      pendingCount: this.state.pendingExpenses().length,
      ...(this.state.isBusiness() ? { alertPct: BUSINESS_ALERT_PCT, happyPct: BUSINESS_HAPPY_PCT } : {}),
    });
  });

  readonly mood = computed(() => this.result().mood);

  readonly message = computed(() => {
    const r = this.result();
    const { summary, goals } = this.context();
    const cat = (id?: string) => this.state.categories().find((c) => c.id === id)?.name ?? 'Uma categoria';
    const card = (id?: string) => this.state.cards().find((c) => c.id === id)?.name ?? 'O cartão';
    if (r.reason === 'pendentes') {
      return r.count === 1
        ? 'Hmm… tem 1 gasto do extrato sem categoria. Me ajuda a entender?'
        : `Hmm… tem ${r.count} gastos do extrato sem categoria. Me ajuda a entender?`;
    }
    if (this.state.isBusiness()) {
      const biz = this.businessMessage(r.reason, r.days);
      if (biz) return biz;
    }
    switch (r.reason) {
      case 'sem-dados':
        return `Oi! Eu sou o ${MASCOT_NAME}. Lance seu primeiro gasto que eu te ajudo a cuidar do mês.`;
      case 'saldo-negativo':
        return 'Ih… as saídas do mês passaram da sua renda. Fiquei no vermelho. Bora segurar os gastos?';
      case 'meta-estourada':
        return `${cat(r.categoryId)} passou do teto que você definiu para o mês.`;
      case 'cartao-estourado':
        return `${card(r.cardId)} passou do limite de uso que você definiu.`;
      case 'renda-acabando':
        return `Já saiu ${formatPct(summary.cashOutPctOfIncome)} da renda deste mês. Vamos com calma até o fim?`;
      case 'meta-perto': {
        const g = goals.categories.find((c) => c.categoryId === r.categoryId);
        return `${cat(r.categoryId)} já usou ${formatPct(g?.pct ?? null)} da meta do mês.`;
      }
      case 'cartao-perto':
        return `${card(r.cardId)} está chegando no limite de uso que você definiu.`;
      case 'guardar-abaixo':
        return 'Este mês está sobrando menos do que a sua meta de guardar.';
      case 'sem-lancar':
        return `Faz ${r.days} dias que você não lança nada e eu peguei no sono. Gastou alguma coisa?`;
      case 'sobrando-muito': {
        const left = summary.income ? (summary.balance / summary.income) * 100 : null;
        return `Tô brilhando! Está sobrando ${formatPct(left)} da sua renda. Que tal guardar uma parte?`;
      }
      case 'sobrando': {
        const left = summary.income ? (summary.balance / summary.income) * 100 : null;
        return `Mês redondo! Está sobrando ${formatPct(left)} da sua renda.`;
      }
      default:
        return 'Tudo sob controle por aqui.';
    }
  });

  private businessMessage(reason: string, days?: number): string | null {
    const { summary } = this.context();
    switch (reason) {
      case 'sem-dados':
        return 'Oi! Neste espaço eu acompanho vendas, custos e lucro do negócio. Lance a venda de hoje para começar.';
      case 'saldo-negativo':
        return 'Ih… as saídas do mês passaram das vendas. Bora ver onde dá para cortar?';
      case 'renda-acabando':
        return `As saídas já levaram ${formatPct(summary.cashOutPctOfIncome)} das vendas deste mês. Atenção à margem!`;
      case 'guardar-abaixo':
        return 'A margem de lucro deste mês está abaixo da sua meta.';
      case 'sem-lancar':
        return `Faz ${days} dias que nada entra no caixa do app e eu peguei no sono. Vendeu alguma coisa?`;
      case 'sobrando-muito': {
        const margin = summary.income ? (summary.balance / summary.income) * 100 : null;
        return `Mês de ouro! A margem está em ${formatPct(margin)} das vendas.`;
      }
      case 'sobrando': {
        const margin = summary.income ? (summary.balance / summary.income) * 100 : null;
        return `Mês lucrativo! A margem está em ${formatPct(margin)} das vendas.`;
      }
      case 'normal':
        return 'Negócio rodando. Lance as vendas e os custos que eu faço as contas.';
      default:
        return null;
    }
  }

  /** Frase depois de jogar a moeda (cara ou coroa). */
  quip(side: CoinSide): string {
    return `Deu ${side}! ${QUIPS[Math.floor(Math.random() * QUIPS.length)]}`;
  }

  constructor() {
    // O ícone da aba do navegador acompanha o humor e o visual do mascote.
    effect(() => {
      if (typeof document === 'undefined') return;
      const svg = mascotSvg(this.mood(), this.state.displayLook(), { still: true, crop: 'head', background: '#F7E08A' });
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-mascot]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        link.type = 'image/svg+xml';
        link.dataset['mascot'] = '';
        document.head.appendChild(link);
      }
      link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    });
  }
}
