# Plano de testes

## Ferramentas

- **Vitest** (`tests/unit`): lógica, com jsdom e `fake-indexeddb`.
- **Playwright** (`tests/e2e`): Edge instalado, sobre o build de produção, em 1920×1080, 1366×768 e 390×844.
- **`npm run check`:** tudo em sequência.

## Existente

| Arquivo | Cobre |
|---|---|
| `foundation.test.ts` | RNG e coordenadas |
| `registry.test.ts` | 20 módulos, arquivos, ordem, ciclos |
| `database.test.ts` | Mundo inteiro salvo sem perdas; versão, truncamento e adulteração recusados |
| `simulation.test.ts` | Determinismo, A* contra Dijkstra, rio só por ponte, casos solucionáveis, todos os comandos do Mestre, segredos do Jogador |
| `soak.test.ts` | 30 dias seguidos: ninguém preso ou na água, população estável. `RELATORIO=1` imprime os números |
| `city.spec.ts` | No navegador: relógio, bairros, estações, personagens, Mesa do Mestre, Modo Jogador, campanhas, filtros |

## Ainda não coberto

- Som: `sound.spec.ts` confere que todos tocam sem erro, mas ninguém julga se soam bem.
- Memória em sessões longas no navegador.
- Desfazer comparado campo a campo.
- Leitor de tela real.

## Limites atuais

Só Chromium (Edge) no Windows. A tela de celular é simulada pelo tamanho, sem toque real.
