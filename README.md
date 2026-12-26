# Londres 1859

Mapa interativo vivo de uma Londres vitoriana sobrenatural, para campanhas de RPG. Roda inteiro no navegador, sem internet nem serviços externos.

## Baixar e jogar (Windows)

1. Instale o [Node.js](https://nodejs.org), versão 22.22.2 ou mais recente.
2. Nesta página, clique em **Code** e em **Download ZIP**. Extraia a pasta.
3. Abra **iniciar.bat**. Na primeira vez ele baixa as bibliotecas do jogo e demora um pouco.

O jogo abre no navegador. Para sair, feche a janela preta. A internet só é usada na primeira vez.

## Pelo terminal

```
npm install
npm run vozes    # opcional, no Windows: grava as vozes do burburinho
npm run dev      # http://localhost:5859
npm run check    # todas as verificações (os testes de tela usam o Microsoft Edge)
```

## Usar

- **Mapa:** passe o mouse para o resumo, clique para a janela completa, arraste e use a roda para navegar. Espaço pausa, Esc fecha.
- **Índice:** tudo que está no mapa, também pelo teclado.
- **Modo Mestre / Modo Jogador:** o Jogador só vê o que foi descoberto. O botão não tem senha: serve para projetar a tela, não para impedir um jogador curioso de usar o seu computador.
- **Arquivo:** a cidade é salva a cada minuto neste navegador. Exporte o arquivo para ter uma cópia fora dele.
- Com a aba oculta, a cidade pausa.

Regras do projeto em [CLAUDE.md](CLAUDE.md), próximos passos em [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md).
