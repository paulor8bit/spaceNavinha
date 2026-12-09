# Space Navinha

Shoot 'em up **roguelike** espacial feito em HTML5 Canvas puro (sem bibliotecas). Roda no navegador do PC e do celular.

Site: https://spacenavinha.surge.sh/

![Menu](docs/screenshots/menu.jpg)

| | |
|---|---|
| ![Jogo com cartas](docs/screenshots/jogo.jpg) | ![Apresentação do chefe](docs/screenshots/chefe_intro.jpg) |
| ![Chefe](docs/screenshots/chefe.jpg) | ![Mapa Horizonte de Eventos](docs/screenshots/mapa_abismo.jpg) |
| ![Escolha de rota](docs/screenshots/rota.jpg) | ![Coleção de cartas](docs/screenshots/cartas.jpg) |

## Como jogar

| | Computador | Celular |
|---|---|---|
| Mover | WASD / setas (Shift = modo precisão) | Arraste o dedo em qualquer lugar |
| Atirar | Automático (ou Espaço, se desligado) | Automático |
| Cartas de poder | 1, 2, 3 (ou J, K, L) | Toque nas cartas embaixo |
| Tiro carregado | segure C ou o botão direito do mouse e solte | segure o botão CARGA |
| Trocar arma (reserva) | R | botão ⇄ |
| Pausar | Esc / P / Enter | Botão no canto superior direito |

O menu inicial segue o estilo dos jogos de console: tela de título ("pressione qualquer tecla"), lista vertical à esquerda (Jogar, Hangar, Naves, Cartas, Opções, Como jogar) e a nave em destaque. Em **Opções** ficam modo 2D/3D, sensibilidade 3D, tiro automático, som, música, tremor de tela, números de dano e tela cheia.

## O loop roguelike

- Cada corrida atravessa **setores**: 4 ondas geradas aleatoriamente e um **chefe**.
- Ao fim de cada onda você escolhe **1 de 3 recompensas**: aprimoramentos (comum, raro ou épico) ou novas **cartas** para o deck. Aprimoramentos: multitiro, perfurante, mísseis teleguiados, drone orbital, munição explosiva, arco voltaico, escudo regenerativo e mais. O escudo tem **uma carga só** e não acumula: segura um golpe e precisa ser reativado (carta, item ou regeneração). Os aprimoramentos acumulam e formam builds diferentes a cada partida.
- Inimigos **elite** (blindado, veloz, furioso, volátil) aparecem cada vez mais conforme os setores avançam.
- Combos multiplicam a pontuação; passar raspando por balas dá energia.
- No modo 2D, todo inimigo que **escapa** pela esquerda da tela tira 1 de vida (o escudo absorve).

### Mapas

Depois de cada chefe abre o **mapa do universo**: uma galáxia com sistemas estelares ligados por rotas, e você escolhe para onde viajar. Sistemas marcados como ricos dão +30% de sucata. Além dos sistemas de combate, o mapa tem paradas sem luta:

- **Lojas espaciais**: gaste a sucata da corrida em **armas de tiro automático** novas, cartas, um aprimoramento, reparo, escudo ou para remover uma carta do deck. O que sobrar continua indo para o Hangar no fim.
- **Nebulosas de descanso**: descansar (+3 de vida e escudo), treinar (+1 nível num aprimoramento que você já tem) ou revisar o deck (remove uma carta de graça).
- **Fortalezas de elite (!)**: um **minichefe** opcional (um chefe de outro mapa, com menos vida) que dá um aprimoramento raro sem avançar o setor. Aparecem a partir do setor 2.
- **Eventos (?)**: nave à deriva, mercador encapuzado, cassino pirata, estação médica, fenda temporal, arsenal abandonado, pedido de socorro e nebulosa de energia. Cada um tem escolhas com risco e recompensa.

Armas automáticas (trocam o tiro principal, no 2D e no 3D):

| Arma | Estilo |
|---|---|
| Blaster | padrão, tiro reto e equilibrado |
| Metralhadora Vulcan | muito rápida, tiros fracos que espalham |
| Espalhador | leque de 5 tiros de curto alcance |
| Canhão Trilho | lento, tiro enorme que atravessa várias naves |
| Agulhas Teleguiadas | tiros que fazem curva até o inimigo |
| Canhão de Onda | tiros ondulantes que cobrem mais área |

Ao comprar uma arma, a atual vira **arma reserva** (se ainda não tiver uma); troque entre as duas com R. O **tiro carregado** junta energia enquanto você segura o botão e solta um projétil enorme que atravessa tudo; quanto mais tempo carregando, mais dano.

### Sinergias

Certas combinações de aprimoramentos (e cartas) ativam uma **sinergia** com bônus extra. As telas de recompensa e a loja mostram quando um item completa uma sinergia, e a pausa lista as ativas.

