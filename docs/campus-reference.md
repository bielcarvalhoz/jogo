# Detalhes da Cidade de Deus

O primeiro passe partiu da `main` em `a575e60`; a continuação parte do merge `cc09980`. Mantém as localizações georreferenciadas, os nomes e números do mapa interno. As 31 fotos fornecidas pelo usuário foram usadas como referência visual; nenhuma fotografia foi incluída nos arquivos distribuídos. As fachadas retas do Vermelho, Rubi e Azul recebem envelopes retangulares orientados pela planta para remover os pequenos segmentos curvos/serrilhados da vetorização de telhados.

## Características observadas

- Calçadas claras em lajes, juntas, faixa estreita de tijolos, meio-fio baixo claro/escuro, travessias brancas e rampas com marcação amarela. Todos os 72 objetos de via interna de veículos recebem passeios dos dois lados; entroncamentos são recortados para preservar as pistas. Há 22 travessias. A geometria usa metros, independentemente da resolução das texturas.
- Totens grafite, faixa lateral na cor do prédio, base escura e nome branco vertical. São placas físicas, visíveis sem ativar os rótulos flutuantes. A implantação atual encontra espaço para 25 totens e 25 acessos; alguns prédios sem fotografia recebem somente a linguagem geral de identificação.
- Cinza 01: caixilhos grafite, vidro em módulos, marquise, degraus e corrimãos. Prata 04: fachada clara com caixilhos prateados e banner vermelho/rosa com os dizeres da referência. Vermelho 05: cintas largas vermelhas, estrutura clara, cobertura triangular transparente e frase sobre a entrada. Rubi 06 permanece separado, em bordô.
- Amarelo 13: paredes amarelo-claro, faixas de vidro com moldura escura, escada de sete degraus e identificação vertical. Azul 19: brises verticais azuis, bandas creme, praça ampla na fachada nordeste, chafariz central e duas escadarias curvas ao redor dele que chegam ao patamar atrás da fonte. Entrada recuada sob marquise cinza/postes salmão. CTI 24: juntas de painéis metálicos e letreiro Tecnologia da Informação; locomotiva histórica preta/vermelha sobre pequeno trilho no jardim próximo à entrada.
- Passarela Vermelho–Rubi: ligação confirmada pelo usuário e pelo mapa, implantada no trecho de sobreposição das fachadas. Uma passagem envidraçada com faixas vermelhas superior/inferior e vigamento escuro, sem pilar na rua. Entradas opostas sob pequenas marquises transparentes triangulares. A ponte não teletransporta o jogador do chão para sua cobertura.
- MOVE: abrigos existentes redesenhados com marquise grafite, vidro, moldura castanha e marca verde/azul em duas faces voltadas à via. São posições aproximadas já calculadas perto dos prédios, sem levantamento dos pontos. Catracas: cinco portarias oficiais (06/07/08/09/10), uma direção de entrada e uma de saída em cada; gabinetes/leitores vermelhos, tripés metálicos e indicação de direção. A segunda boca de veículos de Bussocaba não duplica o conjunto pedestre.
- Placas físicas ficam fora das coberturas e têm um corredor de visão desde a rua sem árvores/copas sobrepostas. A implantação remove vegetação e carros que invadiriam os novos acessos, bases, abrigos e sinalização.
- Pavilhões Bem Estar, Fitness, Conviver e Saúde: vidro com montantes escuros, base e bordas em tom de madeira e cobertura verde. As portarias têm vigas claras, pilares vermelhos, marca textual à esquerda e nome preto à direita; Vila Yara usa o corte diagonal vermelho visto na foto.
- Árvores em intervalos de 11 metros, canteiros quadrados nos passeios, copas abertas de folhas, palmeiras com frondes curvas e grama curta. A seleção preserva prédios, água, quadras, portarias e travessias. O desenho da natureza segue a [referência documentada](nature-reference.md).

## Marcos levantados em campo (10/2026)

Quatro vídeos e duas fotos de quem trabalha no campus corrigiram pontos que as imagens aéreas não mostram. Nenhum quadro entra no jogo: só posições (em `scripts/build-campus.mjs`, feições `stairway`, `walkway`, `landmark` e `roadFix`) e a aparência reproduzida em geometria simples. O código fica em `src/campus/landmarks.js` (planta → relevo → malha), com uma peça por arquivo: `stairway.js`, `locomotive.js`, `prata-access.js` e o kit de geometria `landmark-kit.js`.

