---
name: npc-behavior-engine
description: "Comportamento de NPCs humanos com máquinas de estados e Utility AI. Use ao criar rotinas, necessidades, medo, memória, percepção ou decisões de personagens."
---

# NPC Behavior Engine

Leia antes de começar: `CLAUDE.md`, `docs/NPC_BEHAVIOR.md`, `docs/SIMULATION_RULES.md`.

## Responsabilidades

- Máquinas de estados e objetivos individuais.
- Necessidades: medo, fome, descanso, trabalho.
- Investigação, perseguição, fuga e interação social.
- Memória simulada dos acontecimentos.

## Regras e boas práticas

- Utility AI escolhe o objetivo; a FSM executa. Behavior Tree só quando a tarefa tem vários passos com falha e retomada.
- Nenhum NPC chama API de IA generativa para decidir ou se mover.
- Necessidades ficam em 0..1 e as curvas de utilidade são funções puras, testáveis isoladamente.
- Use histerese (bônus à ação atual) para o NPC não alternar de objetivo a cada tick.
- O NPC só sabe o que percebeu ou ouviu. Nunca leia o estado global como se fosse conhecimento dele.
- Memória tem limite e esquecimento: guarde o que é mais intenso e recente.

## Critérios de validação

- Teste em tabela: necessidades de entrada → objetivo esperado.
- Toda FSM tem saída para cada estado; nenhum NPC fica preso por um dia de jogo.
- A decisão pode ser explicada: os escores ficam disponíveis para o Modo Mestre.
