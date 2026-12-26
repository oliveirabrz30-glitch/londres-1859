---
name: atmospheric-effects
description: "Atmosfera visual e sonora: neblina, chuva, fumaça, iluminação, dia e noite, sons. Use ao trabalhar em PixiJS, partículas, luz ou áudio."
---

# Atmospheric Effects

Leia antes de começar: `CLAUDE.md`, `docs/DESIGN_SYSTEM.md`, `docs/ARCHITECTURE.md`.

## Responsabilidades

- Neblina procedural, fumaça, chuva e tempestades.
- Iluminação dinâmica, sombras, dia e noite.
- Sons ambientais e efeitos sobrenaturais.
- Otimização de partículas.

## Regras e boas práticas

- Efeitos leem hora, clima e lua do estado; nunca os alteram.
- Partículas vêm de um pool fixo. Não crie nem destrua objetos por frame.
- O canvas usa a mesma transformação do Leaflet; efeitos presos ao mapa acompanham zoom e arrasto.
- Aleatoriedade visual usa um RNG próprio, separado do da simulação, para não alterar o resultado do mundo.
- Neblina e escuridão não podem tornar rótulos e marcadores ilegíveis.
- O áudio começa só após interação do usuário, com volume e mudo persistentes. Evite clarões rápidos na tela.

## Critérios de validação

- Desmontar a camada libera o contexto WebGL e os listeners (verifique em StrictMode).
- Orçamento de quadro respeitado com chuva e neblina ao mesmo tempo.
- Há um modo de efeitos reduzidos e ele funciona.
