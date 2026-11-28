# Controle Financeiro — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App pessoal de controle financeiro (gastos, rendas, cartões, metas, relatório mensal comparativo), mobile-first, amarelo manteiga, publicado no GitHub Pages.

**Architecture:** Angular 22 standalone + signals, PWA. Lógica financeira em funções puras testadas (`src/app/core/finance`). Dados atrás de uma interface `Store` com duas implementações: `FirestoreStore` (Firebase, cache offline) e `LocalStore` (localStorage, quando o Firebase não está configurado). Gráficos em SVG próprio.

**Tech Stack:** Angular 22.3 (CLI, SCSS, Vitest do CLI), `@angular/pwa`, `firebase` 13 (modular), `lucide` (dados dos ícones), `@fontsource-variable/plus-jakarta-sans`.

**Spec:** `docs/superpowers/specs/2026-11-28-controle-financeiro-design.md`

## Global Constraints

- Node ≥ 22.22.3 (máquina: 22.23.5).
- Dinheiro sempre em centavos inteiros (`Cents = number`); datas `AAAA-MM-DD`; meses `AAAA-MM`; data de "hoje" no fuso local, nunca UTC.
- Interface 100% em pt-BR, valores formatados com `Intl` `pt-BR`/`BRL`.
- Rotas com hash (`withHashLocation()`).
- Sem biblioteca de gráficos nem `@angular/fire`.
- Toque mínimo 44px, sem rolagem horizontal em 360px de largura, safe-area no iPhone.
- Firestore: caminhos `users/{uid}/{categories|cards|expenses|incomes|settings}/{id}`; `ignoreUndefinedProperties: true`.
- Não fazer commit (pasta ainda não é repositório git; commit só a pedido do usuário).

## Review Focus

1. **Salvar sem internet (Firestore):** a promessa de escrita só resolve quando o servidor confirma; a tela não pode esperar por ela — o gasto aparece na hora e o formulário fecha. → Task 7, teste `saveExpense não espera o store`.
2. **Celular novo, nuvem:** o primeiro snapshot vem do cache vazio; semear categorias aí duplicaria/reverteria as do usuário. Só semear quando `fromServer === true` e vazio. → Task 7, teste `não semeia com snapshot do cache`.
3. **Divisão por zero:** renda 0 ou mês anterior 0 → percentuais `null` exibidos como "—", nunca `NaN`/`Infinity`. → Tasks 5 e 2 (`formatPct(null)`).
4. **Fuso horário:** às 23h30 no Brasil o UTC já é o dia seguinte; `todayISO()` deve usar a data local. → Task 2.
5. **Backup inválido:** arquivo errado/corrompido deve ser recusado com mensagem, sem gravar nada pela metade. → Task 7, teste `validateBackup`.

---

### Task 1: Projeto Angular + PWA + tema

**Files:**
- Create (CLI): projeto `financeiro` na raiz da pasta (`ng new financeiro --directory . --style scss --routing --ssr false --skip-git`)
- Modify: `src/styles.scss` (tokens), `src/index.html` (pt-BR, meta theme-color, apple tags), `src/app/app.config.ts`
- Create: `src/environments/firebase.config.ts`

**Interfaces:**
- Produces: `firebaseConfig: FirebaseOptions | null` (null = modo local); tokens CSS `--bg --surface --surface-2 --ink --ink-2 --muted --line --butter --butter-strong --butter-soft --butter-ink --pos --neg --warn --radius --shadow`, tema escuro via `@media (prefers-color-scheme: dark)` e `[data-theme]` em `<html>`.

- [ ] Step 1: `npx @angular/cli@22 new …`, depois `ng add @angular/pwa`, `npm i firebase lucide @fontsource-variable/plus-jakarta-sans`.
- [ ] Step 2: Tokens do tema (amarelo manteiga ~`#F6DC7C`, fundo creme `#FFFBEF`, tinta `#2E2618`), fonte, reset, `font-variant-numeric: tabular-nums` nos valores.
- [ ] Step 3: Run `npx ng build` → sucesso; `npx ng test --watch=false` → spec padrão passa.

### Task 2: Utilitários de dinheiro e datas

**Files:** Create `src/app/core/money.ts`, `src/app/core/dates.ts`, specs ao lado.

