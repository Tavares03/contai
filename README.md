# Contaí — controle financeiro

App pessoal para lançar os gastos do dia a dia e entender, no fim do mês, para onde foi o dinheiro: quanto % da renda foi para cada categoria, quanto foi em cada cartão (débito e crédito), como o mês se compara aos anteriores e se as metas foram cumpridas. Feito primeiro para o celular, instalável na tela inicial e funciona sem internet.

Quem acompanha o seu mês é o **Pipo**, o pintinho do ovo de ouro: ele fica feliz quando sobra dinheiro, tranquilo quando o mês anda normal, apreensivo quando a renda está acabando ou uma meta passou de 80%, bravo quando uma meta estoura ou as saídas passam da renda, e com saudade quando você fica 2 dias sem lançar nada. Em **Ajustes → Pipo** dá para vestir ele com até quatro acessórios ao mesmo tempo (cabeça, olhos, pescoço e extra).

Feito com **Angular 22 + TypeScript**. Os dados ficam no **Firebase** (nuvem, gratuito) ou, enquanto ele não estiver configurado, só no aparelho.

---

## Rodar no computador

Precisa do Node 22.22 ou mais novo.

```bash
npm install
npm start
```

Abra http://localhost:4200. Enquanto o Firebase não estiver configurado, o app roda em **modo local** (dados no navegador deste aparelho).

Testes da lógica financeira e dos dados:

```bash
npx ng test --watch=false
```

---

## Guardar os dados na nuvem (Firebase) — ~10 minutos

Faça isso **antes** de começar a usar de verdade. Se você já lançou dados no modo local, vá em **Ajustes → Backup → Baixar backup** primeiro; depois de entrar na conta, use **Importar backup**.

1. Entre em <https://console.firebase.google.com> com sua conta Google e clique em **Adicionar projeto** (pode desativar o Google Analytics).
2. **Authentication** → **Vamos começar** → aba **Método de login** → ative **Google** e **E-mail/senha**.
3. **Firestore Database** → **Criar banco de dados** → modo de **produção** → local `southamerica-east1 (São Paulo)`.
4. Ainda no Firestore, aba **Regras**: apague o que estiver lá, cole o conteúdo do arquivo [`firestore.rules`](firestore.rules) e clique em **Publicar**. É essa regra que garante que só a sua conta lê os seus dados.
5. Engrenagem ⚙️ → **Configurações do projeto** → em **Seus apps**, clique no ícone **`</>`** (Web), dê um nome e registre. Copie o objeto `firebaseConfig` que aparece.
6. Cole em [`src/environments/firebase.config.ts`](src/environments/firebase.config.ts), trocando o `null`:

   ```ts
   export const firebaseConfig: FirebaseOptions | null = {
     apiKey: '...',
     authDomain: 'seu-projeto.firebaseapp.com',
     projectId: 'seu-projeto',
     storageBucket: 'seu-projeto.firebasestorage.app',
     messagingSenderId: '...',
     appId: '...',
   };
   ```

   Esses valores **não são segredo** (podem ficar no GitHub). Quem protege os dados são as regras do passo 4 e o login.

7. **Authentication** → **Configurações** → **Domínios autorizados** → **Adicionar domínio** → `SEU-USUARIO.github.io`.

Pronto: o app passa a pedir login. Os dados ficam na nuvem **e** no aparelho — funciona sem internet e sincroniza quando a conexão volta. Trocou de celular? Entre com a mesma conta.

---

## Publicar de graça no GitHub Pages

1. Crie um repositório no GitHub (por exemplo `financeiro`) e envie o código:

   ```bash
   git init
   git add .
   git commit -m "Controle financeiro"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/financeiro.git
   git push -u origin main
   ```

2. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Pronto. A cada `push` na `main`, o workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) roda os testes, compila e publica em `https://SEU-USUARIO.github.io/financeiro/`.

## Instalar no celular

- **iPhone (Safari):** abra o endereço → botão **Compartilhar** → **Adicionar à Tela de Início**.
- **Android (Chrome):** abra o endereço → menu **⋮** → **Instalar app** (ou **Adicionar à tela inicial**).

Instalado, ele abre em tela cheia como um app e o navegador cuida melhor dos dados guardados no aparelho.

---

## Como os números são calculados

- **Gastei** (relatório "no que gastei", % da renda por categoria, comparações): cada gasto conta no mês da compra. Compra **parcelada** conta uma parcela em cada mês — um celular de R$ 3.000 em 12x aparece como R$ 250 por mês.
- **Saídas do mês** = Pix + dinheiro + débito do mês **+ faturas que vencem no mês**. É assim que o crédito "entra" no mês seguinte.
- **Sobra** = renda do mês − saídas do mês.
- **Fatura:** compra feita **no dia do fechamento ou depois** vai para a fatura seguinte. A fatura tem o nome do mês em que vence.
- **Limite usado:** soma das parcelas ainda não vencidas (a compra parcelada ocupa o limite inteiro e vai liberando a cada fatura). O app considera a fatura paga integralmente no vencimento.
- **Renda fixa** se repete todo mês; mudar o valor vale **a partir do mês escolhido** (os meses anteriores mantêm o valor antigo). **Renda avulsa** vale só no mês dela.
- **Comparações:** contra o mês anterior e contra a média dos até 3 meses anteriores que tiveram gastos.

## Backup

**Ajustes → Backup** baixa um arquivo `.json` com tudo. Importar adiciona/atualiza os itens (não duplica).

## Estrutura do código

```
src/app/
  core/
    finance/        regras de dinheiro (funções puras, com testes)
      installments  parcelas e faturas
      incomes       rendas fixas e avulsas
      summary       resumo do mês (gastei, saídas, sobra, por categoria/forma/cartão)
      compare       comparações, histórico e frases do relatório
      cards         limite usado e faturas de cada cartão
      goals         metas
    data/           onde os dados ficam
      local-store   modo local (localStorage)
      cloud         Firebase (Auth + Firestore), carregado só no modo nuvem
      finance-state estado do app (signals) e todas as ações
      backup        exportar/importar
  pages/            telas (início, gastos, novo gasto, cartões, relatório, ajustes, login)
  ui/               componentes visuais (gráficos, campo de valor, seletor de mês…)
```
