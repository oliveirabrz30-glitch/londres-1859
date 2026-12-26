# Sistema visual

## Princípio

Cada painel é um objeto de 1859: dossiê policial, jornal, telegrama, livro-razão, etiqueta de museu. O mapa é o protagonista.

## Cores (tokens em `src/styles/index.css`)

| Token | Valor | Uso |
|---|---|---|
| papel | `#e6d5ad` | Fundo de pergaminho |
| papel-claro | `#f3e8cb` | Fundo de leitura |
| tinta | `#2b1d12` | Texto |
| sepia | `#5e4326` | Molduras, texto secundário |
| lacre | `#7a1f1f` | Perigo, foco, seleção |
| latao | `#a57c35` | Ornamento; nunca texto sobre papel |
| noite | `#15130f` | Fundo externo |

## Tipografia

- **Títulos:** UnifrakturCook, só em títulos curtos.
- **Texto:** IM Fell English, 15px ou mais. Os algarismos usam Palatino, porque na IM Fell o 1 parece um I.
- Ambas as fontes têm licença OFL-1.1 e são servidas pelo próprio projeto.

## Componentes

`Sheet` (folha com cantoneiras), `Facts` (ficha), `Section`, `Secret` (só do Mestre) e `GravityMark`, em `src/components/ui.tsx`. Lacres de cera no mapa marcam acontecimentos; tracejados, os que o Jogador não vê.

## Ícones

A arte vem da folha do criador, `art/icones-londres-1859.webp`. `node scripts/build-icons.mjs` a recorta em `public/icons/`; não edite os recortes à mão. Pessoas usam camafeus com aro na cor do ofício, criaturas usam medalhões e lojas usam octógonos. Comerciante, criminoso, caçador, metamorfo, devorador, silhueta e veículos fantasmas não existem na folha: o script os compõe com a mesma arte.

## Som

`src/render/synth.ts` desenha 14 sons em estéreo; `src/render/audio.ts` decide quando tocam. O burburinho depende da hora, de quantas pessoas estão à vista e do zoom; a taverna toca ao abrir ou aproximar uma aberta; a multidão, em protestos, bailes e procissões.

As vozes partem de falas gravadas com Maria e Daniel, do Windows, por `npm run vozes`. As gravações ficam só no computador de quem joga e não entram no repositório, porque a licença de redistribuição não foi confirmada. Sem elas, o burburinho é sintetizado.

## Janelas

Cada lado da tela tem cinco tamanhos (de só o título até metade da tela) e opacidade de 30% a 100%, guardados nas preferências. No celular só a altura muda.

A transparência vale só para o papel; a escrita continua firme.

## Aviso de notícias

Uma linha sob o relógio (`Herald.tsx`) mostra a notícia que acabou de sair e some em 7 segundos. Com o tempo acelerado, aparece só a mais grave do intervalo. No Modo Jogador, apenas o que é público. Desliga em Filtros.

## Falas (Proposta)

Quando algo de gravidade moderada ou maior começa ou termina, a pessoa mais próxima na rua conta o que viu em um balão (`voices.ts`, textos em `src/events/testimony.ts`). Até três por vez, por 9 segundos. As falas nunca citam segredos, e no Modo Jogador só tratam do que é público.

## População no mapa

As pessoas e criaturas começam ocultas; a simulação delas não para. Em Filtros, cada grupo é ligado à parte. Clicar em um setor mostra todos que estão nele, até a janela fechar. Quem está selecionado, seguido ou em um caso aparece mesmo assim. O grupo segue a aparência, para não denunciar disfarces no Modo Jogador.

## Nomes e legenda

`scripts/build-labels.mjs` copia do mapa os nomes dos setores para `nomes-setores.webp`, desenhado por cima dos ícones. A legenda da imagem é clicável (`src/components/legend.ts`). Ruas principais são calculadas pelo uso; não vêm marcadas na imagem.

## Movimento

150 a 300 ms, como papel e metal: desdobrar, carimbar, virar. Respeitar `prefers-reduced-motion` e a preferência "Efeitos reduzidos".

## Acessibilidade

Contraste de 4,5:1, teclado completo, foco visível, alvo de 44px, Esc fecha. Informação nunca só por cor. Sem clarões rápidos.

## Evitar

Grade de cartões iguais, pílulas coloridas, sombras difusas, gradientes, ícones no lugar de texto.