**Interfaces (Produces):**
- `formatBRL(c: Cents, o?: {sign?: boolean; compact?: boolean}): string`
- `digitsToCents(digits: string): Cents` (máscara que preenche da direita)
- `parseBRL(s: string): Cents | null`
- `formatPct(v: number | null, decimals = 0): string`
- `todayISO(now = new Date()): ISODate`, `monthOf(d: ISODate): Month`, `addMonths(m: Month, n: number): Month`, `daysInMonth(m: Month): number`, `dateInMonth(m: Month, day: number): ISODate` (limita ao último dia), `monthLabel(m: Month): string`, `shortMonthLabel(m: Month): string`, `currentMonth(now?): Month`

- [ ] Step 1: Testes:
  - `formatBRL(123456).replace(/\s/g,' ') === 'R$ 1.234,56'`; `formatBRL(-500, {sign:true})` contém `-` e `5,00`.
  - `digitsToCents('1')===1`, `digitsToCents('1234')===1234`, `digitsToCents('')===0`.
  - `parseBRL('1.234,56')===123456`, `parseBRL('12,5')===1250`, `parseBRL('12')===1200`, `parseBRL('abc')===null`.
  - `formatPct(null)==='—'`, `formatPct(30.4)==='30%'`, `formatPct(Infinity)==='—'`.
  - `todayISO(new Date(2026,10,28,23,30))==='2026-11-28'`.
  - `addMonths('2026-11',2)==='2027-01'`, `addMonths('2026-01',-1)==='2025-12'`, `dateInMonth('2026-02',31)==='2026-02-28'`, `monthLabel('2026-11')==='Novembro 2026'`.
- [ ] Step 2: Ver falhar → implementar → ver passar.

### Task 3: Modelos, parcelas e faturas

**Files:** Create `src/app/core/models.ts`, `src/app/core/finance/installments.ts` (+ spec).

**Interfaces (Produces):**
- Tipos do spec §8: `Category, Card, Expense, PaymentMethod, Income (IncomeFixa | IncomeAvulsa), Goals, FinanceData {categories, cards, expenses, incomes, goals}`.
- `splitAmount(total: Cents, n: number): Cents[]`
- `invoiceDueMonth(date: ISODate, card: Pick<Card,'closingDay'|'dueDay'>): Month`
- `invoiceDates(dueMonth: Month, card): { closing: ISODate; due: ISODate }`
- `interface Parcel { expense: Expense; index: number; count: number; amount: Cents; consumptionMonth: Month; cashMonth: Month }`
- `expenseParcels(e: Expense, card?: Card): Parcel[]` — não-crédito: 1 parcela, ambos os meses = mês da data. Crédito: consumo = mês da data + k; caixa = `invoiceDueMonth` + k; sem cartão encontrado → caixa = mês da data + 1 + k.

- [ ] Step 1: Testes:
  - `splitAmount(1000,3)` → `[334,333,333]`; `splitAmount(999,1)` → `[999]`.
  - fechamento 5 / vencimento 12: `'2026-11-04'`→`'2026-11'`; `'2026-11-05'`→`'2026-12'`.
  - fechamento 28 / vencimento 5: `'2026-11-10'`→`'2026-12'`; `'2026-11-28'`→`'2027-01'`.
  - fechamento 31 / vencimento 10: `'2026-02-28'`→`'2026-04'` (28 é o último dia = fechamento).
  - `invoiceDates('2026-12', {closingDay:28,dueDay:5})` → `{closing:'2026-11-28', due:'2026-12-05'}`.
  - Crédito 3x de 30000 em `'2026-11-10'`, fech. 5/venc. 12 → consumo `['2026-11','2026-12','2027-01']`, caixa `['2026-12','2027-01','2027-02']`, valores `[10000,10000,10000]`.
  - Pix em `'2026-11-10'` → uma parcela, consumo = caixa = `'2026-11'`.
- [ ] Step 2: Ver falhar → implementar → ver passar.

### Task 4: Rendas

**Files:** Create `src/app/core/finance/incomes.ts` (+ spec).

**Interfaces (Produces):** `incomeAmountForMonth(i: Income, m: Month): Cents`; `incomeForMonth(list: Income[], m: Month): { total: Cents; items: { income: Income; amount: Cents }[] }` (só itens com valor > 0).