- **Escadaria da mata** (da Rua Três, anel do Azul, até o lado da Agência / Portaria 10): a copa das árvores esconde tudo no satélite, então o eixo vem da planta oficial de implantação — zigue-zague de cinco lances com a praça redonda dos dois bancos semicirculares. 103 espelhos de 17,8 cm (≈18 m de desnível), muretas cinza com corrimão de aço, faixas amarelas nos degraus, piso de alerta na cabeça de cada lance, muretas em dente nos lances de baixo, grelha de drenagem, touceira de bambu ao pé e passarela de grades verdes até a via da portaria. O relevo é cortado sob a escada (`terrain.gradeProfile`) e uma mata é plantada dos dois lados.
- **Locomotiva 801**: posição e rumo medidos na imagem aérea (frente para ESE, ao lado do CTI), recuada ao longo do próprio trilho só o necessário para o leito não invadir a calçada da via do mapa. Trilho de exposição de ~26 m sobre brita branca, tênder com o número, placa vermelha 801 na caixa de fumaça, farol, aros brancos, bielas e limpa-trilhos vermelhos, cruz “PARE OLHE ESCUTE / ESTRADA DE FERRO”, placa “LOCOMOTIVA — SÍMBOLO DO TRABALHO E DO PROGRESSO” e sebes. O emblema do tênder e o texto da segunda placa não são legíveis nas referências e ficaram sem dizeres.
- **Balança semienterrado**: dois andares para o estacionamento e laje bege plana rente à rua do Prata. Na ponta leste, o **beco** com escada (três lances, corrimão duplo) sobe do estacionamento entre o prédio e um bloco de arrimo cego com grade em cima; no topo, a faixa de pedestres com zebrado amarelo. Do lado do estacionamento: porta de vidro com marquise curva, faixa zebrada rente à grade verde.
- **Prata em encosta**: o andar zero fica na rua de trás (sul); a rua do Balança (norte) fica andares abaixo e dá no **-2**, ao pé da torre envidraçada: degraus marrom-avermelhados rente à fachada, mureta branca com grade, marquise cinza e hidrante. Nos **fundos do andar zero**: porta sob a marquise curva translúcida e, ao lado, a escada de espelhos coloridos (dizeres legíveis no vídeo; os demais degraus só com a cor), hidrante, totem “Prédio Prata”, placa de proibido estacionar e faixa elevada. O banner fica a ~2/3 da fachada a partir da ponta leste, sobre a entrada principal (aproximada: só há vista aérea dela). O eixo da rua entre os dois prédios foi deslocado 5 m para o norte (o traçado do OSM encostava no Prata e não deixava lugar para a calçada).

Limites conhecidos: a posição da porta dos fundos ao longo da fachada e os detalhes do lado do estacionamento do Balança são aproximados a partir dos quadros.

## Controle altimétrico e platôs (10/2026)

O SRTM é um modelo de **superfície**: perto dos prédios grandes e da mata ele fica de 3 a 25 m acima do chão. No jogo isso aparecia como o estacionamento do Balança em forma de morro (“barriga”), terra por cima da laje do Balança e o campo de futebol numa falsa depressão, 9 m abaixo da Portaria Bussocaba. A correção tem duas partes:

- **Pontos de controle** (`scripts/campus/controle-altimetrico.json`, 123 pontos): altitude do chão lida na malha 3D do Google Earth, no centro da vista, só em chão aberto (vias, pátios, quadras). De 197 leituras, 58 foram descartadas por caírem em copa de árvore, telhado ou sombra duvidosa (conferência pela miniatura e pela coerência de rampa ao longo da mesma via) e o restante foi deduplicado. Soma-se 1,6 m às leituras para casar com o SRTM no centro do campo (área aberta, onde o SRTM é confiável). `terrain.applyControlPoints` interpola a diferença (controle − relevo) entre os pontos vizinhos e some suavemente a ~115 m do último ponto; roda no gancho `correctTerrain`, antes de escavar a água.
- **Platôs** (feições `plateau` em `scripts/build-campus.mjs`): áreas que no local são planas recebem cota fixa — o estacionamento em frente ao Balança (734 m no Earth, a base do prédio) e a rua entre o Balança e o Prata (741 m, o nível da laje). Os nós das vias dentro de um platô ficam presos à cota (`gradeCorridors` com `pinned`); as vias vizinhas chegam por rampa de até 12%.

Resultado: campo, quadras de tênis, lago, Agência e Portaria 10 ficam na mesma baixada (731–732 m no Earth); o Balança mostra os dois andares para o estacionamento (onde fica o refeitório) e a laje, rente à rua de trás, é estacionamento — vagas, carros, mureta e entrada de veículos, sem gramado por cima. A rua norte do Prata fica 6 m abaixo da rua de trás (acesso do -2). O beco passou a ~7 m (43 degraus) e a escadaria da mata a ~22 m (121 degraus, com a passarela do pé no nível da calçada rente à Agência; o primeiro e o último lances foram alongados ~3 m para manter degraus normais).

Limites: as leituras têm resolução de 1 m e a malha do Earth tem ruído sob árvores; onde não há ponto válido (miolo arborizado entre o Azul e o CTI, ruas sob copa) vale o SRTM com a correção dos vizinhos. Não é levantamento topográfico.

## Área de convivência (10/2026)

Lago, quiosques, estátua, campo, pista, quadras, arquibancada, vestiários, clube e piscinas foram refeitos a partir de medidas em vistas de topo do Google Earth com grade de coordenadas (`scripts/campus/convivencia.json`); o código fica em `src/campus/leisure.js` (planta → relevo → malha) e troca as formas do OSM/planta dessa área.

- **Pista**: duas retas e duas curvas que passam POR FORA das quadras — as de tênis ficam dentro da curva norte e as três poliesportivas (futsal, basquete, futsal) no pátio de concreto dentro da curva sul. Antes era um oval curto em volta do campo, que cortava as quadras. Cinco raias.
- **Quadras**: tênis com piso vermelho, linhas, redes e alambrado com portão; poliesportivas com áreas vermelhas, traves, tabelas de basquete e bancos; quadra pequena cercada ao lado do lago (onde a planta trazia um prédio).
- **Lago**: contorno conferido, palmeiras na margem leste/sul, mata na margem noroeste, mureta curva na margem sul e dois aeradores. **Quiosques**: os dois redondos de telhado cônico (churrasqueira, mesa e bancos) entre o lago e a pista, com caminho de paver. **Estátua**: no gramado triangular entre a rua e a pista, local confirmado pelo usuário; a forma é genérica (pedestal e figura de bronze), porque o tema não aparece nas referências.
- **Arquibancada**: 20 fileiras na encosta leste, subindo do campo até a rua de trás, com corredores, mureta e um passeio alto de onde se vê o campo de cima. Ao pé, o terraço salmão com tenda branca, bancos, canteiro e o medalhão vermelho e branco no piso.
- **Vestiários** (bloco branco de três águas a oeste do campo), abrigos de reservas, **clube** de telhado palha junto à curva sul e **piscinas**: raia de 25 m com seis raias e blocos de partida entre duas meias-luas (a oeste com ilha), deck salmão, espreguiçadeiras, guarda-sóis e bar.

