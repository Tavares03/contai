# Mascote novo: a moedinha (Tostão)

Data: 2026-11-29

## Por quê

O Pipo (pintinho do ovo de ouro) estava infantil demais. O mascote passa a ser uma moedinha de ouro 3D, com bracinhos, perninhas e tênis, no estilo das referências que o Gabriel mandou: personalidade "de boa", acessórios de rua (boné virado, óculos escuros, corrente) e expressões de desenho animado.

A ideia continua a mesma: o humor muda sozinho conforme o controle financeiro do mês, e cada pessoa veste o mascote do seu jeito.

## Nome

**Tostão**: moeda antiga do Brasil, cabe na boca ("não vale um tostão", "economizar cada tostão") e soa adulto sem perder a graça.

Outras opções que ficaram na mesa: Dindin, Vintém, Tlim (o barulho da moeda), Dobrão, Centavinho. O nome está numa constante só (`MASCOT_NAME` em `src/app/ui/mascot/mascot-art.ts`); trocar ali muda o app inteiro (falas, títulos, ajustes, acessibilidade).

## Como é desenhado

- SVG gerado por código, como o Pipo, mas sem contorno: o volume vem de gradientes com luz de cima à esquerda, brilho especular, aro em relevo e a espessura da moeda aparecendo do lado direito. Parece um bonequinho de massinha 3D e continua leve (nada de imagem pesada nem Three.js), funciona offline e vira o ícone da aba.
- Cada humor tem rosto, pose e efeitos próprios, e uma animação de desenho (pulo com squash, tchau, coçar a cabeça, bater o pé, soluço, cochilo).
- Tocar na moeda joga ela para cima girando (cara ou coroa) e o balão mostra uma frase/dica. Respeita "reduzir movimento".

## Humores (do melhor para o pior)

| Humor | Quando | Pose e efeito |
| --- | --- | --- |
| Radiante | Sobra 2× o "feliz" (40% da renda; 30% no Negócio) e a meta de guardar está ok | Olhos de estrela, braços abertos, brilhos |
| Feliz | Sobra 20% (15% no Negócio) ou bateu a meta de guardar; também no primeiro acesso | Olhos ^^, braços para cima, pulando |
| Tranquilo | Mês normal | Sorriso, dando tchau |
| Confuso | Gasto do extrato sem categoria | Coçando a cabeça, mão no queixo, "?" |
| Cochilando | 2+ dias sem lançar nada | Sentado, olhos fechados, zzz |
| Apreensivo | Saídas ≥ 85% da renda, meta perto do teto ou guardar abaixo da meta | Mãos juntas, gota de suor, tremendo |
| Bravo | Meta de categoria ou de cartão estourada | Braços cruzados, veia 💢, fumacinha |
| Triste | Saídas passaram da renda (saldo negativo) | Sentado, chorando, coração partido |

Prioridade: triste/bravo > apreensivo > cochilando > confuso > radiante/feliz > tranquilo.

## Visual que cada um escolhe

- Cabeça: boné, gorro, chapéu, coroa, fone, faixa, chapéu de festa.
- Olhos: óculos, óculos escuros, monóculo.
- Pescoço: corrente, cachecol, gravata, gravata-borboleta, medalha.
- Na mão e extras: maleta, mochila, relógio, café, celular, sacola, confete. Quando a pose não tem mão livre (braços cruzados, sentado...), o item fica no chão do lado dele.
- Tênis: creme, vermelho, azul, preto.
- Metal da moeda: ouro, prata, bronze.
- Botão "Me surpreenda" sorteia um visual.

Fica salvo no mesmo documento `settings/mascot` de antes. Valores antigos do Pipo continuam válidos (todos os ids foram mantidos) e o que não existir mais volta para o padrão (`normalizeLook`). Nos negócios ele continua ganhando gravata e maleta quando esses espaços estão vazios.

## Endereços e ícones

- A tela passa a ser `/ajustes/mascote`; `/ajustes/pipo` redireciona.
- Ícones do app e favicon refeitos com a moedinha (`npm run icons`, que usa o Chrome para desenhar e o `sips` do macOS para reduzir).