- [ ] Step 1: Testes (salário fixo 150000 desde `2026-01`, aumento 180000 desde `2026-06`): `2025-12`→0, `2026-03`→150000, `2026-06`→180000, `2027-01`→180000; com `endMonth:'2026-08'` → `2026-09`→0; avulsa 50000 em `2026-11` só conta em `2026-11`; `incomeForMonth` soma fixa + avulsa = 230000 em `2026-11`; histórico fora de ordem também funciona.
- [ ] Step 2: Ver falhar → implementar → ver passar.

### Task 5: Resumo do mês, comparações, histórico e frases

**Files:** Create `src/app/core/finance/summary.ts`, `src/app/core/finance/compare.ts` (+ specs).

**Interfaces:**
- Consumes: Tasks 3–4.
- Produces:
  - `allParcels(d: FinanceData): Parcel[]`
  - `monthSummary(d: FinanceData, m: Month, parcels?: Parcel[]): MonthSummary` com `{ month, income, incomeItems, spent, byCategory: {categoryId, amount, pctOfSpent, pctOfIncome}[] (desc), byMethod: {method, amount, pct}[], byCard: {cardId, amount, pct}[], cashOut: {upfront, invoices, total}, balance, cashOutPctOfIncome }` — percentuais `number | null`.
  - `pctChange(cur: Cents, prev: Cents): number | null`
  - `compareMonth(d, m, parcels?): { prevMonth, totalVsPrev, totalVsAvg3, categories: {categoryId, amount, prev, avg3, vsPrev, vsAvg3}[] }` — média = meses anteriores (até 3) que tiveram algum gasto.
  - `history(d, m, n = 6, parcels?): { month, spent, income, cashOut }[]` (mais antigo → mais novo)
  - `insights(s: MonthSummary, c: ReturnType<typeof compareMonth>, categories: Category[]): string[]`

- [ ] Step 1: Testes com um conjunto fixo (renda 300000; Comida pix 90000; Lazer crédito 60000 em 1x; mês anterior Comida 60000):
  - `spent === 150000`; Comida `pctOfIncome === 30`, `pctOfSpent === 60`; `cashOut.upfront === 90000`; `cashOut.invoices === 0` (fatura do lazer vence no mês seguinte); `balance === 210000`.
  - No mês seguinte: `cashOut.invoices === 60000`.
  - Renda 0 → `pctOfIncome === null`, `cashOutPctOfIncome === null`.
  - `pctChange(90000,60000) === 50`; `pctChange(100,0) === null`.
  - `compareMonth` → Comida `vsPrev === 50`; Lazer `vsPrev === null` (novo).
  - `history(...,6)` tem 6 itens terminando no mês pedido.
  - `insights` contém `'Comida'` e `'30%'`.
- [ ] Step 2: Ver falhar → implementar → ver passar.

### Task 6: Uso dos cartões e metas

**Files:** Create `src/app/core/finance/cards.ts`, `src/app/core/finance/goals.ts` (+ specs).

**Interfaces (Produces):**
- `type InvoiceStatus = 'paga'|'fechada'|'aberta'|'futura'`
- `cardUsage(card: Card, parcels: Parcel[], today: ISODate): { used: Cents; available: Cents; pct: number | null; byCategory: {categoryId, amount, pctOfLimit}[]; invoices: {month, closing, due, amount, status, parcels: Parcel[]}[]; current: <invoice> | null }` — `used` = parcelas com vencimento ≥ hoje; `current` = primeira fatura com vencimento ≥ hoje.
- `type GoalLevel = 'ok'|'alerta'|'estourou'`; `levelFor(pct: number | null): GoalLevel` (≥100 estourou, ≥80 alerta)
- `goalStatus(d: FinanceData, s: MonthSummary, usages: Map<string, ReturnType<typeof cardUsage>>): { categories: {categoryId, limit, spent, pct, level}[]; cards: {cardId, maxPct, usedPct, level}[]; savings: {targetPct, actualPct, level} | null }`

- [ ] Step 1: Testes: limite 100000, compra 3x de 30000 em `2026-11-10` (fech. 5/venc. 12): hoje `2026-11-20` → `used 30000`, `pct 30`; hoje `2026-12-13` → `used 20000`; status das faturas em `2026-12-08`: dez `fechada`, jan `futura`; `levelFor(79)==='ok'`, `levelFor(80)==='alerta'`, `levelFor(100)==='estourou'`; meta Lazer 50000 com gasto 60000 → `estourou`; poupança meta 20% com saldo 30% → `ok`.
- [ ] Step 2: Ver falhar → implementar → ver passar.

