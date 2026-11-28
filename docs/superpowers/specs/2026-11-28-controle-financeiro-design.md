# Controle Financeiro — Design

Data: 2026-11-28 · Status: aguardando aprovação

## 1. Intenção

Um app pessoal (um usuário, uso principal no celular) para lançar todos os gastos do dia a dia e, no fim de cada mês, entender para onde o dinheiro foi: em que categoria mais gastou, quanto **% da renda** foi para cada coisa, quanto foi em cada **cartão / forma de pagamento**, e como o mês se compara aos **meses anteriores** (em %). Os dados precisam ficar guardados com segurança por anos — daqui a 5 meses o relatório deste mês tem que continuar lá.

Visual bonito, simples de entender, pensado primeiro para o celular, com **amarelo manteiga** como cor principal.

## 2. Objetivos

- Lançar um gasto em poucos segundos: valor, descrição, categoria, forma de pagamento, cartão, parcelas, data.
- Rendas **fixas** (repetem todo mês) e **avulsas** (só no mês em que entraram), configuráveis.
- Cartões com limite, dia de fechamento e dia de vencimento; compras no crédito parceladas caindo na fatura certa.
- Dashboard do mês + relatório mensal completo com comparação com meses anteriores.
- Metas: teto por categoria, teto de uso do limite de cada cartão, meta de quanto guardar da renda.
- Dados na nuvem (Firebase), funcionando offline, com backup em arquivo como segurança extra.
- Publicação gratuita no GitHub Pages, instalável na tela inicial do celular.

## 3. Não-objetivos (por enquanto)

- Vários usuários / compartilhar com outra pessoa.
- Integração com banco (Open Finance), leitura de extrato ou nota fiscal.
- Pagamento parcial de fatura, juros de rotativo, investimentos.
- Back-end próprio (Python) — o Firebase cumpre esse papel sem servidor para manter.

## 4. Anti-objetivos (seria um fracasso mesmo funcionando)

- Perder dados.
- Lançar um gasto ser chato ou demorado no celular.
- Relatório confuso, com números que não batem entre telas.
- Ficar feio ou quebrado na tela do celular (texto cortado, rolagem lateral, botões pequenos).

## 5. Restrições

- Hospedagem estática gratuita (GitHub Pages) → nada de servidor; só front-end + Firebase.
- Firebase no plano gratuito (Spark): Firestore + Authentication. Uso pessoal fica muito abaixo das cotas.
- Stack preferida do usuário: **Angular + TypeScript** (ele entende e consegue manter).
- Valores em reais (R$), interface em português do Brasil.

## 6. Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **A. Angular PWA + Firebase (escolhida)** | Gratuito, sem servidor, login Google, dados na nuvem e no aparelho, funciona offline, troca de celular sem perder nada | Precisa criar um projeto no Firebase (~10 min, com passo a passo) |
| B. Angular PWA só com dados no celular | Zero configuração | Perde tudo se perder/trocar o celular ou limpar o navegador |
| C. Angular + back-end Python | Stack que o usuário conhece | GitHub Pages não roda Python; servidores gratuitos dormem ou apagam o banco; mais manutenção, sem ganho |

O usuário escolheu **A** depois de ver as três.

## 7. Arquitetura

- **Angular 22** (componentes standalone, signals), **TypeScript** estrito, SCSS.
- **PWA** com `@angular/pwa` (service worker + manifest): instalável, abre offline.
- **Firebase JS SDK** (modular) direto, sem `@angular/fire` (evita conflito de versões com o Angular).
  - **Auth:** "Entrar com Google" (popup) e, como alternativa que funciona em qualquer celular, e-mail + senha.
  - **Firestore** com cache persistente no aparelho (IndexedDB) → funciona sem internet e sincroniza quando a conexão volta.
  - `navigator.storage.persist()` para pedir ao navegador que não apague o cache.
