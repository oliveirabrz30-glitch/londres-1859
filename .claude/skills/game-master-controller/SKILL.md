---
name: game-master-controller
description: "Ferramentas do mestre de RPG: tempo, criação de eventos, criaturas, NPCs, missões, facções e segredos. Use ao criar controles do Modo Mestre ou a separação Mestre/Jogador."
---

# Game Master Controller

Leia antes de começar: `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/SIMULATION_RULES.md`, `docs/DESIGN_SYSTEM.md`.

## Responsabilidades

- Controle de tempo e criação de acontecimentos.
- Inserção de criaturas, movimentação manual e edição de NPCs.
- Missões, facções e informações secretas.
- Modo Mestre e Modo Jogador.

## Regras e boas práticas

- O Mestre age por comandos validados, na mesma fila que a simulação consome. A interface não altera o estado diretamente.
- Todo comando é registrado e, quando possível, reversível.
- Segredos são filtrados por um seletor único antes de chegar à interface do Jogador. Esconder com CSS não basta.
- Uma ordem do Mestre prevalece sobre a IA até ser liberada, e isso fica visível.
- Ações destrutivas pedem confirmação e criam backup antes.

## Critérios de validação

- Em Modo Jogador, nenhum texto secreto existe no DOM nem no que o seletor devolve.
- Comando inválido é recusado com mensagem clara e sem alterar o estado.
- Desfazer restaura exatamente o estado anterior.