### Task 7: Camada de dados e estado

**Files:** Create `src/app/core/data/store.ts`, `local-store.ts`, `firestore-store.ts`, `firebase.ts`, `auth.service.ts`, `finance-state.service.ts`, `backup.ts`, `defaults.ts` (+ specs de `local-store`, `finance-state`, `backup`).

**Interfaces (Produces):**
- `type CollectionName = 'categories'|'cards'|'expenses'|'incomes'|'settings'`
- `interface Store { kind: 'local'|'cloud'; watch<T extends {id: string}>(c: CollectionName, cb: (items: T[], fromServer: boolean) => void): () => void; put(c, item): Promise<void>; remove(c, id): Promise<void>; putMany(entries: {c: CollectionName; item: {id: string}}[]): Promise<void> }`
- `AuthService`: `mode: 'local'|'cloud'`, `user: Signal<AppUser | null | undefined>` (undefined = carregando), `signInGoogle()`, `signInEmail(e,p)`, `signUpEmail(e,p)`, `resetPassword(e)`, `signOut()`.
- `FinanceStateService`: signals `categories, cards, expenses, incomes, goals, ready`, `data: Signal<FinanceData>`, `parcels: Signal<Parcel[]>`; métodos `saveExpense(e: ExpenseInput): string`, `deleteExpense(id)`, `saveCard(c)`, `removeCard(id)` (arquiva se tiver gastos), `saveCategory(c)`, `removeCategory(id)` (idem), `saveIncome(i)`, `deleteIncome(id)`, `setIncomeAmountFrom(id, from: Month, amount: Cents)`, `endIncome(id, month: Month | null)`, `saveGoals(g)`, `exportBackup(): BackupFile`, `importBackup(f: BackupFile): Promise<number>`; `connect(store: Store)` para testes.
- `backup.ts`: `BackupFile { app: 'controle-financeiro'; version: 1; exportedAt; data: {...} }`, `validateBackup(json: unknown): BackupFile` (lança `Error` com mensagem em pt-BR).
- `defaults.ts`: `DEFAULT_CATEGORIES` com ids fixos (`cat-comida`, …), `DEFAULT_GOALS`.
- Escritas: nenhum método aguarda o `Store`; erros viram toast (`ToastService.show(msg, 'erro')`).

- [ ] Step 1: Testes:
  - `LocalStore`: `put` → `watch` recebe o item com `fromServer === true`; `remove` some; dados persistem numa nova instância com o mesmo `Storage` falso.
  - `finance-state`: `saveExpense` não espera o store (store falso com `put` que nunca resolve; o item aparece em `expenses()` porque o store falso notifica antes); não semeia com snapshot do cache (`watch` emite `([], false)` → sem `put`; `([], true)` → semeia 10 categorias).
  - `validateBackup('{}')` lança; `validateBackup({app:'outro'})` lança; backup válido passa e `importBackup` chama `putMany` uma vez com todos os itens.
- [ ] Step 2: Ver falhar → implementar → ver passar.
- [ ] Step 3: `FirestoreStore` com `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }), ignoreUndefinedProperties: true })`, `onSnapshot(..., { includeMetadataChanges: true })`, `fromServer = !snap.metadata.fromCache`, `putMany` em lotes de 450. `navigator.storage.persist()` na inicialização. (Sem emulador: verificado só por build/tipos.)

### Task 8: Base visual e navegação

**Files:** Create `src/app/ui/` (`icon.ts`, `money-input.ts`, `month-switcher.ts`, `donut-chart.ts`, `bar-chart.ts`, `progress-bar.ts`, `toast.ts`, `money.pipe.ts`), `src/app/core/month.service.ts`; Modify `src/app/app.ts`, `app.html`, `app.scss`, `app.routes.ts`.

**Interfaces (Produces):**
- `<app-icon name="..." [size]>` (usa nós do `lucide`), `<app-money-input [(value)]>` (Cents; teclado numérico), `<app-month-switcher>` (usa `MonthService.month: WritableSignal<Month>`), `<app-donut [segments]="{label,value,color}[]" [centerLabel] [centerValue]>`, `<app-bar-chart [items]="{label, value, line?}[]">`, `<app-progress [pct] [level]>`, pipe `brl`.
- Rotas: `''` início, `gastos`, `novo`, `gastos/:id`, `cartoes`, `relatorio`, `ajustes`, `ajustes/rendas`, `ajustes/cartoes`, `ajustes/categorias`, `ajustes/metas`, `ajustes/backup`, `entrar`; guard que manda para `entrar` no modo nuvem sem login.
- Shell: barra inferior Início · Gastos · [+] · Cartões · Relatório; engrenagem no topo → Ajustes; aviso "modo local".

