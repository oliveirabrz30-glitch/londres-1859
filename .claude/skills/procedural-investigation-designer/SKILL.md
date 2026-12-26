---
name: procedural-investigation-designer
description: "Geração de investigações solucionáveis: crimes fictícios, pistas, testemunhas, suspeitos e evidências. Use ao trabalhar em src/investigations ou criar mistérios."
---

# Procedural Investigation Designer

Leia antes de começar: `CLAUDE.md`, `docs/EVENT_SYSTEM.md`, `docs/WORLD_LORE.md`, `docs/NPC_BEHAVIOR.md`.

## Responsabilidades

- Crimes fictícios, pistas e evidências.
- Testemunhas e suspeitos.
- Linhas investigativas e consequências.
- Mistérios solucionáveis e coerentes.

## Regras e boas práticas

- Gere primeiro a verdade (quem, como, onde, quando, por quê) e derive dela as pistas. Nunca o contrário.
- Cada conclusão essencial tem pelo menos três pistas independentes, obtidas por caminhos diferentes.
- Pista falsa precisa de uma explicação verdadeira e de um meio de ser descartada.
- Testemunhas relatam o que perceberam, com erro, medo ou mentira motivada.
- Pistas se degradam com tempo e chuva, mas sempre resta um caminho para resolver ou um fracasso com consequência.
- Suspeitos têm meio, motivo e oportunidade verificáveis na linha do tempo da simulação.

## Critérios de validação

- Um resolvedor automático chega ao culpado usando só as pistas acessíveis, em 1.000 seeds.
- Remover qualquer pista isolada não torna o caso insolúvel.
- Álibis e deslocamentos são fisicamente possíveis no grafo de navegação.
