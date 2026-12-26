---
name: victorian-ui-designer
description: "Interface vitoriana imersiva: pergaminhos, molduras, tipografia, balões, painéis e janelas. Use ao criar ou estilizar qualquer componente visual em src/components ou src/styles."
---

# Victorian UI Designer

Leia antes de começar: `CLAUDE.md`, `docs/DESIGN_SYSTEM.md`.

## Responsabilidades

- Pergaminhos, molduras ornamentadas e tipografia gótica.
- Paleta envelhecida e balões de informação.
- Inventários, investigações e janelas de personagens.
- Acessibilidade.

## Regras e boas práticas

- Cada painel imita um objeto da época: dossiê, jornal, telegrama, etiqueta de museu, livro-razão. Escolha o objeto antes do layout.
- Evite cara de dashboard: nada de grade de cartões iguais, pílulas coloridas, gradientes roxos ou sombras difusas.
- Letra gótica só em títulos curtos; texto corrido usa serifa legível de 16px ou mais.
- Use os tokens de `src/styles/index.css`; não escreva cores soltas em componentes.
- O mapa é o protagonista: painéis abrem sobre ele, podem ser fechados e não escondem o ponto selecionado.
- Animações curtas e com propósito; respeite `prefers-reduced-motion`.

## Critérios de validação

- Contraste de texto de 4,5:1 ou mais, inclusive sobre textura.
- Tudo funciona por teclado, com foco visível, e Esc fecha a janela.
- Capturas em 1920×1080, 1366×768 e 390×844 sem corte nem sobreposição.
