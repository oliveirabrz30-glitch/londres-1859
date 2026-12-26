---
name: supernatural-creature-engine
description: "Comportamento de criaturas sobrenaturais: espécies, habitats, caça, territórios, lua e clima. Use ao trabalhar em src/creatures ou no módulo Creature."
---

# Supernatural Creature Engine

Leia antes de começar: `CLAUDE.md`, `docs/CREATURE_SYSTEM.md`, `docs/WORLD_LORE.md`, `docs/SIMULATION_RULES.md`.

## Responsabilidades

- Espécies, habitats e horários de atividade.
- Instintos, caça e territórios.
- Relações entre espécies.
- Reações ao clima, à lua e à presença humana.

## Regras e boas práticas

- Espécie é dado validado por Zod, não uma classe nova. Comportamento inédito entra como instinto reutilizável.
- Espécies, origens e fraquezas pertencem ao criador do universo. Proponha e marque como proposta; não registre como cânone.
- Cada espécie declara `locomocao` (terrestre, aquática, aérea, subterrânea) e obedece à camada de navegação correspondente.
- Caça tem custo e risco: fome, ferimento e perseguição humana limitam os ataques.
- Avistamentos geram rumor incerto, não identificação automática da criatura.

## Critérios de validação

- Nenhuma criatura terrestre aparece sobre água em 10.000 ticks.
- A atividade respeita horário, lua e clima declarados.
- Predadores não extinguem a população de um bairro em 30 dias simulados sem intervenção.
