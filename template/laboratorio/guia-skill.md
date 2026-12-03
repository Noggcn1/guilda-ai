# Guia: o que é uma skill

**Uma skill é uma pasta que ensina uma IA a fazer bem uma coisa específica.** Em vez de repetir
instruções em toda conversa, você escreve uma vez e a IA carrega quando o assunto aparece.

## Para que serve
- Padronizar um jeito de trabalhar (revisar código, escrever relatório, montar planilha).
- Dar à IA conhecimento que ela não tem (regras da sua empresa, formato de um arquivo, uma API).
- Rodar um processo repetível com scripts (converter, validar, gerar).

## O que contém
```
nome-da-skill/
├── SKILL.md          (obrigatório) cabeçalho + instruções
├── references/       (opcional) detalhes longos, carregados só quando preciso
├── scripts/          (opcional) código que faz o trabalho determinístico
└── assets/           (opcional) modelos, imagens, arquivos de apoio
```

`SKILL.md` começa com um cabeçalho:
```
---
name: nome-da-skill
description: O que faz e QUANDO usar. Use ao ... / Use when ...
---
# Título
Instruções em Markdown, no imperativo, com passos claros.
```

## Como a IA usa
1. Sempre enxerga só `name` + `description` (por isso a descrição é o gatilho).
2. Quando o pedido combina com a descrição, carrega o corpo do `SKILL.md`.
3. Só abre `references/` e roda `scripts/` se o corpo mandar.

## Boas práticas
- **Uma skill, um propósito.** Se está difícil de descrever em duas frases, divida.
- **Descrição forte:** diga o que faz e em que situações ativar (palavras que a pessoa usaria).
- `name` em minúsculas com hífens e **igual ao nome da pasta**.
- Corpo curto (idealmente < 500 linhas); detalhe longo vai para `references/`.
- Passos numerados, exemplos de entrada e de saída, e o que **não** fazer.
- Script para o que precisa ser exato; texto para o que precisa de julgamento.
- **Nunca** coloque senhas, tokens ou dados pessoais dentro.

## Para servir às duas IAs (Claude e Codex)
O formato `SKILL.md` com `name` e `description` é o mesmo nas duas. Para o Grimório marcar
**✓ serve para as duas IAs**, evite recursos de uma só: `AskUserQuestion`, `TodoWrite`, a ferramenta
Agent/Skill/Task, `CLAUDE.md`, a CLI `claude`, campos como `allowed-tools`, `model`, `context`, `hooks`
(Claude) ou `apply_patch`, `update_plan`, a pasta `.codex` (Codex). Se precisar deles, a skill funciona,
mas fica ⚠ e pendente de aprovação para a outra IA.

## Exemplo mínimo
```
---
name: resumo-de-reuniao
description: Transforma anotações de reunião em resumo com decisões, responsáveis e prazos. Use quando a pessoa colar anotações ou transcrição de uma reunião.
---
# Resumo de reunião
1. Leia as anotações e identifique decisões, ações, responsáveis e prazos.
2. Escreva: Resumo (3 linhas) · Decisões · Ações (quem, o quê, até quando) · Dúvidas em aberto.
3. Se faltar responsável ou prazo, marque "a definir"; não invente.
```
