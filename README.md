<p align="center">
  <img src="public/icons/icon-192x192.png" alt="Pipo, a moedinha mascote do Contaí" width="96" height="96">
</p>

<h1 align="center">Contaí</h1>

<p align="center">
  Controle financeiro pessoal, feito para o celular.<br>
  <a href="https://tavares03.github.io/contai/"><strong>tavares03.github.io/contai</strong></a>
</p>

<p align="center">
  <a href="https://github.com/Tavares03/contai/actions/workflows/deploy.yml"><img src="https://github.com/Tavares03/contai/actions/workflows/deploy.yml/badge.svg" alt="Publicação"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-F7E08A" alt="Licença MIT"></a>
</p>

Lance os gastos do dia a dia e veja, no fim do mês, para onde foi o dinheiro: quanto da renda foi para cada categoria, quanto passou por cada cartão, como o mês se compara aos anteriores e se as metas foram cumpridas.

Quem acompanha o seu mês é o **Pipo**, uma moedinha 3D de acabamento fosco, com bracinhos, perninhas e rosto expressivo. Ele muda de emoção conforme o mês: comemora quando sobra dinheiro, fica pensativo com gasto sem categoria ou quando um teto estoura, preocupado quando a renda está acabando e sonolento (depois com saudade) quando você passa dias sem lançar nada. Nada de bronca: no aperto ele ajuda a replanejar. Toque nele para jogar cara ou coroa.

A moeda também sobe de nível: começa em **bronze** (como as de 5 e 10 centavos), vira **prata** (como a de 50 centavos) com algumas semanas de uso e o mês estável, e chega ao **ouro** (como a de 1 real) com bastante tempo de uso e o mês sobrando. Se o mês aperta, ela desce um degrau até as contas se ajeitarem. No ouro liberam as cores especiais e a cor personalizada.

## Funcionalidades

- **Gastos** com categoria, forma de pagamento (Pix, dinheiro, débito ou crédito), cartão e parcelas.
- **Rendas** fixas, que se repetem todo mês, e avulsas, só no mês em que entraram.
- **Gastos fixos** (aluguel, internet, assinaturas) que entram sozinhos no dia escolhido de cada mês.
- **Importar extrato** em OFX ou CSV, lido no próprio aparelho: categoriza o que reconhece, deixa o resto **pendente** e lembra os nomes estranhos do extrato que você categorizar (o estacionamento que aparece como `PG *GUILHERME 8273645` vira "Estacionamento" nas próximas).
- **Negócios**: espaços separados do pessoal (a hamburgueria, a pizzaria, os freelas), cada um com vendas do dia, custos (inclusive fixos), lucro do mês comparado com os anteriores e retiradas que viram renda no Pessoal. Ao criar, um modelo (Comida, Serviços, Loja, Geral) já traz as categorias certas.
- **Marcas** dentro de um negócio (hamburgueria de carne e de frango no mesmo lugar): filtro por marca em todas as telas e lucro de cada uma, com os custos gerais divididos pelo que cada marca vendeu.
- **Visão geral dos negócios**: todos lado a lado no mês, com o total.
- **Cartões** com limite, fechamento, vencimento e faturas, incluindo compras parceladas.
- **Relatório mensal** com % da renda por categoria, formas de pagamento, cartões e comparação com os meses anteriores.
- **Metas** de teto por categoria, de uso do limite de cada cartão e de quanto guardar da renda.
- **Pipo**, o mascote 3D que muda de emoção (e de pose) conforme o mês. São mais de 100 peças para vestir (bonés, óculos, roupas, colares, relógios, calçados, bolsas e objetos), 20 emoções, animações e a moeda que evolui de bronze para prata e ouro.
- Instalável na tela inicial, funciona sem internet e tem modo claro e escuro.
- Dados na nuvem (Firebase) ou só no aparelho, com backup em arquivo.

## Instalar no celular

- **iPhone:** abra o endereço no **Safari** → **Compartilhar** → **Adicionar à Tela de Início**.
- **Android:** abra o endereço no **Chrome** → menu **⋮** → **Instalar app**.

## Tecnologias

