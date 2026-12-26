---
name: persistent-world-database
description: "Persistência de campanhas em IndexedDB com Dexie: salvamento, carregamento, backup, exportação, importação e migrações. Use ao alterar src/database ou o formato de save."
---

# Persistent World Database

Leia antes de começar: `CLAUDE.md`, `docs/DATABASE_SCHEMA.md`.

## Responsabilidades

- Salvamento automático e carregamento de campanhas.
- Histórico de acontecimentos, NPCs e criaturas.
- Backup, exportação e importação.
- Migração de versões.

## Regras e boas práticas

- Todo save é um envelope com `schemaVersion`, validado por Zod ao salvar, carregar e importar.
- Nunca edite uma versão publicada do banco: acrescente `version(n+1)` com `upgrade`.
- Salve em uma única transação e em fronteira de tick, incluindo o estado do RNG e a fila de eventos.
- Importar valida tudo antes de gravar e cria uma campanha nova; não sobrescreve a atual.
- Trate cota esgotada e falha de escrita avisando o usuário. Salvamento que falha em silêncio é defeito grave.
- LocalStorage só para preferências simples.

## Critérios de validação

- Ida e volta: salvar → carregar → exportar → importar resulta em estado idêntico.
- Cada versão antiga tem um arquivo de exemplo e um teste de migração.
- JSON corrompido ou de versão futura é recusado sem tocar no banco.
