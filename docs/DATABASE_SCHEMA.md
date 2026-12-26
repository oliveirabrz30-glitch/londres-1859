# Banco de dados

IndexedDB por Dexie. Banco `londres-1859`, tabela `campaigns`, chave `campaignId`, índice `savedAt`. Formato em `src/database/schema.ts`.

| Campo | Conteúdo |
|---|---|
| `schemaVersion` | 1 |
| `campaignId`, `name`, `savedAt` | Identificação |
| `world` | O `WorldState` inteiro, validado campo a campo por Zod |

- **Automático:** a cada 60 segundos e ao ocultar a aba, na chave `automatico`.
- **Importar** sempre cria uma campanha nova. Arquivo inválido é recusado sem alterar nada.
- **Automático com defeito** é guardado à parte, não sobrescrito.
- Preferências (filtros, som, efeitos) ficam no LocalStorage.

## Migração

O formato ainda não mudou desde a primeira versão jogável. Ao mudar: aumentar `SAVE_SCHEMA_VERSION`, converter saves antigos antes de validar e testar com um exemplo da versão antiga.
