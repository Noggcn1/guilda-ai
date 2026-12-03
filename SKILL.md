---
name: guilda-ai
description: Instala e opera a "Guilda AI": pasta compartilhada de tarefas, regras e contexto entre IAs (Claude, Codex e outras), com o painel visual Administração do HERDR. Use ao configurar a guilda numa máquina nova, ao pegar/criar/mover tarefas do quadro ou ao registrar resumos de sessão.
---

# Guilda AI

Tudo é Markdown versionado no Git. Idioma: português do Brasil, com acentuação correta.

## Instalar (máquina nova)

1. **Pergunte à pessoa onde ficará a base** (tarefas, regras, contexto). Não assuma `D:\`
   nem outro disco: o caminho muda de máquina para máquina. Sugira `~/Guilda AI`.
2. Rode `node install.mjs --base "<pasta escolhida>"` na raiz deste repositório.
   - Copia `template/` para a base, sem sobrescrever arquivos existentes.
   - Se o HERDR existir (`~/.config/herdr-app`), instala o mod `guild-menu` (painel visual
     Administração) apontando para a base escolhida. Use `--sem-herdr` para pular.
3. Peça para reiniciar o HERDR e abrir o terminal na pasta da base.
4. Projetos na nuvem do painel: editar `mods/guild-menu/cloud.json` (modelo em `cloud.example.json`).

## Operar o quadro

As regras completas estão no `AGENTS.md` da base (fonte da verdade). Resumo:
- Status = pasta (`pendentes/`, `em-andamento/`, `concluidas/`); nome `AAAA-MM-DD-titulo-curto.md`.
- Ao pegar: mover para `em-andamento/`, preencher `agente`, atualizar `atualizada`, registrar o andamento.
- Só mover para `concluidas/` com **Resultado** preenchido. Nunca apagar tarefas.
- Ler `sessoes/` e as tarefas em andamento antes de começar; ler `regras/` antes de mexer em regra de negócio.
- Nunca gravar segredos. Modelo de tarefa: `template/tarefa-modelo.md`.
