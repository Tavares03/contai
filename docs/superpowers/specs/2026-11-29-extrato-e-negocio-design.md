# Extrato, gastos fixos e Contaí Negócio — Design

Data: 2026-11-29 · Branch: `extrato-e-negocio`

## 1. Intenção

Três pedidos do usuário, depois de começar a usar o Contaí de verdade:

1. **Importar o extrato do banco** (arquivo) para não lançar tudo à mão. O que o app não souber categorizar fica **pendente de categoria**. Quando o usuário categoriza uma compra com nome estranho no extrato (ex.: estacionamento que aparece como `PG *GUILHERME 8273645`), o app pergunta se deve **lembrar esse nome** para as próximas importações.
2. **Contaí Negócio:** um segundo espaço, separado do pessoal, para quem tem empresa (hamburgueria, CNPJ de programador). Registra vendas (por dia), custos (variáveis e fixos) e mostra o **lucro** do mês comparado com os anteriores.
3. **Gastos fixos automáticos**, que entram sozinhos todo mês — úteis no negócio (aluguel, luz, assinaturas) e também no pessoal.

O usuário começa o teste real com os gastos de dezembro de 2026 e pediu para construir sem rodadas de perguntas; ele valida no computador depois.

## 2. Objetivos

- Importar OFX e CSV dos principais bancos, lendo o arquivo no próprio aparelho (nada sai do celular).
- Ser **adaptável**: quando o CSV não for reconhecido, o usuário escolhe qual coluna é data, descrição e valor.
- Categorizar sozinho o que der (nomes salvos pelo usuário + palavras conhecidas) e deixar o resto pendente.
- Não duplicar: reimportar o mesmo arquivo não cria nada novo, e o app avisa quando um item parece já ter sido lançado à mão.
- Entender compras parceladas do extrato (`Parcela 3/10`) sem contar em dobro.
- Espaço Negócio opcional: quem não liga continua vendo o Contaí exatamente como hoje.
- Retiradas do negócio (pró-labore) aparecem como renda no Pessoal, sem lançar duas vezes.

## 3. Não-objetivos (por enquanto)

- Integração automática com banco (Open Finance / Meu Pluggy) — adiada pelo usuário até ele querer pagar um plano.
- Ler extrato em PDF (cada banco monta de um jeito; quebra fácil).
- Vários negócios por pessoa, nota fiscal, estoque, impostos calculados, fiado/contas a receber.
- Estorno como valor negativo.

## 4. Anti-objetivos

- O Pessoal ficar mais complicado para quem não tem negócio.
- Importação que duplica gastos ou conta parcela duas vezes.
- Gasto pendente sumir dos totais (ele conta no mês, só fica sem categoria).

## 5. Abordagens consideradas

**Espaços**

| Abordagem | Prós | Contras |
|---|---|---|
| A. Campo `space` em cada item, mesmas coleções (escolhida) | Nenhuma migração (sem campo = Pessoal); todas as telas atuais funcionam nos dois espaços; backup e retiradas cruzam espaços facilmente | Toda leitura filtra pelo espaço ativo |
| B. Coleções separadas por espaço (`users/{uid}/spaces/negocio/...`) | Isolamento total | Dois Stores conectados ao mesmo tempo, `ready` duplo, retiradas cruzando lojas |
| C. Módulo Negócio com modelo próprio | Telas sob medida | Reescreve gastos, cartões, faturas e relatório |

**Gastos fixos**

| Abordagem | Prós | Contras |
|---|---|---|
| Virtuais (calculados todo mês) | Nada gravado | Não dá para mudar o valor de um mês (conta de luz) nem apagar uma ocorrência |
| Lançamento real criado no dia (escolhida) | Cada mês é um gasto normal, editável | Precisa evitar duplicar entre aparelhos — resolvido com id determinístico e `lastMonth` |

**Importação**

| Abordagem | Prós | Contras |
|---|---|---|
| Arquivo OFX/CSV lido no aparelho (escolhida) | Grátis, privado, funciona para qualquer usuário | O usuário precisa baixar o extrato |
| Meu Pluggy | Automático | Só para as contas do dono; para outros usuários é pago |

## 6. Modelo de dados (tudo opcional, compatível com os dados atuais)

