---
name: quality-assurance
description: "Testes e auditoria: unitários, integração, navegador, salvamento, movimento, desempenho e visual. Use ao escrever testes, validar uma entrega ou investigar regressões."
---

# Quality Assurance

Leia antes de começar: `CLAUDE.md`, `docs/TEST_PLAN.md`.

## Responsabilidades

- Testes unitários, de integração e de navegador.
- Verificação de botões e detecção de erros.
- Testes de salvamento, movimentação e comportamento.
- Desempenho e validação visual.

## Regras e boas práticas

- Correção de defeito começa por um teste que falha.
- Teste comportamento observável, não detalhes internos. Localize elementos por papel e nome acessível.
- Seeds fixas e relógio controlado. Teste instável é defeito, não motivo para repetir até passar.
- Todo teste de navegador falha se houver erro no console ou exceção não tratada.
- Nunca enfraqueça uma asserção para o teste passar. Relate a falha com a saída real.
- Captura de tela precisa ser olhada, não só gerada.

## Critérios de validação

- `npm run check` passa por inteiro.
- Cada botão novo tem um teste que o aciona e verifica o efeito.
- O relato separa o que foi testado, o que falhou e o que não foi verificado.
