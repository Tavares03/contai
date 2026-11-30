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

## Testes

`src/app/ui/mascot/pipo3d/engine.spec.ts` monta o Pipo sem GPU e confere com raios:

- a peça de baixo nunca é a primeira coisa vista sobre a área coberta pelo casaco, nem nas mangas (todas as combinações de camiseta/moletom × casaco, em pé e de braços cruzados);
- casacos abertos têm as costas fechadas;
- de costas, subindo pelo meio do Pipo, aparece roupa e depois só a moeda (nada solto em cima);
- o meio da manga é visto antes da roupa nas poses com o braço na frente do corpo;
- sem roupa os braços não mudam;
- o pulo do pulso entre quadros com roupa fica no nível da animação sem roupa;
- relógio e pulseira descem para o pulso com manga comprida.

Contra o motor antigo, 7 dos 8 testes falham.