- `space?: 'negocio'` em gastos, cartões, categorias, rendas, gastos fixos e nomes salvos. Sem o campo = Pessoal.
- `Expense` ganha `pending?` (sem categoria; `categoryId = 'pendente'`), `importId?`, `bankText?` (texto original do extrato), `importKey?` (texto normalizado) e `recurringId?`.
- Nova renda `kind: 'venda'` com `date` (venda do dia). Conta no mês da data.
- Nova coleção `recurring` (gasto fixo): descrição, valor, categoria, forma de pagamento, cartão, dia do mês, mês inicial, mês final opcional, `lastMonth`.
- Nova coleção `rules` (nome salvo do extrato): `key` normalizada → categoria e, opcionalmente, um nome amigável.
- `settings/business`: `{ enabled, name }`. `settings/goals-negocio`: metas do Negócio.
- O espaço ativo fica no aparelho (localStorage); volta para o Pessoal se o Negócio for desligado.

## 7. Regras

### Gastos fixos
- No dia escolhido de cada mês (dia 31 em fevereiro → último dia), vira um gasto normal com id `fx{id}{AAAAMM}`.
- Só gera depois que a lista de fixos veio do servidor (não do cache), e marca `lastMonth`; apagar uma ocorrência não faz ela voltar.
- O valor de um mês pode ser editado no próprio lançamento; o fixo continua com o valor padrão.
- No formulário de gasto novo: "Repetir todo mês" cria o fixo a partir daquele gasto.

### Importação
- **OFX:** blocos `<STMTTRN>` (data, valor, FITID, MEMO/NAME). Texto em UTF-8 ou Windows-1252. Cartão ou conta vem do próprio arquivo.
- **CSV:** separador `,` ou `;`, cabeçalho reconhecido por nomes comuns (data, descrição/histórico/título/estabelecimento, valor/amount, ou colunas separadas de entrada e saída). Datas `dd/mm/aaaa`, `aaaa-mm-dd`, `dd/mm`. Valores `1.234,56`, `-12,34`, `R$ 12,34`, `12.34`. Se não reconhecer, o usuário escolhe as colunas.
- **Sinal:** o lado com mais lançamentos é tratado como "saída" (padrão de extrato), com botão para inverter.
- **Origem:** o usuário escolhe de onde é o extrato (um cartão de crédito ou a conta). Na conta: Pix vira `pix`, o resto vira `debito`.
- **Ignorados por padrão** (com motivo, podem ser incluídos): pagamento de fatura, aplicação/resgate, saque, e créditos do cartão (pagamento e estorno).
- **Entradas da conta:** no Negócio viram vendas (marcadas); no Pessoal viram renda avulsa, desmarcadas por padrão.
- **Parcelas:** `k/N` no texto. Se já existe a compra (mesmo texto base, N parcelas, valor ≈ parcela × N), é ignorada. Se não existe, cria a compra de N parcelas com data recuada k−1 meses.
- **Repetidos:** id determinístico (`im` + hash de FITID ou data+valor+texto+ordem). Se o id já existe, é ignorado. Gasto lançado à mão com o mesmo valor e data até 3 dias de diferença → "parece que você já lançou", desmarcado por padrão.
- **Categoria:** 1º nome salvo pelo usuário (maior trecho que bate), 2º palavras conhecidas (iFood → Comida, posto → Transporte, Claude/GitHub → Ferramentas no Negócio…), senão pendente.
- **Normalização do nome:** maiúsculas, sem acento, sem trechos com números (códigos), sem `PARCELA k/N`, espaços únicos. `PG *GUILHERME 8273645` → `PG *GUILHERME`.

### Pendentes e nomes salvos
- Pendentes contam nos totais como "Pendente" e ganham aviso no Início e em Gastos.
- Tela **Pendentes**: escolher a categoria abre a pergunta "Sempre que aparecer `PG *GUILHERME`, usar Transporte?" com **Lembrar** / **Só desta vez** e um campo opcional de nome amigável ("Estacionamento"). Lembrar aplica também aos outros pendentes iguais.
- Ajustes → **Nomes do extrato**: lista, editar e apagar.

### Negócio
- Ligado em Ajustes → **Negócio** (nome, ex.: "Hamburgueria"). Cria as categorias padrão do Negócio na primeira vez.
- Seletor **Pessoal | Negócio** no topo do Início e na barra lateral do computador.
- Mesmo motor do Pessoal com outras palavras: Renda → **Vendas**, Gastei → **Custos**, Sobra → **Lucro**, metas de guardar → **margem de lucro**.
- **Vendas:** tela própria (lançar a venda do dia, média por dia, melhor dia). Receitas fixas (contrato mensal) usam a tela de rendas.
- **Retirada (pró-labore):** categoria fixa do Negócio. Não entra nos custos; aparece separada ("ficou no caixa") e entra como renda no Pessoal no mês da retirada.
- Pipo do Negócio usa gravata e maleta quando esses espaços estão vazios no visual escolhido.