- **Camada de dados com duas implementações** atrás da mesma interface:
  - `FirestoreStore` — produção.
  - `LocalStore` (localStorage) — usado quando o Firebase ainda não foi configurado. Permite usar/testar o app antes de configurar a nuvem; um aviso discreto lembra que os dados estão só no aparelho.
- **Lógica financeira em funções puras** (`core/finance/`), sem Angular, com testes unitários: parcelas, fatura, renda do mês, agregações, comparações, metas.
- **Gráficos próprios em SVG** (rosca, barras, histórico) — sem biblioteca de gráficos, leves e com a cara do app.
- **Rotas com hash** (`/#/gastos`) para funcionar no GitHub Pages sem truques de 404.
- **Deploy:** GitHub Actions que faz o build com o `base-href` do repositório e publica no GitHub Pages.

### Regras de segurança do Firestore

Cada usuário só lê e escreve dentro de `users/{seu uid}/…`. A configuração web do Firebase não é segredo (pode ficar no repositório público); quem protege os dados são as regras + login.

## 8. Modelo de dados

Dinheiro sempre em **centavos inteiros** (evita erro de arredondamento). Datas como `AAAA-MM-DD`, meses como `AAAA-MM`.

```
users/{uid}/categories/{id}  { name, icon (emoji), color, order, archived }
users/{uid}/cards/{id}       { name, color, hasDebit, hasCredit, creditLimit,
                               closingDay, dueDay, archived }
users/{uid}/expenses/{id}    { description, amount, date, categoryId,
                               method: 'pix'|'dinheiro'|'debito'|'credito',
                               cardId?, installments (1–24), createdAt }
users/{uid}/incomes/{id}     { name, kind: 'fixa'|'avulsa',
                               avulsa: month, amount
                               fixa: startMonth, endMonth?, history: [{ from, amount }] }
users/{uid}/settings/goals   { categoryLimits: {categoryId: centavos},
                               cardLimitPct: {cardId: %}, savingsPct }
```

Categorias iniciais: Comida, Mercado, Transporte, Moradia, Contas, Saúde, Roupas, Lazer, Educação, Outros (editáveis).

## 9. Regras de negócio

### Rendas
- **Fixa:** vale de `startMonth` em diante (até `endMonth`, se encerrada). Mudar o valor grava uma nova entrada em `history` **a partir do mês escolhido** — meses anteriores mantêm o valor antigo.
- **Avulsa:** vale só no mês informado.
- Renda do mês = soma das fixas ativas no mês (valor vigente) + avulsas do mês.

### Cartões e faturas
- Compra **no dia do fechamento ou depois** vai para a fatura seguinte (padrão dos bancos brasileiros).
- A fatura é identificada pelo **mês de vencimento** ("fatura de dezembro"). Se o vencimento for depois do fechamento no calendário, vence no mesmo mês do fechamento; senão, no mês seguinte.
- Dias que não existem no mês (ex.: fechamento dia 31 em fevereiro) usam o último dia do mês.
- Parcelado em N vezes: valor dividido em N parcelas (centavos que sobram vão na 1ª); parcela k cai na fatura do mês de vencimento + k.
- **Limite usado** = soma das parcelas ainda não vencidas (a compra parcelada ocupa o limite inteiro e vai liberando a cada fatura). Considera-se que a fatura é paga integralmente no vencimento.
- % do limite usado, por cartão e por categoria.

### Dois jeitos de olhar o mês (e onde cada um aparece)
1. **"No que gastei"** (relatório por categoria, % da renda, comparações): cada gasto conta no mês da data da compra; no **parcelado, cada parcela conta no seu mês** — assim um celular de R$ 3.000 em 12x não aparece como 200% do salário num mês só.
2. **"Quanto sobra"** (saldo do mês no dashboard): renda do mês − gastos à vista do mês (Pix, dinheiro, débito) − **faturas que vencem no mês**. É aqui que o crédito entra no mês seguinte.

As telas mostram uma frase curta explicando cada número, para não parecer que "não bate".

