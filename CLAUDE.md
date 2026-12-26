# Londres 1859 — World Engine

Londres vitoriana sobrenatural de 1859 em um mapa interativo vivo: personagens autônomos, criaturas, acontecimentos dinâmicos, organizações, investigações e controle de mestre de RPG.

**Situação:** primeira versão jogável: mapa, simulação, Mesa do Mestre, Modo Jogador, investigações, jornal e salvamento. Próximos passos em `docs/DEVELOPMENT_ROADMAP.md`.

## Regras que não mudam

1. A imagem original de Londres 1859 é a base de tudo. Nada de mapa moderno ou tiles.
2. Funciona localmente, sem serviços pagos nem API externa. IA generativa é opcional e só para texto.
3. O cânone (`docs/WORLD_LORE.md`) pertence ao criador. Conteúdo novo entra como Proposta.
4. A simulação é determinística: mesma seed e mesmos comandos, mesmo mundo.
5. Simulação e apresentação são separadas. A simulação não importa React, Leaflet, PixiJS nem Howler (o ESLint barra).
6. Segredos do Mestre nunca chegam à interface do Jogador, nem escondidos por CSS.

## Comandos

O Node foi instalado em `%LOCALAPPDATA%\Programs\nodejs`, que não está no PATH. Em cada terminal novo:

- PowerShell: `$env:Path = "$env:LOCALAPPDATA\Programs\nodejs;$env:Path"` (use `npm.cmd` se a política de execução bloquear `npm`)
- Bash: `export PATH="$LOCALAPPDATA/Programs/nodejs:$PATH"`

| Comando | Função |
|---|---|
| `npm run dev` | Desenvolvimento em http://localhost:5859 |
| `npm run check` | Tipos, lint, formatação, testes, build e navegador. Obrigatório antes de concluir |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes no Edge, sobre o build (rode `npm run build` antes) |
| `npm run format` | Formata o código |

## Arquitetura

Um `WorldState` serializável; 20 módulos registrados em `src/engines/registry.ts`, executados em ordem fixa. A tela só escreve por `execute()` (`gameMaster.ts`) e só lê segredos filtrados por `src/simulation/visibility.ts`. Detalhes em `docs/ARCHITECTURE.md`.

## Bibliotecas

React, TypeScript (strict), Vite, Tailwind CSS, Motion, Lucide; Leaflet (`CRS.Simple`); PixiJS; Zustand, Zod; Dexie; Howler; Vitest, Testing Library, Playwright, ESLint, Prettier. Versões exatas no `package.json`.

- TypeScript fica em 6.0.x: o `typescript-eslint` 8.77 exige `<6.1.0`. Não atualize para 7 antes de ele aceitar.
- Dependência nova precisa de motivo, origem verificada e licença compatível.

## Convenções

- Identificadores em inglês; textos, comentários e valores de domínio em português.
- Coordenadas sempre em pixels da imagem; conversão só em `src/utils/coordinates.ts`.
- Aleatoriedade por `createRng`; tempo em minutos de jogo.
- Entidades referenciadas por id. Estado sempre serializável em JSON.
- Dados externos (save, importação, `data/`) passam por Zod.
- Sem `any`. Comentário explica o porquê, não o quê.

## Arte

Objetos de 1859, não dashboard. Tokens em `src/styles/index.css`, regras em `docs/DESIGN_SYSTEM.md`.

## Metas de desempenho (iniciais, a confirmar com medição)

- 60 quadros por segundo no mapa, com 300 entidades visíveis e neblina ligada.
- Tick da simulação em até 8 ms com 1.000 entidades.
- Salvamento em até 200 ms, sem travar a interface.
- Memória estável em 10 minutos de velocidade máxima.

## Pronto significa

- `npm run check` passa por inteiro.
- Cada botão novo é acionado por um teste e as capturas foram olhadas.
- O estado novo sobrevive a salvar e carregar; mudança de formato tem migração.
- A documentação do sistema alterado foi atualizada.
- O relato diz o que não foi testado.

## Skills e agentes

Skills em `.claude/skills/` e agentes em `.claude/agents/`; ambos carregam quando a sessão é aberta nesta pasta. O agente principal coordena. Use subagentes apenas em tarefas independentes, e nunca dois no mesmo arquivo.

## Documentos

`docs/`: ARCHITECTURE, WORLD_LORE, MAP_COORDINATES, SIMULATION_RULES, CREATURE_SYSTEM, NPC_BEHAVIOR, EVENT_SYSTEM, DATABASE_SCHEMA, DESIGN_SYSTEM, DEVELOPMENT_ROADMAP, TEST_PLAN, PREPARATION_REPORT.