## 8. Telas novas ou mudadas

- `/importar` — origem → arquivo → (colunas, se preciso) → revisão → importar.
- `/pendentes` — categorizar e lembrar nomes.
- `/vendas` — vendas do mês (Negócio).
- `/ajustes/fixos` — gastos/custos fixos.
- `/ajustes/nomes` — nomes do extrato.
- `/ajustes/negocio` — ligar, nomear e desligar o Negócio.
- Início, Gastos, Relatório, Ajustes, barra de navegação e formulário de gasto adaptados ao espaço.

## 9. Testes

Unitários para: leitura de OFX e CSV (formatos de Nubank, Inter, Itaú/genérico), normalização e regras, parcelas, repetidos, geração dos fixos, resumo do Negócio (lucro, retiradas), filtragem por espaço no estado e backup com as coleções novas. Verificação no navegador nos dois espaços, claro e escuro, celular e computador.

## 10. Decisões tomadas sem o usuário (para ele conferir)

- Retirada não conta como custo; o lucro é vendas − saídas, e "ficou no caixa" = lucro − retiradas.
- No Negócio, a aba Cartões da barra inferior vira **Vendas** (os cartões continuam no Início e em Ajustes).
- Entradas do extrato no Pessoal vêm desmarcadas (o salário normalmente já é renda fixa).
- Saque é ignorado por padrão (o gasto em dinheiro é lançado à mão).

---

## 11. Vários negócios e marcas (adendo, 2026-11-29)

O usuário escolheu ter os dois níveis:

- **Marcas** dentro de um negócio: várias marcas que saem do mesmo lugar (hamburgueria de carne, de frango…), com custos em comum.
- **Vários negócios**: lugares de fato separados (a pizzaria em outro endereço, uma loja de roupa), cada um com cartões, categorias, metas e relatório próprios.

Ele também pediu um seletor que continue limpo com Pessoal + 4 negócios, e marcas fáceis de filtrar no relatório.

### Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| Marcas como etiqueta (`brandId`) em vendas e custos (escolhida) | "Todas" junta tudo, uma marca separa; custos sem marca viram "Gerais" e são divididos | Toda conta do negócio precisa saber filtrar por marca |
| Marcas como negócios separados | Nada novo no modelo | Custo da cozinha comum teria que ser dividido à mão |
| Negócios: campo `space` passa a guardar o id do negócio (escolhida) | Reaproveita tudo o que o Negócio único já faz | Ids de categoria e metas passam a depender do negócio |

### Modelo

- Coleção nova `businesses`: `{ id, name, icon, color, template, order, brands[], archived, createdAt }`. Marca: `{ id, name, color, archived }`.
- O primeiro negócio continua com id `negocio` (o `settings/business` antigo é migrado para a coleção na primeira carga).
- `space` = id do negócio (sem o campo = Pessoal). `brandId` opcional em gastos, rendas/vendas, gastos fixos e nomes do extrato; sem marca = **Geral**.
- Categorias de um negócio novo: `cat-{id}-{chave}`; o primeiro mantém `cat-n-{chave}`. A retirada de cada negócio é `…-retirada`.
- Metas: `settings/goals-{id}`.
- Modelos de categorias ao criar: **Comida** (restaurante, hamburgueria, pizzaria), **Serviços** (freelancer, consultoria, programador), **Loja** e **Geral**.

### Regras de marca

- Custos sem marca (Gerais) são divididos entre as marcas pela parte de cada uma no que entrou no mês. Sem vendas no mês, a divisão é igual.
- Lucro da marca = o que entrou na marca − saídas da marca − a parte dela nos custos gerais.
- O filtro de marca (Todas, cada marca, Gerais) vale para Início, Custos, Vendas e Relatório, e fica lembrado no aparelho, por negócio.
- Ao lançar, a marca vem do filtro ativo; sem filtro, venda usa a última marca usada e custo vem como Geral.
- No extrato, o arquivo inteiro pode ser de uma marca, e cada linha pode ser trocada. Um nome salvo pode lembrar a marca junto com a categoria.

### Seletor de espaço

- Pessoal + 1 negócio: o botão de duas opções de hoje (um toque).
- 2 negócios ou mais: um botão com o espaço atual (emoji, nome e ▾) que abre uma lista. Cada item mostra o resultado do mês (sobra ou lucro), as marcas e os atalhos **Visão geral dos negócios**, **Novo negócio** e **Gerenciar**.
- **Visão geral dos negócios** (`/negocios`): o que entrou, saídas, lucro e margem de cada negócio no mês, mais o total.