| Sinergia | Combinação | Efeito |
|---|---|---|
| Mísseis de Fragmentação | mísseis + munição explosiva | mísseis estouram em 6 estilhaços |
| Drone-Raio | drone + arco voltaico | tiros do drone sempre dão choque em cadeia |
| Tiro Fatal | crítico + munição explosiva | acertos críticos explodem |
| Laser Supremo | perfurante + carta Canhão Laser | laser dura mais, é mais largo e mais forte |
| Fortaleza | escudo regenerativo + vida | escudo volta 2× mais rápido e, ao quebrar, apaga as balas próximas |
| Barragem | multitiro + cadência | +1 tiro e mais cadência |
| Olho de Falcão | crítico + velocidade dos tiros | mais chance e dano de crítico |
| Escolta | drone + tiro traseiro | +1 drone |
| Toque de Midas | ganância + ímã | +30% de sucata e ímã maior |
| Reator Tático | energia + mão | +2 de energia máxima e recarga mais rápida |

Os fundos espaciais (nebulosas, estrelas, galáxias) são pintados proceduralmente pelo código (`src/game/spaceart.js`). Cada um tem visual, perigo, chefe e bônus de sucata próprios:

| Mapa | Perigo | Chefe |
|---|---|---|
| Nebulosa Azul | — | Dreadnought X-1 |
| Cinturão Carmesim | asteroides | Colmeia Rubra |
| Coroa Solar | erupções solares | O Vigia |
| Campo Minado Esmeralda | minas | Devorador |
| Horizonte de Eventos | buraco negro | Rainha do Abismo |
| Tempestade Iônica | raios iônicos | Titã Iônico |

### Chefes

Cada chefe chega com uma **apresentação** (nome, título e habilidade) e tem uma **habilidade única**: escudo de orbes giratórios, enxame infinito, olhar que varre a tela, gravidade que suga a nave, ilusões com teletransporte e raios que caem do céu.

### Cartas e deck

O tiro normal continua automático. Além dele, você tem uma **mão de 3 cartas** compradas do seu deck. Usar uma carta gasta **energia**, que recarrega com o tempo, abates e raspões; a carta vai para o descarte e outra é comprada. São 14 cartas: Pulso EMP, Salva de Mísseis, Bomba de Plasma, Escudo Instantâneo, Sobrecarga, Nova, Nanorreparo, Tempestade Voltaica, Ataque Orbital, Canhão Laser, Lâminas Orbitais, Dobra Temporal, Torreta e Singularidade. Cada nave começa com um deck diferente. Toda carta tem uma ilustração própria em pixel art, gerada pelo código (`src/data/cardart.js`). A mão fica no canto inferior direito e fica transparente quando algo passa por trás dela.

## Modo 3D (experimental)

Ative em **Opções → MODO: 3D (EXPERIMENTAL)** (o padrão é 2D). No 3D a nave voa livre em 360° pelo espaço, num combate em estilo simulador espacial: as naves e chefes viram modelos voxel gerados a partir da pixel art, com radar, marcadores de alvo e todos os chefes, mapas, perigos e cartas adaptados. Não existe a regra de inimigo que escapa.

| | Computador | Celular |
|---|---|---|
| Pilotar | mouse ou WASD / setas | joystick (arraste o dedo) |
| Inclinar | Q / E | — |
| Turbo | Shift | botão TURBO |
| Cartas | 1, 2, 3 (ou J, K, L) | toque nas cartas |
| Mapa 3D do setor | M | toque no radar |

O **mapa 3D do setor** pausa o jogo e mostra em holograma a sua nave, os inimigos (com hastes que indicam a altura), o chefe, asteroides, minas, buraco negro, direção do sol e o limite da zona de combate. Arraste para girar, use a roda/pinça ou +/− para zoom e troque o centro entre a nave e a zona.

A mira é assistida: os tiros e a nave puxam suavemente para o inimigo mais à frente, e os inimigos tendem a lutar no seu campo de visão. A **sensibilidade 3D** (baixa, média ou alta) fica nas opções do menu e na pausa.

Usa [three.js](https://threejs.org) r149 (licença MIT, `vendor/three.LICENSE`).

## Progressão permanente (entre corridas)

- A **sucata** coletada fica com você mesmo ao morrer.
- No **Hangar** você compra 14 atributos permanentes (HP, dano, cadência, velocidade, escudo inicial, crítico, ímã, sorte, rerrolagens, renascimento, 4ª opção de perk...).
- **Naves** desbloqueáveis por conquistas: Vespa (alcance o setor 3), Bastião (derrote 3 chefes) e Fênix (elimine 1500 inimigos).
- Na tela **Cartas** você libera novas cartas com sucata; elas passam a aparecer como recompensa.
- Recordes e progresso ficam salvos no navegador (localStorage).

## Rodando localmente

Sirva a pasta com qualquer servidor estático, por exemplo:

```
npx serve .
# ou
python3 -m http.server
```

e abra `http://localhost:<porta>`. (Abrir o `index.html` direto também funciona, mas sem alguns efeitos sonoros.)

## Estrutura

```
src/core     utilidades, áudio, entrada, efeitos, UI
src/data     atributos do hangar, naves, perks e cartas
src/game     jogador, inimigos, chefes, mapas/perigos, deck, projéteis, combate, diretor de ondas, fundo
src/screens  jogo/HUD e menus
src/three    modo 3D (modelos voxel e jogo 3D)
vendor       three.js
```

Feito com carinho por Paulinho :)