- [Angular 22](https://angular.dev) com TypeScript, componentes standalone e signals
- PWA com service worker (funciona offline)
- [Firebase](https://firebase.google.com) Authentication e Cloud Firestore, com cache offline
- Vitest para os testes
- GitHub Actions e GitHub Pages para a publicação

## Rodar localmente

Requer Node.js 22.22 ou mais novo.

```bash
npm install
npm start          # http://localhost:4200
npm test -- --watch=false
npm run start:local   # http://localhost:4301, sem login e sem tocar na sua conta
npm run icons         # refaz os ícones do app a partir do Pipo 3D (precisa do Chrome)
```

Sem o Firebase configurado, o app roda em **modo local**: os dados ficam só no navegador do aparelho.

## Configurar o Firebase

1. Crie um projeto em <https://console.firebase.google.com>.
2. Em **Authentication → Método de login**, ative **Google** e **E-mail/senha**.
3. Crie o **Firestore Database** em modo de produção (região `southamerica-east1`).
4. Em **Firestore → Regras**, publique o conteúdo de [`firestore.rules`](firestore.rules). Cada pessoa só lê e grava os próprios dados.
5. Em **Configurações do projeto → Seus apps**, registre um app Web e cole o `firebaseConfig` em [`src/environments/firebase.config.ts`](src/environments/firebase.config.ts). Esses valores não são secretos; a proteção vem das regras e do login.
6. Em **Authentication → Configurações → Domínios autorizados**, adicione o domínio onde o app está publicado.

Para levar dados do modo local para a nuvem, use **Ajustes → Backup**: baixe o backup antes, entre na conta e importe.

## Publicação

Cada push na `main` roda os testes, compila e publica no GitHub Pages pelo workflow [`deploy.yml`](.github/workflows/deploy.yml). O endereço base do app é ajustado automaticamente, tanto para o endereço do GitHub quanto para um domínio próprio configurado em **Settings → Pages**.

## Como os números são calculados

- **Gastei:** cada gasto conta no mês da compra. Compras parceladas contam uma parcela por mês.
- **Saídas do mês:** Pix, dinheiro e débito do mês, mais as faturas que vencem no mês.
- **Sobra:** renda do mês menos as saídas do mês.
- **Fatura:** compras feitas no dia do fechamento ou depois vão para a fatura seguinte. A fatura leva o nome do mês em que vence.
- **Limite usado:** soma das parcelas que ainda não venceram. A fatura é considerada paga integralmente no vencimento.
- **Renda fixa:** uma mudança de valor vale a partir do mês escolhido; os meses anteriores mantêm o valor antigo.
- **Comparações:** contra o mês anterior e contra a média dos até 3 meses anteriores que tiveram gastos.
- **Gasto fixo:** vira um lançamento normal no dia escolhido (dia 31 em meses curtos usa o último dia). Mudar o valor de um mês não muda o fixo; apagar um lançamento não faz ele voltar.
- **Extrato:** reimportar o mesmo período não duplica. Gasto lançado à mão com o mesmo valor e data até 3 dias de diferença fica de fora. "Parcela 3/10" vira a compra inteira de 10x, com data da 1ª parcela. Pagamento de fatura, investimentos, saques e créditos do cartão são ignorados.
- **Pendente:** gasto do extrato sem categoria conta nos totais como "Pendente" até você escolher a categoria.
- **Negócio:** lucro = tudo o que entrou (vendas + receitas) − saídas do mês. A categoria **Retirada (pró-labore)** não conta como custo: aparece como "ficou no caixa" e entra como renda no Pessoal no mês da retirada.
- **Marcas:** custo sem marca é **Geral** e é dividido entre as marcas pela parte de cada uma no que entrou no mês (sem vendas, divide igual). Lucro da marca = entradas da marca − saídas da marca − a parte dela nos gerais. A soma das marcas dá o lucro do negócio.

## Estrutura do código

```
src/app/
  core/
    finance/   regras de dinheiro: parcelas, faturas, rendas, resumo, comparações, metas e humor do mascote
    data/      armazenamento local, Firebase, estado do app (Pessoal e Negócio) e backup
    import/    leitura de extrato OFX/CSV, nomes do extrato e plano de importação
  pages/       telas (início, gastos, novo gasto, vendas, importar, pendentes, cartões, relatório, ajustes, login)
  ui/          componentes visuais (mascote, gráficos, campo de valor, seletor de mês)
```

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).

© 2026 Gabriel Tavares
