---
name: dynamic-event-director
description: "Direção de acontecimentos procedurais e cadeias narrativas. Use ao criar eventos, probabilidades, níveis de ameaça, consequências ou controlar ritmo e repetição."
---

# Dynamic Event Director

Leia antes de começar: `CLAUDE.md`, `docs/EVENT_SYSTEM.md`, `docs/SIMULATION_RULES.md`, `docs/WORLD_LORE.md`.

## Responsabilidades

- Eventos contextuais e cadeias de acontecimentos.
- Probabilidades e níveis de ameaça.
- Consequências, conflitos e histórias emergentes.
- Evitar repetições excessivas.

## Regras e boas práticas

- Evento é dado: pré-condições, peso, duração, efeitos e continuações possíveis.
- O elo seguinte de uma cadeia depende do estado do mundo, não de roteiro fixo: se a criatura foi morta, não há perseguição.
- Todo evento guarda `causaId`, para que o Mestre rastreie a cadeia até a origem.
- Tempo de recarga por tipo e por bairro, e peso reduzido para o que ocorreu há pouco.
- Controle de tensão: depois de um pico, reserve um período calmo antes de outra ameaça alta.
- Um evento sempre termina: por resolução, fracasso ou expiração.

## Critérios de validação

- A cadeia de exemplo (experimento → fuga → desaparecimento → polícia → O.G.R.M. → perseguição → desfecho → notícia) roda inteira em teste e também se desvia quando um elo falha.
- Em 30 dias simulados nenhum tipo passa do limite de frequência definido em EVENT_SYSTEM.md.
- Não restam eventos ativos sem prazo.
