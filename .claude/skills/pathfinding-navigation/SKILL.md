---
name: pathfinding-navigation
description: "Movimentação pelo mapa com A* em grafo: ruas, pontes, Tâmisa, ferrovia e rotas aéreas. Use ao criar rotas, bloqueios, grafos ou recalcular trajetos."
---

# Pathfinding and Navigation

Leia antes de começar: `CLAUDE.md`, `docs/MAP_COORDINATES.md`, `docs/SIMULATION_RULES.md`.

## Responsabilidades

- A* e grafos de navegação.
- Ruas, travessia de pontes, Tâmisa, ferrovia e rotas aéreas.
- Bloqueios temporários e mudança de trajetória.

## Regras e boas práticas

- Um grafo por camada: `rua`, `rio`, `ferrovia`, `ar`, `subterraneo`. Trocar de camada só em nós de transição (cais, estação, bueiro).
- O rio não é obstáculo a desviar: simplesmente não há arestas de rua sobre ele, exceto nas pontes.
- A heurística é a distância euclidiana dividida pela maior velocidade da camada; assim nunca superestima e o A* continua ótimo.
- Desempate por id do nó, para a rota ser determinística.
- Um bloqueio incrementa a versão do grafo; rotas de versão antiga são recalculadas no próximo nó, com limite por tick.
- Sem rota é um resultado válido (`null`), tratado por quem pediu. Nunca teletransporte.

## Critérios de validação

- Compare o custo do A* com Dijkstra em grafos aleatórios com seed.
- Atravessar o rio sempre passa por um nó de ponte; com todas bloqueadas, retorna `null`.
- O grafo de ruas é conexo, ou as ilhas estão documentadas.
