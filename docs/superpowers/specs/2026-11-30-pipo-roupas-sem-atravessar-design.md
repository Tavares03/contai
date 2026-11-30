# Pipo: roupas que não atravessam

Data: 2026-11-30

## Por quê

Algumas combinações de roupa davam "bugzinhos" no Pipo 3D:

- A peça de baixo aparecia por cima do casaco: o punho da camiseta furava a manga da jaqueta, o bolso e os cordões do hoodie furavam a puffer, a gola da camisa ficava por cima da varsity.
- As jaquetas abertas (jeans, blazer, jaleco) também estavam abertas nas costas, mostrando a roupa de baixo.
- Com roupa, o braço parecia atravessar o tecido: as poses foram feitas para a moeda sem roupa, e a roupa deixa o corpo mais grosso e mais largo. A manga nascia do meio do peito, meio enterrada, e os gomos da puffer passavam na frente do braço.
- O capuz era um arco solto atrás da cabeça, sem ligação com a roupa: de costas ficava um buraco entre a roupa em U e o arco.
- Relógio e pulseira ficavam embaixo do punho da manga comprida (só o mostrador aparecia).
- Na puffer, colares, broches e alças afundavam nos gomos.

## O que mudou (tudo em `src/app/ui/mascot/pipo3d/engine.ts`)

### Capuz abaixado

O formato em U da roupa continua igual. O capuz agora fica deitado nas costas, como num moletom de verdade com o capuz abaixado:

- uma borda enrolada sai da gola da frente, passa por cima dos ombros e contorna a gola das costas;
- o capuz pende dessa borda, estufado no meio e com a costura central;
- com casaco por cima, ele sai pela gola e deita sobre as costas do casaco;
- com mochila, a mochila se afasta um pouco para o capuz caber.

Nada fica solto em cima da cabeça, então continua combinando com bonés, gorros e fones.

### Camadas

Depois de vestir, `fitLayers` acerta as camadas:

- casaco com manga esconde a manga da peça de baixo (ela ficaria dentro, de qualquer jeito);
- detalhes da frente da peça de baixo que o casaco cobre por inteiro somem; os que aparecem pela gola ou pelo vão do casaco aberto vão um pouco para trás, para não furar o casaco;
- relógio e pulseiras descem para o pulso, depois do punho, quando a manga é comprida;
- casacos abertos ganham as costas inteiras (um painel que só aparece por trás);
- a capa não conta como roupa do corpo (colares e alças continuam apoiados na roupa de baixo);
- a superfície usada por colares, broches, crachá, alças e pochete passou a incluir os gomos da puffer e do colete.

### Braço vestido

Com roupa, cada quadro, o braço é afastado o mínimo para a manga passar por fora do corpo vestido (moeda, roupa, gomos da puffer e cachecol):

- se o punho está ao lado do corpo, o braço abre um pouco para fora; se está na frente (ou atrás), o ombro vem um pouco para a frente, sem sair da roupa, e o punho cobre o resto;
- a manga pode afundar um terço do raio no tecido, como o braço já afundava na moeda;
- a escolha "para fora" ou "por cima" é feita pela pose original, com transição suave, e a correção é suavizada no tempo (cerca de 50 ms), então as animações não dão tranco;
- mãos que seguram objeto da pose (controle, notebook, coração) ficam onde estão;
- sem roupa nada muda: os braços ficam exatamente onde a pose manda.

### Bolsas, alças e colares

Depois de testar, ficou claro que bolsas e alças tinham o mesmo tipo de problema:

- a tote ficava flutuando na frente do corpo, virada para a frente, sem ninguém segurar;
- a alça da shoulder bag passava por cima da "cabeça" e a bolsa ficava na frente;
- colares e alças eram desenhados só na frente e ligados às costas por um atalho reto, que entrava na blusa nos lados e flutuava atrás da cabeça.

O que mudou:

- **Caminho por fora do corpo** (`bodyPath`): colares, cordões e alças agora são caminhos que seguem a frente do corpo vestido, passam por cima do ombro por fora da roupa e da borda da moeda, e deitam nas costas (por cima do capuz, quando tem). O caminho é alisado e afastado de novo, sem dobrinhas. A superfície usada considera roupa, gomos da puffer, lapelas dos casacos abertos e o capuz.
- **Tote**: vai na mão pelas alças, de lado, como a maleta. Usa a mão livre (a esquerda, se a direita estiver com um objeto). Sem mão livre (mãos na cintura, por exemplo) ela fica em pé no chão, do lado do pé. Os gestos (acenar e outros) usam a mão que não está segurando nada.
- **Bolsa transversal**: pendurada de lado no quadril, com a face larga para fora; a alça cruza o peito até o ombro e volta pelas costas.
- **Bolsinha de pulso** (antes "Shoulder bag", mesmo id `shoulder`): pendurada na lateral do corpo ela parecia suspensa no ar e ficava parada quando o braço se mexia. Agora fica presa por uma alcinha a uma argola no pulso esquerdo e pende pela gravidade (um pêndulo com amortecimento): acompanha o braço em qualquer gesto, balança um pouco, desvia da mão, do braço e do corpo vestido, e apoia no chão quando a mão chega lá (sentado, deitado). Não ocupa a mão.
- **Braço e bolsa**: a transversal avisa onde está, e o braço passa por fora dela (abre um pouco mais quando a roupa é grossa).
- **Mochila**: alças deitadas nas costas, por cima do ombro e descendo pela frente.
- **Altura dos colares**: na frente ficam logo abaixo da gola (não lá embaixo, perto do fim da moeda); o estetoscópio também subiu. Nas costas a volta é quase reta, com uma caidinha pequena.
- Mala de viagem e maleta continuam como estavam.

## Testes

`src/app/ui/mascot/pipo3d/engine.spec.ts` monta o Pipo sem GPU e confere com raios:

- a peça de baixo nunca é a primeira coisa vista sobre a área coberta pelo casaco, nem nas mangas (todas as combinações de camiseta/moletom × casaco, em pé e de braços cruzados);
- casacos abertos têm as costas fechadas;
- de costas, subindo pelo meio do Pipo, aparece roupa e depois só a moeda (nada solto em cima);
- o meio da manga é visto antes da roupa nas poses com o braço na frente do corpo;
- sem roupa os braços não mudam;
- o pulo do pulso entre quadros com roupa fica no nível da animação sem roupa;
- relógio e pulseira descem para o pulso com manga comprida;
- toda alça e corrente fica por fora da roupa e da moeda (raios de fora para dentro em 10 itens × 5 combinações de roupa);
- a transversal fica de lado e encostada por fora do corpo; o braço passa por fora dela;
- a tote vai na mão, de lado, convive com um objeto na outra mão e vai para o chão sem mão livre;
- a frente dos colares e do estetoscópio não desce demais;
- a bolsinha de pulso fica pendurada no pulso, do lado da mão, sobe junto com o braço nos gestos, balança e depois sossega, e não entra no corpo nem passa do chão.

Contra o motor antigo, 7 dos 8 testes da primeira rodada falham; contra o da primeira rodada, 4 dos 5 de bolsas e alças falham.
