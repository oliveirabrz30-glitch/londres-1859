---
name: performance-optimization
description: "Desempenho da aplicação: memória, renderização, animação, Web Workers e quantidade de entidades. Use quando houver lentidão, muitos elementos em tela ou antes de otimizar algo."
---

# Performance Optimization

Leia antes de começar: `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/TEST_PLAN.md`.

## Responsabilidades

- Memória, animações e renderização eficiente.
- Atualizações seletivas e controle de entidades.
- Web Workers quando necessários.
- Separação entre simulação e renderização.

## Regras e boas práticas

- Meça antes e depois, no mesmo cenário e com a mesma seed. Sem número, não é otimização.
- Entidades móveis são desenhadas no PixiJS. Marcadores DOM do Leaflet só para poucos pontos fixos.
- Posições por frame não passam por estado React; assine o Zustand com seletores estreitos.
- Fora da área visível: não desenhe e simule com menor frequência, mantendo o resultado determinístico (a frequência não pode depender da câmera).
- Use Web Worker quando o tick passar do orçamento, não antes. O contrato serializável já permite a mudança.
- Interpole entre ticks para dar fluidez sem aumentar a taxa da simulação.

## Critérios de validação

- Metas do CLAUDE.md medidas em build de produção, não no servidor de desenvolvimento.
- Memória estável após 10 minutos em velocidade máxima.
- Os testes de determinismo continuam passando depois da otimização.
