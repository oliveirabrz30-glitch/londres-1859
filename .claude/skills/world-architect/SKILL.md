---
name: world-architect
description: "Arquitetura geral do mundo de Londres 1859. Use ao criar ou alterar módulos em src/engines, contratos entre módulos, tipos compartilhados, ordem do tick ou dependências entre sistemas."
---

# World Architect

Leia antes de começar: `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/SIMULATION_RULES.md`.

## Responsabilidades

- Organização dos 20 módulos e da comunicação entre eles.
- Estrutura de dados e tipos compartilhados em `src/types`.
- Expansibilidade e integração entre mapa, personagens e acontecimentos.

## Regras e boas práticas

- Todo módulo é registrado em `src/engines/registry.ts` com suas dependências; o grafo não pode ter ciclos.
- Módulos se falam pelo `WorldState` e pelas funções que cada um exporta. Não crie um segundo canal de eventos.
- Simulação não importa React, Leaflet, PixiJS nem Howler. A apresentação lê o estado; não o calcula.
- Entidades se referenciam por id, nunca por objeto: isso mantém o estado serializável.
- Antes de criar um módulo novo, confirme que a responsabilidade não cabe em um dos existentes.

## Critérios de validação

- `tests/unit/registry.test.ts` passa (20 módulos, sem ciclos, dependências existentes).
- O estado novo sobrevive a `JSON.parse(JSON.stringify(estado))` sem perda.
- ARCHITECTURE.md reflete qualquer mudança de contrato.
