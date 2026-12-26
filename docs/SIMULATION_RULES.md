# Regras da simulação

## Tempo

- 1 tick = 1 minuto de jogo. Em 1×, um tick por segundo; há 5×, 20×, 60× e pausa. A velocidade nunca muda o conteúdo do tick.
- `clock` é a data do mundo e o Mestre pode alterá-la. `tick` só cresce e serve a prazos.
- Aba oculta pausa a cidade; ao voltar, ela continua de onde parou.

## Determinismo

Mesma seed e mesmos comandos dão o mesmo mundo, inclusive salvando no meio (teste de 10.000 ticks). `Math.random()` e `Date.now()` são barrados pelo ESLint na simulação. Efeitos visuais usam outro sorteio.

## Clima

Cinco estados com transição por probabilidade; a neblina é mais provável de madrugada. Neblina, chuva e vento mudam aos poucos. Uma ordem do Mestre vale por 6 horas e nenhum acontecimento a troca nesse prazo.

## População

- **Individual:** cerca de 270 pessoas e 40 criaturas com nome, rotina e posição.
- **Agregada:** habitantes, medo e prosperidade por bairro. "População presente" combina os dois conforme a hora.

## Deslocamento

- Quem anda usa o grafo de ruas e só cruza o rio por ponte ou balsa. Travessias podem ser interditadas.
- Viagens longas podem ser feitas de trem, das 5h30 à 0h30.
- Barcos e entidades aquáticas ficam no rio. Corvos, fadas e espectros ignoram ruas.
