# Guilda AI — regras para todos os agentes

Esta pasta é a sede da guilda: o lugar único onde ficam as tarefas, as regras e o contexto
compartilhado entre todas as IAs (Claude, Codex e outras). Toda IA que trabalhar aqui segue
este arquivo. Regras específicas de uma IA ficam no arquivo dela (por exemplo `CLAUDE.md`),
mas nunca contradizem estas.

## Idioma e tom

- Responda e escreva em português do Brasil, com acentuação correta.
- Identificadores de código, comandos e nomes técnicos ficam no original.

## Estrutura

| Pasta | O que guarda |
| --- | --- |
| `tarefas/pendentes/` | Tarefas que ainda não começaram |
| `tarefas/em-andamento/` | Tarefas que alguma IA ou pessoa está fazendo |
| `tarefas/concluidas/` | Tarefas terminadas, com o resultado registrado |
| `regras/` | Regras de negócio e padrões (leia antes de mudar algo relacionado) |
| `contexto/` | Decisões, glossário e contexto que vale para todos |
| `sessoes/<agente>/` | Resumos de sessão de cada IA (`claude`, `codex`, `outras`) |

## Tarefas (o quadro da guilda)

Cada tarefa é um arquivo Markdown. O status é a pasta onde ele está: mudar de status é
mover o arquivo de pasta. O nome do arquivo é `AAAA-MM-DD-titulo-curto.md`.

```markdown
---
titulo: Título da tarefa
agente: claude | codex | pessoa | (vazio se ninguém pegou)
projeto: nome-do-projeto ou caminho
tipo: task | estudo | analise | correcao | melhoria
criada: 2026-12-03
atualizada: 2026-12-03
---

## Objetivo
O que precisa ser feito e por quê.

## Contexto
O que foi levantado antes de começar (cenário, restrições, links). Opcional; preenchido no
mapeamento da missão, ainda em `pendentes/`.

## Critérios de pronto
- [ ] ...

## Andamento
- 2026-12-03 (claude): o que foi feito.

## Resultado
Preenchido ao concluir: o que foi entregue, onde, e como verificar.
```

Regras do quadro:

1. Ao pegar uma tarefa, mova-a para `em-andamento/`, preencha `agente` e atualize `atualizada`.
2. Registre o andamento na seção **Andamento**, uma linha por passo relevante, com data e agente.
3. Só mova para `concluidas/` com a seção **Resultado** preenchida (o que foi entregue e como verificar).
4. Não apague tarefas. Uma tarefa abandonada volta para `pendentes/` com o motivo no Andamento.
5. Só se registra aqui o que alguém pediu para registrar (task, estudo de viabilidade ou
   análise para futura demanda). Conversa solta não vira tarefa.

## Sessões e compartilhamento de contexto

- Ao terminar uma sessão de trabalho relevante, escreva um resumo curto em
  `sessoes/<agente>/AAAA-MM-DD-assunto.md`: o que foi feito, decisões, o que ficou pendente
  e quais tarefas foram tocadas.
- Antes de começar algo, leia os resumos recentes de **todas** as IAs em `sessoes/` e as
  tarefas em andamento, para não repetir nem atropelar o trabalho de outra IA.
- Decisões que valem para todos vão para `contexto/decisoes.md`, com data e motivo.
- Nunca grave segredos (senhas, tokens, chaves) em nenhum arquivo desta pasta.

## Regras de negócio

- Antes de alterar algo que envolva regra de negócio, leia `regras/`.
- Se a regra não existir ou estiver ambígua, pergunte à pessoa e registre a resposta em `regras/`.
