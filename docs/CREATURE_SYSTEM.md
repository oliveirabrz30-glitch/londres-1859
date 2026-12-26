# Sistema de criaturas

12 espécies em `src/creatures/species.ts`; decisão em `src/engines/creature.ts`.

Cada espécie define habitats, lugares preferidos, horário, velocidade, ameaça, agressividade, influência da lua e da neblina, disfarce, descrição e silhueta.

## Decisão

Utility AI entre caçar, vagar e esconder-se, conforme fome, noite, lua, neblina e quem a persegue por perto. Fora do horário, recolhe-se ao covil. Depois de se esconder uma vez, muda de lugar.

## O que o Jogador vê

| Conhecimento | No mapa | Na janela |
|---|---|---|
| 0, sem disfarce | Nada | Nada |
| 0 ou 1, com disfarce | Pessoa comum | Os mesmos dados de um civil |
| 1 | Silhueta | "Presença desconhecida" e a forma |
| 2 | Espécie | Tudo, menos anotações do Mestre |

O nome do disfarce fica em `alias`, separado das anotações do Mestre.