### Comparações
- Por categoria e no total: variação % contra o mês anterior e contra a média dos 3 meses anteriores.
- % da renda por categoria e % do total gasto.
- Por forma de pagamento e por cartão: valor e %.
- Histórico dos últimos 6 meses (gastos × renda).
- Frases automáticas: maior categoria, maior aumento, maior queda, metas estouradas.

### Metas
- Teto mensal por categoria → barra de progresso, aviso em 80% e 100%.
- Teto de uso do limite por cartão (ex.: até 30%).
- Meta de guardar X% da renda → compara com o saldo do mês.

## 10. Telas

Barra de navegação inferior (respeitando a área segura do iPhone): **Início · Gastos · [ + ] · Cartões · Relatório**. Ícone de engrenagem no topo leva a **Ajustes**. Seletor de mês ‹ Novembro 2026 › no topo das telas mensais.

1. **Início:** saldo do mês (renda − saídas), renda, gastos, barra de % da renda usada; rosca por categoria com top categorias e variação vs mês anterior; alertas de metas; resumo dos cartões (limite usado, próxima fatura); últimos gastos.
2. **Gastos:** lista agrupada por dia, filtros (categoria, forma de pagamento, cartão) e busca; tocar abre para editar/excluir.
3. **Novo / editar gasto (+):** valor grande com máscara R$, descrição, categoria em chips com emoji, forma de pagamento (Pix · Dinheiro · Débito · Crédito), cartão (débito/crédito), parcelas (crédito), data (hoje por padrão).
4. **Cartões:** cada cartão com limite usado (barra e %), fatura atual e próximas; detalhe com as compras de cada fatura e gastos por categoria.
5. **Relatório:** resumo do mês, categorias (R$, % da renda, % do total, variação), formas de pagamento e cartões, metas, histórico de 6 meses, frases automáticas.
6. **Ajustes:** Rendas, Cartões, Categorias, Metas, Backup (exportar/importar JSON), Conta (entrar/sair), Tema (automático/claro/escuro).
7. **Entrar:** Google ou e-mail/senha (só quando o Firebase está configurado).

## 11. Visual

- Amarelo manteiga como cor da marca (botão +, destaques, barra de progresso), fundo creme, texto marrom-escuro quente para leitura confortável; cartões brancos arredondados com sombra suave.
- Tema escuro automático (segue o celular), com o amarelo manteiga como destaque.
- Números com algarismos tabulares; valores grandes e legíveis.
- Toques de pelo menos 44 px, sem rolagem lateral, layout de uma coluna no celular e em grade no computador.
- Fonte própria embutida no app (funciona offline).

## 12. Testes e verificação

- Testes unitários da lógica financeira (parcelas, fatura, rendas, agregações, comparações, metas).
- Verificação no navegador em tamanho de celular e de computador, nos modos claro e escuro, usando o modo local.
- O caminho com Firebase de verdade só pode ser testado depois que o usuário criar o projeto (não há emulador disponível nesta máquina).

## 13. Entregáveis

- Código Angular em `financeiro/`.
- `firestore.rules`.
- Workflow do GitHub Actions para o GitHub Pages.
- `README.md` em português: como rodar, como criar o projeto Firebase, como publicar e instalar no celular, como fazer backup.

## 14. Decisões do construtor (definidas na revisão)

- Débito: escolher o cartão é opcional (há quem use "débito" sem cadastrar cartão). Crédito: cartão obrigatório, só cartões com crédito.
- Editar um gasto parcelado edita a compra inteira (todas as parcelas).
- Categorias e cartões com gastos não são apagados, são **arquivados** (somem das escolhas, continuam nos relatórios antigos).
- "Fatura atual" = a próxima fatura com vencimento a partir de hoje.
- Com o Firebase configurado, o login é obrigatório. Passar dados do modo local para a nuvem: exportar backup → entrar → importar backup.
- Telas mensais abrem no mês atual.
- Paleta exata das categorias, ícones, microinterações e organização de pastas ficam a critério do construtor.
