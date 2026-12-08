# Uso das skills

Quando cada skill entra numa missão, definido pela guilda (não só pela descrição do autor). Lido pelo Grimório, pelo
`board.mjs jev` (escolha das skills de cada missão/thread) e por todas as IAs (AGENTS.md).

- `estado: confirmado` = 🍃 folha verde (a pessoa revisou). `estado: sugerido` = 🍂 folha amarela (classificação
  do Jev, falta revisar; já conta nas recomendações). Skill sem seção = ⬜ folha branca (fica fora das recomendações).
- Só a pessoa confirma (pelo Grimório ou editando aqui). IA nenhuma muda `estado` para confirmado.
- `tipos`: task, estudo, analise, correcao, melhoria. `areas`: codigo, revisao, documentos, design, diagrama, dados, pesquisa, web, ensino, skills, planejamento.
- `traduzir: sim` = o texto veio da descrição do autor: a próxima IA que iniciar uma missão traduz "quando usar" e
  "quando não usar" para o idioma da pessoa e apaga a linha (sem mudar `estado`).
