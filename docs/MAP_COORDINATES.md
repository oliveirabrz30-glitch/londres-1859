# Coordenadas do mapa

- Unidade: pixel da imagem original, `x` para a direita, `y` para baixo. Conversão só em `src/utils/coordinates.ts`.
- Imagem: `public/maps/londres-1859.webp`, 1536 × 1024, sem alteração do criador.

| Dado | Onde |
|---|---|
| Bairros, rio, 8 pontes e balsa | `src/districts/geometry.ts` |
| Locais, estações e linhas de trem | `src/locations/data.ts` |
| Ruas (1.073 cruzamentos, 3.674 trechos) | `data/streets.json`, gerado por `scripts/build-streets.mjs` |

As ruas foram extraídas dos traços claros da imagem e conferidas por sobreposição (`scripts/crop.mjs`). São aproximadas: seguem as ruas desenhadas, mas pequenos becos podem faltar.

## Escritos por cima da imagem

Dois espaços vinham em branco e receberam texto em SVG, sem mudar o arquivo: **Ashenveil**, na legenda, e **Fábrica Abandonada**, no mapa.

## Dúvidas para o criador

1. "Altacoroa" aparece duas vezes, no centro e no sul. Foi tratada como um só bairro dividido pelo rio.
2. O que significam os pontos coloridos ao lado dos nomes?
3. Há diferença entre as estações de fundo laranja e as de fundo claro?