Limites: a ponta norte da arquibancada foi encurtada ~24 m porque o eixo da rua do OSM passa em linha reta por cima dela (no local a rua contorna); alturas, mobiliário e fachadas são aproximações das vistas aéreas.

## Portaria Bussocaba (10/2026)

Refeita pela vista aérea enviada pelo usuário e por medidas em vista de topo do Google Earth (`src/campus/portaria.js`, o mesmo módulo da [Portaria Wenceslau Brás](#portaria-wenceslau-brás-102026); dados na feição `landmark` de tipo `portaria`). É **uma** cobertura comprida — duas lajes em linha, 35 × 12 m, eixo a 57° — paralela à rua e encostada na Agência, e não duas marquises separadas:

- três pórticos vermelhos (viga sobre as lajes e pernas nas duas bordas), platibanda branca e a testeira “bradesco · Portaria Bussocaba” na laje sudoeste, voltada para a rua;
- sob a cobertura, da ponta sudoeste para a nordeste (conforme as fotos anotadas pelo usuário: contorno das vias em vermelho, entradas de pedestres em verde): prédio da recepção com o canteiro em meia-lua na frente; **passagem de pedestres** com catraca, alcançada por uma calçada que contorna o canteiro; pista de **entrada** (uma faixa); ilha da guarita; pista de **saída** (duas faixas, cancelas em toda a largura); e a outra **passagem de pedestres**, com duas catracas, ao lado da Agência, alcançada por uma calçada rente ao muro;
- em volta é tudo **asfalto, sem calçada no meio**, com as mesmas texturas das vias (`landmark-kit.js`: pisos `asphalt`, `asphalt-street`, `pavement` e `paint`, mapeados em metros do mundo) — o pátio da frente emenda na rua e o de dentro na rua interna sem mudança de tom. Sem o entorno 3D (padrão) a rua de fora é só pintura no relevo, de grão largo, e o pátio da frente usa o piso `asphalt-ground` para casar com ela; a cortina luminosa do limite do bairro é aberta no trecho das bocas (`world.boundaryOpenings`), porque tingia o asfalto do pátio visto da rua;
- **lado da rua** (vistas de topo a 30 m com a grade do jogo): canteiro em meia-lua na frente da recepção e a calçada em leque em volta dele, do passeio da rua até a passagem de pedestres; nariz em crescente da ilha da guarita, de guia branca; ilha da árvore entre as duas bocas (nariz redondo para a cobertura, base no meio-fio); **faixas de pedestres de ponta a ponta** nas duas bocas, atravessadas no meio-fio (do leque à ilha e da ilha à calçada da Agência); linhas de tachões; na ilha da árvore, abrigo com banco onde se espera o táxi e a vaga dos táxis rente a ela (informados pelo usuário; posição exata estimada); calçada rente à Agência com meio-fio bicolor; muro **reto** da ponta nordeste da cobertura até a rua; mastro da Agência nessa calçada;
- **lado de dentro**: pátio de asfalto único da cobertura até o leito da rua interna (as duas pistas não têm malha nem pintura: `road.hidden`); a calçada e a guia da rua interna são recortadas exatamente na borda do pátio (`world.sidewalkVoids`, polígonos convexos) e arrematadas por guias; nos fundos da recepção, calçada arredondada dos dois lados (curvas marcadas pelo usuário), da calçada da rua interna até a passagem de pedestres; caminhão dos bombeiros parado no gramado ao lado da ponta sudoeste (informado pelo usuário); calçada rente à Agência (covas de árvore, degraus) da passagem nordeste até a calçada da rua interna, onde também chega a passarela da escadaria da mata; **faixa de pedestres** dela até o meio-fio do outro lado da rua, com guia rebaixada; o pátio não tem balizadores (confirmado pelo usuário);
- **um nível só**: o platô `portaria-bussocaba` (731 m) cobre a cobertura, os dois pátios, o trecho da rua interna com a calçada do outro lado e a calçada rente à Agência, e a Agência assenta nele (`buildings` do platô). Antes o SRTM subia 1,4 m sob as copas a leste e a rua ficava num aterro acima do pátio; a Agência ficava 75 cm abaixo e entortava a calçada;
- o muro do campus encosta nas duas pontas da cobertura (`C.wallCutouts` tira o pátio da frente da região murada; `C.wallOpenings` abre os vãos sob a cobertura; `C.sealLines` fecha o perímetro na verificação); os eixos das duas pistas são medidos no sistema da cobertura (`eixoEntrada`, `eixoSaida`) entre os nós de ligação do OSM.

Regra do módulo: toda calçada termina noutra calçada, numa faixa de pedestres ou numa guia; os testes percorrem os dois caminhos de pedestres e conferem níveis, pontas e faixas.

Correção de leitura: o “bloco dos fundos de telhado escuro” da recepção, modelado numa versão anterior, era a **sombra da cobertura** na vista de topo — foi removido.

### Chegada e esquina de dentro (12/2026)

O ponto onde os jogadores nascem, refeito pelo Street View (jul/2017 a fev/2024), por vistas de topo do Google Earth (mai/2024) e por vídeos públicos do campus. Tudo serviu **só de comparação**: nenhuma imagem está no repositório. As medidas ficam na feição `landmark` da portaria (`scripts/build-campus.mjs`).

- **Portaria** (`portaria.js`): duas lajes retas de altura constante (`lajesRetas`), a da direita mais alta e a da esquerda passando por baixo dela, pórticos a 8,6 m, testeira plana e retangular (`testeiraReta`), recepção e guarita brancas com vidros, portões recolhidos, ilha com duas árvores e abrigo de táxi. O cinza sob a testeira nas fotos é o forro visto de baixo, não a frente: a medida cruza fotos de dois pontos da rua. A rua tem 14,6 m (`ruaReal`) e abre para o lado do ribeirão a sudoeste (`ruaDesvio`).
- **Rua** (`chegada.js`): passeio de concreto com faixa de tijolo, motos, quiosque vermelho, muro branco recuado, linhas vermelhas da faixa exclusiva, defensa metálica, gramado, Ribeirão Bussocaba em canal de concreto com vigas e as duas torres da outra margem. A frente da Agência fica fora do muro, com o painel azul, o vermelho e os letreiros.
- **Esquina** (`esquina.js`): largo bege, canteiro com o totem, gramado estreito com árvores de copa alta, grade verde sobre mureta branca na curva da pista (com passagem) e a ladeira com sub-bosque fechado. A rua interna passa pelo eixo medido (`nosInternos`).
- **Totem de tela** (`painel-led.js`): no meio do gramado, sem nada perto; o ponto exato é aproximado. Desenho das fotos públicas do fabricante (tela em pé num poste só, relógio redondo e arco); medidas estimadas pelo módulo de 1,28 × 1,92 m. As propagandas são desenhos próprios, só com o nome.
- **Banca** (`chegada.js`): paralela à guia, com 2,5 m de passeio livre na frente toda e o muro contornando por trás.
- **Vias** (`vias.js`): curvas suaves pelos nós do OSM no lado da chegada e cantos arredondados em todos os encontros internos.
- **Estimado:** nenhuma foto pública mostra a esquina do meio da rua. O lugar do totem vem da sombra dele na vista de topo; o texto e a altura seguem os outros totens do campus.

Ainda diferente do local: a rua interna tem 4,5 m no jogo (cerca de 9 m no local), então a faixa de pedestres de dentro tem ~10 m em vez de ~17 m; as faixas das bocas ficam atravessadas no meio-fio da rua do jogo (o eixo do OSM não coincide com o leito real em ±1 m); a ilha da árvore tem a ponta do lado da rua escondida pela copa nas imagens (contorno estimado); e o fechamento do lado da Agência é um muro (no local a Agência tem frente aberta para a rua, com rampa rente à fachada).

## Portaria Wenceslau Brás (10/2026)

Refeita pelas fotos de rua e pelas vistas 3D do Google Earth enviadas pelo usuário, no mesmo módulo de Bussocaba (`src/campus/portaria.js`; dados na feição `landmark` de tipo `portaria`, `id: wenceslau`). Antes era só um retângulo de prédio medido no satélite com a marquise genérica de `campus.js`; agora é a cobertura levantada — **uma** laje de 23 × 11 m, eixo a 75°, paralela à Rua Venceslau Brás:

- **uma laje só** (Bussocaba tem duas em linha), platibanda branca e a testeira “bradesco · Portaria Wenceslau Brás” voltada para a rua, com a faixa vermelha ocupando os 40% do lado da recepção;
- **dois pórticos vermelhos inteiros**, um em cada ponta: as duas pernas sobem do chão rente às bordas da laje, abrindo-se para fora, e uma viga as une por cima dela (não são lâminas soltas sobre o telhado). Ficam fora do leito das faixas; no meio da boca o balanço da laje se apoia em quatro **colunas brancas esguias**, sempre nas divisórias entre faixas. Ao lado da recepção fica o **pilar-letreiro vermelho**, que sobe do chão e passa a laje;
- sob a cobertura, da ponta **oeste** para a leste: prédio da recepção (vitrine envidraçada para a rua, platibanda vermelha), **passagem de pedestres** com catraca, cabine do vigilante com extintor e a **boca dos carros**;
- **pista única com TRÊS faixas** (`pistaUnica`): ao contrário de Bussocaba, os dois sentidos passam numa faixa de rolamento só, sem ilha de guarita. De oeste para leste: **uma saída e duas entradas**, uma cancela em cada. Entre a saída e a primeira entrada vão os **cones laranja** (e os balizadores vermelhos e brancos, já no pátio); entre as duas entradas, um **portão de correr branco** recolhido ao longo da divisória; na borda leste da boca, o outro portão. O muro do campus ganha **um** vão só, dos pedestres até a ponta leste. (A saída fica a oeste porque a Rua Venceslau Brás é de mão única para oeste: quem sai entra à direita nela.)
- **pintura de solo**: “REDUZA” e, mais perto das cancelas, “PARE” nas duas faixas de entrada, setas finas de sentido nas três faixas, linha branca nas divisórias e a faixa de pedestres de ponta a ponta da boca, atravessada no meio-fio da rua. As legendas ficam **em pé para quem dirige** — leem-se da esquerda para a direita atravessando a faixa, esticadas no sentido da marcha — e saem de um atlas só (`pista-texto`); as setas são polígonos no piso `paint`, sem textura própria;
- **lado da rua**: a **calçada do caminho de pedestres** vai do passeio da rua até a cobertura, com guarda-corpo tubular dos dois lados e sem nada atravessada nela (nem portão, nem cerca); cerca branca de barras com sebe nas duas bordas do pátio, palmeiras no canteiro ao lado da recepção, o **muro branco de arrimo** da encosta oeste (com corrimão no topo) e o **totem vermelho da marca** na frente dele. O painel do totem fica **de lado, paralelo à pista** (não de frente para o pátio): quem sobe a Rua Venceslau Brás, que é de mão única, o vê de frente, como no Street View. O símbolo é a copa em fita larga, aberta embaixo à esquerda, sobre os dois montantes do tronco — desenho simplificado em canvas, não a arte original;
- **vigilante de plantão** na divisória entre as duas faixas de entrada, de braços cruzados e de frente para quem chega: figura fixa de peças lisas nas proporções dos personagens (1,75 m), com uniforme escuro e boné. É cenário, sem IA nem animação — não usa o modelo nem o rig de `sato.glb`;
- **estacionamento logo depois da boca** (vista de topo do Google Earth): o lote a leste acompanha a Rua Venceslau Brás e é **dividido em dois** — o da frente, entre o gramado e a via interna, e o de trás, do outro lado dela. A divisão é o que faz as vagas chegarem perto da rua: as vagas nascem ao lado de corredores, e o lote da frente, sem nenhuma via dentro, ganha o corredor sintético de `campus.js` com uma fileira de cada lado. Entre o muro do campus e as vagas corre um **gramado** com a fileira de palmeiras (`palmsOffset` negativo: a fileira fica fora do lote). O retângulo em lat/lon de antes ficava torto em relação à rua, atravessava o leito dela e, sem a divisão, deixava um lençol de asfalto vazio ao longo de toda a calçada;
- **limite do terreno**: a oeste da portaria o quarteirão do campus recua para os lotes das casas da encosta (vértices do OSM). A cobertura encosta nesse limite: a recepção fica logo a leste dele, como nas fotos. O eixo de 2 nós do OSM (`way/826235184`) é um traçado grosseiro que encosta na borda oeste da boca; `eixoEntrada` o leva ao meio dela, sem mexer nos dois nós de ligação;
- **um nível só**: o platô `portaria-wenceslau` aplaina a cobertura, a boca e o pátio até a via interna do estacionamento. Aqui **não** há leitura de altitude do Google Earth — a cota (737,1 m) é a do próprio relevo corrigido no eixo da pista, sob a laje; o platô só tira a rampa de 1,9 m que o SRTM deixava ao longo da laje. No local a plataforma é escavada na encosta oeste, contida pelo muro branco da foto; o apoio entre o meio-fio da rua (≈738 m) e o pátio fica na banda de transição.

Ainda diferente do local: a largura da boca (12 m de faixa de rolamento em 13,9 m de vão), a largura das três faixas e o comprimento da laje são estimativas das fotos — não há levantamento; e o desenho do símbolo no totem é uma simplificação.

## Portaria de pedestres da Bussocaba (06) (10/2026)

`src/campus/portaria-pedestres.js`; dados no marco `portaria-pedestres`. Medida em vista de topo do Google Earth (30 m, com a grade do jogo) e no Street View de jun/2023 indicado pelo usuário; o interior segue a descrição dele:

- na rua: muro de concreto com um portal branco e portão de correr cinza; atrás, cobertura branca alta (~11 × 5,4 m) sobre pilares finos, faixa de vidro acima do muro e pórtico vermelho na ponta oeste;
- percurso: entra-se pelo portal, vira-se à **direita** e sobe-se uma **escada de ponta a ponta** (6 espelhos; o estacionamento fica ~1 m acima da calçada no Earth); no topo, as **três catracas**; em frente a elas, a **guarita** do guarda; depois das catracas vira-se à **esquerda** e sai-se para o campus pela faixa de pedestres;
- o relevo é rebaixado na calçada da rua e sob o saguão (`terrain.gradeProfile`); a calçada da via interna é recortada na planta da portaria (`world.sidewalkVoids`) e os fundos do saguão são muro de arrimo com vidro.

Diferente do local: o muro do jogo passa ~1,7 m mais perto da rua, então a portaria foi deslocada junto; atrás dela o jogo tem vias de serviço com calçadas onde no local é o pátio do estacionamento (a faixa zebrada real atravessa o pátio até o Balança); o interior além do percurso descrito é aproximado.

## Portaria de pedestres Goiabinha (07) (10/2026)

`src/campus/portaria-goiabinha.js`; dados no marco `portaria-goiabinha`. A fachada vem do Street View enviado pelo usuário; a vista 3D do Earth e o relato dele definem o interior:

- na Av. Martin Luther King: muro com um portal branco revestido em placas (porta de 1,5 m, placa com o nome, arandela preta) sob uma testeira branca comprida (~9 m) apoiada no muro; a guarita do vigilante fica na ponta oeste, com o fundo vermelho;
- percurso: entra-se pela porta, passa-se por uma das **duas catracas** de cartão (no nível da calçada) e vira-se à direita. Uma **rampa** ao longo do muro **desce para o leste** (7,3%, 38 cm) até um patamar na calçada da via interna. Entre a rampa e o muro fica o **canteiro alto** da cerca viva, no nível da rua, contido por um arrimo branco;
- no jogo o muro passava ~5 m para dentro, rente à via interna; no trecho da portaria ele vai até a borda da calçada da avenida (`C.wallFills`) e volta ao traçado antigo em diagonal nas pontas. A base dele acompanha a calçada da avenida (`C.wallLevel`);
- o lado de dentro fica abaixo da avenida. Um **platô tardio** (`late: true` em `C.plateaus`, ver `gradeCampusTerrain`) prende a via interna junto ao pé da rampa no nível do patamar depois da terraplenagem. O perfil das vias até 70 m dali se ajusta (até 12%), e os nós mais longe ficam presos ao perfil de antes. O relevo não é refeito: o marco o rebaixa só por baixo das vias rebaixadas, da portaria e da rampa (`gradeGoiabinha`). Assim a avenida e o entorno continuam como estavam;
- a malha do relevo (~6 m) faz a beira da avenida ceder em frente à portaria. Ali a faixa junto ao meio-fio é recapeada no nível de antes, sem cobrir a faixa amarela. A calçada da avenida no trecho é refeita, com guia, em cima do relevo.

Diferente do local: o desnível real entre a avenida e o pátio não foi medido (não há ponto de controle na avenida em frente). A queda da rampa é a mínima para "descer", e a via interna fica até ~1,5 m abaixo do perfil antigo entre a portaria e ~50 m a leste (ainda 0,6 m ali). A largura do canteiro varia com a curva da avenida; o interior da guarita é aproximado.

## Estacionamento do Balança (10/2026)

`src/campus/estacionamento.js`; dados no marco `estacionamento`. No OSM os corredores do estacionamento são vias de serviço, e o jogo as desenhava como ruas com calçada; no local é **um pátio de asfalto único**. Medido numa vista de topo do Google Earth a 170 m (dobro da resolução), girada para o sistema do pátio (u ao longo da fachada do Balança, v da fachada para o muro) com grade de 1 m:

- as vias do OSM por dentro do pátio são retiradas do mundo (`fitLot`); o asfalto usa a textura das vias internas e emenda nas ruas que chegam; o platô vai até o muro e até a portaria de pedestres;
- fileiras: A em diagonal (45°) junto à pista da fachada e B reta, de costas para ela (amarelas); C e D retas, brancas, com o quadrado do símbolo na entrada da vaga; E em diagonal (60°) junto ao muro, com o losango; mais C2, F, G e H na metade leste; carros só nas vagas;
- faixas zebradas da ponta leste do Balança até a portaria de pedestres 06 (que agora sai direto no pátio); árvores em canteiros entre as vagas; pátio de equipamentos murado na ponta oeste;
- **Balança**: planta trocada por um retângulo medido (fachada reta de 126,5 m; a planta oficial vinha serrilhada), com a calçada reta rente à fachada e a marquise da entrada.

Correções do usuário (2ª rodada):

- a **rua rente ao muro** (via do OSM `way/965541335`) é rua de verdade e continua inteira: vem da bifurcação da Portaria Bussocaba, passa atrás da portaria de pedestres, segue ao longo do muro e contorna a ponta oeste até sair atrás do Balança (`vias` do marco; sem calçada ao longo do pátio);
- a **escada do beco** fica como era (2,6 m); só o muro a leste dela é fino (30 cm), e o espaço ganho é pátio, com vagas logo ao lado;
- ponta leste: ao sul da faixa zebrada o pátio continua **livre e plano** (sem grade) até o **muro do fundo**, na mesma profundidade da casa de máquinas, com vagas junto à faixa e junto ao muro; **casa de máquinas** (galpão envidraçado e duas torres de resfriamento) e, do lado leste dela, o caminho com a **escadinha** que sobe para a rua de cima (~2,3 m, degraus acompanhando o talude);
- **uma faixa zebrada só**, contínua, da calçada do Balança até a travessia da portaria de pedestres (a faixa antiga de `prata-access.js` deixou de ser desenhada: ficava por cima da nova);
- relevo: platô estendido até a casa de máquinas e o pé do beco; o muro do fundo tem o terreno de cima por trás (aterro), e nenhum muro é criado automaticamente nas bordas — um deles fechava a entrada da escada do beco (altitudes do Earth: pátio 734 m, rua de cima 737 m).

Canto leste refeito (3ª rodada), medido em dez vistas de topo do Earth a 30 m com grade de 1 m (`tools/lotgrid2.mjs`) e conferido contra a captura do usuário na mesma orientação:

- o pátio entre o muro da escada do beco e a casa de máquinas vai até um **muro de arrimo enviesado** (de v = -13,4 junto à escada a -6,9 junto às máquinas); atrás dele fica o passeio da rua do Prata, ~7 m acima (terraço);
- **duas faixas zebradas**: da portaria de pedestres até a quina nordeste da casa de máquinas (3 m de largura), e dali pela frente das máquinas até a calçada do Balança (1,9 m); guia clara no lado sul desta, de onde saem 7 vagas; 2 vagas junto às máquinas; caixa amarela; passeio rente ao muro da escada;
- zebrado em diagonal atrás da casa de máquinas, no nível de cima, e a escadinha do lado leste dela até ali;
- a escada do beco não foi alterada (2,6 m, 43 espelhos).

Não refeito: o encontro das ruas de cima (continua em “X”, como no OSM), as vagas a leste da casa de máquinas, a cobertura de vidro rente ao muro do fundo, e a posição da portaria de pedestres (o muro do jogo passa ~9 m ao norte do muro real nessa ponta, então sobra pátio entre a portaria e as vagas).

Limites: o pictograma das vagas brancas não é legível nas imagens (o jogo pinta um traço neutro); as fileiras C2, F, G e H e as árvores foram lidas sob sombra e são aproximadas; o lado sul do Balança ficou onde estava (a rua de trás foi deslocada antes); as vistas do Earth a 60–120 m saíram fora de escala nesta área e não foram usadas para medir.

## Vagas e carros dos estacionamentos

Cada lote (`kind: 'parking'`) ganha vagas ao longo de **corredores**: as vias internas que passam por dentro dele ou, quando não há nenhuma, corredores sintéticos. Dois defeitos desse gerador apareceram ao refazer o lote da Portaria Wenceslau Brás e foram corrigidos — valem para o campus inteiro:

- **corredores sintéticos descentrados**: o primeiro saía a 7,6 m de uma das bordas, mas do eixo do corredor até a borda externa da vaga vão 7,9 m (meia largura do corredor + comprimento do carro + folga). A fileira de fora caía 30 cm para fora do lote e era descartada inteira. E qual borda servia de origem dependia do sentido da aresta mais longa do polígono, então a fileira perdida mudava de lado conforme o desenho. Agora os corredores são **centrados** no lote e as duas fileiras de cada um cabem sempre;
- **fileira de palmeiras na aresta errada**: `palms: 'sul'` escolhia a aresta de maior z médio. Num lote comprido e enviesado em relação ao norte, a ponta curta de oeste ganhava da fachada sul inteira, porque a outra ponta do lote fica mais ao norte. Agora a escolha pesa o quanto a normal da aresta aponta para o sul **pelo comprimento dela**, e `palmsOffset` permite jogar a fileira para fora do lote (no gramado da frente).

## Relevo e navegação

O SRTM original continua intacto no arquivo de dados; antes de qualquer terraplenagem ele é corrigido pelos pontos de controle descritos acima. Campo/pista/arquibancada são nivelados antes das vias. Prédios recebem cotas fixas, plataformas de construção e bases de contenção, incluindo amostras do interior da planta. As cotas próximas da entrada do Azul são vinculadas à rua para impedir uma praça suspensa. A seção transversal das ruas/passeios é horizontal e a rampa longitudinal é limitada a 12%; todas as vias internas de veículos têm duas mãos e faixa central amarela, inclusive ruas sem nome. Os perfis das vias não são recalculados a partir do aterro dos prédios.

O limite antigo de 0,9 m de corte/aterro foi substituído por plataformas locais completas: aquele limite deixava ruas tombadas e edifícios parcialmente enterrados. A correção pode chegar a cerca de 19 m na transição do conjunto esportivo para uma encosta imprecisa do SRTM e cerca de 8 m junto ao Azul. São intervenções locais com transição suave, não um levantamento topográfico nem alteração global do relevo. Lago, piscinas e plataforma esportiva têm prioridade de preservação. O campo está plano; um vértice no canto externo oeste da pista compartilha a malha com a margem preservada do lago e ainda tem até 61 cm de variação.

As consultas do jogador usam os mesmos triângulos de asfalto, calçadas, plataformas, patamares, degraus e rampas que são desenhados. Bases têm acessos laterais curtos com corrimãos onde há espaço e desnível apropriados junto às vias/estacionamentos. As escadas curvas do Azul têm espelhos de até 17 cm. Apoios e colisões dos prédios continuam sob responsabilidade do construtor existente. A alteração não abre interiores.

## Prédios modelados no Blender (12/2026)

36 modelos trocam os blocos extrudados da planta por volumes medidos em 24 vistas 3D do Google Earth (05/2024), com a câmera do jogo na mesma posição, rumo e abertura para conferir. As imagens serviram só de referência; nenhuma entra no jogo nem no repositório.

- `scripts/blender/predios.py` descreve cada prédio (planta em metros do jogo, altitudes do Earth, janelas, faixas, cobertura); `malha.py` traz as peças e assa a oclusão nas cores dos vértices; `gerar.py` grava `public/models/campus/predios.glb.gz` (1,4 MB) e `scripts/campus/modelos.json` (contornos e topos). Para mudar um prédio: `python3 -m pip install bpy`, `python3 scripts/blender/gerar.py` (uns 12 s, sem abrir o Blender; `--blend arquivo.blend` salva a cena) e `npm run campus`.
- A malha é só visual. Colisão, servidor, entradas, placas e relevo saem dos `solidos` e da planta no geojson. Sem o arquivo de malhas, o jogo volta ao construtor antigo (`src/campus/models.js`).
- Letreiros têm só o nome, sem logotipo (`SIGNS`, em `models.js`).
- **Mata** (`src/campus/canopy.js`): fica 72% das copas mapeadas (55% no Low), cada uma cresce até encostar nas vizinhas, com tronco alto para andar e enxergar por baixo. O largo em frente ao Azul fica aberto.
- **Vizinhança leve** (`src/map/backdrop.js`): com o entorno desabilitado, casas em instâncias ocupam as quadras até 170/280/420 m da divisa (Low/Med/High). Seguem as ruas reais, mas são inventadas.
- **Mudaram de lugar**, pela triangulação de duas vistas: Coluna, antena parabólica, silos, heliponto do Hangar e os pátios ao sul da Coluna. Saíram três prédios da planta que não aparecem no Earth (`b53`, `b56`, `b61`) e entrou o galpão ao sul da Fundação Unid. I.

Limites: fachadas escondidas pela mata (térreo do Amarelo, fundos do CGE e do Saúde, lado sul do Marfim) são estimadas. O banner do Prata ficou onde o levantamento em campo o colocou, a 2/3 da fachada; no Earth de 05/2024 ele aparece no meio.

## Sobreposição de superfícies

Muros usam um único sólido com quinas contínuas e tampa compartilhada, em vez de caixas de cobertura que se cruzam. Trechos OSM substituídos por esse muro são removidos por segmento; os trechos independentes são preservados. Calçadas são recortadas nos encontros; pintura recebe separação de altura e deslocamento de profundidade. Letreiros dos dois lados de um totem ficam separados pela espessura do suporte.

## Verificação

`npm test` verifica relevo/malha, proteção da margem, seção de via plana, limite de rampa longitudinal, eixo de rua sem nome, plataformas/escadas, ligação entre fachadas opostas, formatos retificados, suporte físico dos pisos, catracas/MOVE/locomotiva, controle altimétrico e platôs (resíduo nos pontos, campo/portaria/lago no mesmo nível, estacionamento do Balança plano, laje rente à rua), convivência (pista por fora das quadras, quadras planas, arquibancada andável até o passeio alto, nada sobre vias), marcos de campo (corte do relevo sob escadas, percursos andáveis da escadaria, do beco e das entradas do Prata, guarda-corpos contínuos, posição da locomotiva), muros, natureza e disparos/impactos/pools de tinta. `npm run build` gera a versão de produção.

Em desenvolvimento, `/?inspect=azul`, `amarelo`, `cinza`, `prata`, `vermelho`, `rubi`, `cti`, `conviver`, `campo`, `lago`, `passarela`, `move`, `trem`, `portaria`, `bussocaba`, `wenceslau`, `goiabinha` (e `goiabinha-rampa`, `goiabinha-alto`), `escadaria`, `beco`, `menos2`, `terreo`, `convivencia`, `piscina`, `quadras`, `lago2` ou `tinta` escolhe uma câmera de inspeção. O elemento oculto `#scene-inspection` fornece dados da cena real e falhas de shaders; `#paintball-inspection` registra disparos/cores no modo tinta. Esse módulo não entra na compilação de produção. O jogo normal continua em `/`.

As dimensões de marquises, escadas, mobiliário e jardins são aproximações baseadas nas fotos, sem levantamento métrico. O usuário confirmou as extremidades da passarela e o desenho da escadaria do Azul. Números e localização dos prédios são os da base anterior; a forma dos três envelopes retos foi corrigida conforme a referência.

## Pistolinha de tinta

Modelo simples preso à câmera, com bolinhas coloridas e manchas nas superfícies. Clique para disparar (no modo arrastar, somente clique sem arrasto); `V` alterna a cor. A cor também pode ser escolhida no menu inicial ou pelo botão do HUD. No celular, o botão de disparo não interfere nos gestos de olhar/voar. Paleta: Cinza, Prata, Vermelho, Rubi, Amarelo, Azul, Marfim, Verde e Marrom. Limites de 16 bolinhas e 96 marcas, reutilizadas; colisão por segmento evita atravessar paredes finas, folhas/grama/água são excluídas antes do raycast. A tinta é visual e fica somente na sessão local, sem persistência ou dano.

## Muros, ruas de fora, portaria Vila Yara e entradas (12/2026)

Rodada feita com imagens ao nível do chão: Street View (fev/2024) nas cinco portarias e fotos públicas do Google Maps tiradas dentro da matriz. As imagens serviram **só de comparação**; nenhuma está no repositório.

- **Portaria Vila Yara** (`src/campus/portaria-vila-yara.js`, feição `portaria-vila-yara`): refeita por triangulação das vistas da rua. Testeira de 20 m, dois pórticos, recepção branca na esquina, guarita, ilhas, portões e faixa de pedestres.
- **Muro do campus** (`src/campus/wall.js`): chapisco marrom com cerca viva por cima; branco perto das portarias.
- **Ruas que encostam no muro** (`src/map/surroundings.js`, `src/map/roads.js`, `src/campus/postes.js`): agora com pista, calçada, guia, postes e fiação. O brilho dourado da divisa ficou bem mais fraco (`src/map/props.js`), porque cobria o muro.
- **CTI** (`src/campus/entradas.js` e `cti()` em `predios.py`): posição e rumo da foto 360 calculados por mínimos quadrados (184,8; −80,2). Marquise em asa, anel baixo do tambor, letreiro só com o nome, via de bloquete com borda de tijolo, jardim e balizadores.
- **Museu**: tijolo vermelho, porta em arco, patamar, busto e canhões. O terreno em frente subiu cerca de 4 m, até o nível da rua.
- **Vermelho**: venezianas no térreo, letreiro só com a frase e marquise de treliça de 16 m. A passarela foi para onde a vista de topo e a foto de nov/2025 mostram; a porta fica ao lado dela.
- **Azul, Verde e arquibancada**: térreo com pilares e marquise curva; portal vermelho; corrimãos e blocos escuros nos corredores.

- **Cinza, Marrom, UniBrad, Marfim e Amarelo**: fachadas da entrada refeitas por fotos de fev/2024 a nov/2026; as marquises ficam em `ENTRY_STYLE` (`src/campus/details.js`).
- **Entradas na encosta** (Cinza, Verde, Marrom e UniBrad): a porta ficava de 1 a 5 m abaixo da rua, no fundo de uma vala aberta pelo platô do prédio. `gradeLandmarks` agora leva o passeio da frente ao nível da rua.

Aproximado, sem foto que confirme: posição da vela e da imagem do Prédio Cristo. A locomotiva segue preta, nº 801 (levantamento da equipe); a foto pública de 2019 mostra azul-claro. A porta da Goiabinha aparece fechada no Street View e fica aberta no jogo, para dar passagem.
