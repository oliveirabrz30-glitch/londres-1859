---
name: living-world-simulation
description: "Simulação da cidade viva: tempo, rotinas, clima, economia e consequências persistentes. Use ao trabalhar em src/simulation ou nos módulos Time, Weather e Economy."
---

# Living World Simulation

Leia antes de começar: `CLAUDE.md`, `docs/SIMULATION_RULES.md`, `docs/ARCHITECTURE.md`.

## Responsabilidades

- Ciclo temporal, clima e economia simplificada.
- Rotinas populacionais independentes do jogador.
- Eventos aleatórios e consequências persistentes.
- Interações entre personagens.

## Regras e boas práticas

- Tick fixo: o mundo avança em passos de tempo de jogo, nunca pelo delta do frame.
- Toda aleatoriedade vem de `createRng(seed)`. `Math.random()` e `Date.now()` são proibidos na simulação.
- Pausar, acelerar ou esconder a aba muda quantos ticks rodam, não o resultado de cada tick.
- População comum é agregada por bairro; só personagens nomeados ou próximos da ação são indivíduos.
- Consequência é estado gravado, não texto: um incêndio altera o local, e a notícia deriva disso.

## Critérios de validação

- Mesma seed e mesmos comandos produzem o mesmo estado após 10.000 ticks.
- Salvar no tick N, carregar e continuar dá o mesmo resultado que não ter parado.
- Trinta dias simulados sem jogador não travam, não esvaziam a cidade e não geram valores infinitos.
