# Space Navinha

Shoot 'em up **roguelike** espacial feito em HTML5 Canvas puro (sem bibliotecas). Roda no navegador do PC e do celular.

Site: https://spacenavinha.surge.sh/

## Como jogar

| | Computador | Celular |
|---|---|---|
| Mover | WASD / setas (Shift = modo precisão) | Arraste o dedo em qualquer lugar |
| Atirar | Automático (ou Espaço, se desligado) | Automático |
| Pulso EMP | X | Botão no canto inferior direito |
| Pausar | Esc / P / Enter | Botão no canto superior direito |

## O loop roguelike

- Cada corrida atravessa **setores**: 4 ondas geradas aleatoriamente e um **chefe** com padrões de ataque (espiral, leque, anéis, laser, invocação).
- Ao fim de cada onda você escolhe **1 de 3 aprimoramentos** (comum, raro ou épico): multitiro, perfurante, mísseis teleguiados, drone orbital, munição explosiva, arco voltaico, escudo regenerativo e mais. Os aprimoramentos acumulam e formam builds diferentes a cada partida.
- Inimigos **elite** (blindado, veloz, furioso, volátil) aparecem cada vez mais conforme os setores avançam.
- Combos multiplicam a pontuação; passar raspando por balas carrega o EMP.

## Progressão permanente (entre corridas)

- A **sucata** coletada fica com você mesmo ao morrer.
- No **Hangar** você compra 14 atributos permanentes (HP, dano, cadência, velocidade, escudo inicial, crítico, ímã, sorte, rerrolagens, renascimento, 4ª opção de perk...).
- **Naves** desbloqueáveis por conquistas: Vespa (alcance o setor 3), Bastião (derrote 3 chefes) e Fênix (elimine 1500 inimigos).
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
src/data     atributos do hangar, naves e perks
src/game     jogador, inimigos/chefes, projéteis, combate, diretor de ondas, fundo
src/screens  jogo/HUD e menus
```

Feito com carinho por Paulinho :)