- [ ] Step 1: Implementar; carregar a skill de design de front-end antes do visual e a de visualização de dados antes dos gráficos.
- [ ] Step 2: `ng serve` → shell navega entre as rotas em 375px sem rolagem horizontal.

### Task 9: Lançar e listar gastos

**Files:** Create `src/app/pages/expense-form/`, `src/app/pages/expenses/`.

- [ ] Step 1: Formulário (spec §10.3): valor obrigatório > 0, descrição, chips de categoria, forma de pagamento, cartão (débito opcional / crédito obrigatório e só cartões com crédito), parcelas 1–24 (só crédito, mostra "3x de R$ …"), data = hoje. Salvar → toast "Gasto salvo" e volta; editar/excluir com confirmação.
- [ ] Step 2: Lista agrupada por dia (mês do `MonthService`), total do dia, filtros (categoria, forma, cartão) e busca; parcelado mostra "2/3".
- [ ] Step 3: Navegador: lançar Pix, débito e crédito 3x; editar; excluir.

### Task 10: Início (dashboard)

**Files:** Create `src/app/pages/home/`.

- [ ] Step 1: Spec §10.1: card principal (saldo, renda, saídas, barra % da renda), rosca por categoria + top 5 com variação, alertas de metas, cartões (limite usado e fatura atual), últimos 5 gastos, estado vazio convidando a lançar o primeiro gasto/renda.
- [ ] Step 2: Navegador: números batem com os gastos lançados na Task 9.

### Task 11: Cartões e Relatório

**Files:** Create `src/app/pages/cards/`, `src/app/pages/report/`.

- [ ] Step 1: Cartões: por cartão, barra do limite usado, fatura atual/próximas com status, compras da fatura escolhida, gasto por categoria (% do limite).
- [ ] Step 2: Relatório (spec §10.5): resumo, categorias (R$, % renda, % total, vs mês anterior, vs média 3m), formas de pagamento e cartões, metas, histórico 6 meses, frases.
- [ ] Step 3: Navegador: com dados de 2 meses, variações aparecem corretas.

### Task 12: Ajustes e login

**Files:** Create `src/app/pages/settings/` (índice + rendas, cartões, categorias, metas, backup), `src/app/pages/login/`.

- [ ] Step 1: Rendas (fixa/avulsa, mudar valor "a partir de", encerrar), Cartões (nome, cor, débito/crédito, limite, fechamento, vencimento), Categorias (nome, emoji, cor, ordem, arquivar), Metas (teto por categoria, % do limite por cartão, % para guardar), Backup (baixar JSON / importar), Conta (sair), Tema (auto/claro/escuro, salvo no `localStorage`).
- [ ] Step 2: Login: Google + e-mail/senha (entrar, criar conta, esqueci a senha), mensagens de erro em pt-BR.
- [ ] Step 3: Navegador: criar renda fixa + avulsa e ver o saldo mudar; mudar salário a partir do mês seguinte e ver o mês atual intacto.

### Task 13: Ícones, publicação e documentação

**Files:** Create `public/icons/*` (gerados de um SVG com `sharp` no scratchpad), `firestore.rules`, `.github/workflows/deploy.yml`, `README.md`; Modify `public/manifest.webmanifest`, `ngsw-config.json`.

- [ ] Step 1: Ícones 192/512/maskable/apple-touch; manifest em pt-BR com `theme_color`/`background_color` manteiga.
- [ ] Step 2: `firestore.rules` (só o dono lê/escreve `users/{uid}/**`); workflow: `npm ci`, testes, `ng build --base-href /${{ github.event.repository.name }}/`, publica `dist/financeiro/browser` com `actions/deploy-pages`.
- [ ] Step 3: README: rodar local, criar projeto Firebase (Auth Google + e-mail, Firestore, regras, domínio autorizado `*.github.io`), colar config, publicar, instalar no iPhone/Android, backup.
- [ ] Step 4: `npx ng test --watch=false` e `npx ng build` passam; verificação final no navegador em celular (claro e escuro) e computador.
