# Arquitetura

```
Comandos (Mestre/Jogador) → SIMULAÇÃO (1 tick = 1 minuto) → WorldState → VISIBILIDADE → TELA
                                                                ↓
                                                          PERSISTÊNCIA
```

- **Estado:** um único `WorldState` serializável (`src/types/world.ts`). Entidades se referenciam por id.
- **Simulação:** TypeScript puro, sem DOM. Cada módulo é uma função `(ctx) => void` sobre o estado, executada na ordem de `resolveOrder()`.
- **Comandos:** `execute()` em `gameMaster.ts` valida com Zod e aplica entre dois ticks. É o único caminho da tela para o mundo.
- **Visibilidade:** `src/simulation/visibility.ts` é o único caminho do mundo para a tela. Todo filtro de segredo mora ali.
- **Tela:** React para janelas, Leaflet para mapa e marcadores, PixiJS para tudo que se move, Howler para som sintetizado.
- **Laço:** `src/stores/game.ts` guarda o mundo fora do React, roda os ticks em `requestAnimationFrame` e avisa a tela quatro vezes por segundo. O PixiJS interpola posições a cada quadro.

## Módulos

A lista, as dependências e o arquivo de cada um dos 20 módulos estão em `src/engines/registry.ts`, conferidos por teste.

## Inteligência artificial

| Técnica | Uso |
|---|---|
| Utility AI | Objetivo de pessoas e criaturas |
| Máquina de estados | Executar o objetivo: parado, indo, fazendo |
| A* | Rotas em três grafos: rua, rio e ferrovia. Quem voa vai em linha reta |
| RNG com seed | Toda aleatoriedade; o estado é salvo com o mundo |

Não há IA generativa.

## Decisões

- **Sem EventBus:** a preparação previa um. Com o estado único e a ordem fixa, seria um segundo caminho para a mesma informação.
- **Leaflet puro:** o React Leaflet foi removido. Não era necessário e a licença dele é restritiva.
- **Zoom animado do Leaflet desligado:** a animação é feita em CSS e desalinha o canvas.
- **Seleção de personagens própria:** o canvas não recebe cliques. O mapa pergunta ao renderizador quem está sob o ponteiro, depois procura o bairro.
- **Coordenadas em pixels da imagem:** equivalem a percentuais, pois o Leaflet escala a imagem inteira. Trocar a resolução do mapa exige migrar coordenadas.
