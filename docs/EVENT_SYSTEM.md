# Sistema de acontecimentos

Modelos em `src/events/templates.ts`; regras em `src/engines/event.ts`.

Cada modelo define gravidade (0 a 3), lugares ou bairros, faixa de horário, peso, duração, recarga, quem atende, medo gerado, texto público, segredo, desfecho resolvido, desfecho ignorado e o acontecimento em que pode evoluir.

## Ciclo

1. O diretor sorteia entre os modelos possíveis naquele horário e lugar.
2. Os responsáveis livres são enviados e precisam **chegar** para o progresso andar.
3. Progresso completo: resolvido. Prazo esgotado: encerrado com consequências ou evolução para algo pior.
4. `causeId` liga cada consequência à sua origem. A janela do acontecimento mostra a cadeia.

Exemplo: experimento → criatura solta → desaparecimento → investigação → perseguição da O.G.R.M. → captura ou fuga → notícia.

## Crimes (Proposta)

Modelos com `crime` têm sorteio próprio, a cada 10 minutos de jogo, com até 7 crimes ao mesmo tempo. O crime acontece onde está um criminoso da cidade, e o Mestre vê o nome do autor. Os textos novos são propostas e podem ser trocados pelo criador.

Na Mesa do Mestre, a aba **Ao vivo** lista crimes, outros casos e ações em curso por gravidade. A ordem `gravidade-evento` muda o nível de um caso: o esforço necessário e quem atende acompanham.

## Investigações

A verdade é sorteada primeiro. Há quatro pistas, e todo inocente difere do culpado em pelo menos duas características: perder uma pista não impede a solução (testado em 200 casos). Uma acusação errada encerra o caso.

## Medição

Em 30 dias de jogo sem ninguém interferir: 1.667 acontecimentos encerrados, dos quais 1.122 resolvidos, 294 expirados e 251 agravados. Tick médio de 0,93 ms.
