---
name: guilda-ai
description: Instala e opera a "Guilda AI": pasta compartilhada de tarefas, regras e contexto entre IAs (Claude, Codex e outras), com o painel visual Salão da Guilda do HERDR. Use ao configurar a guilda numa máquina nova, ao pegar/criar/mover tarefas do quadro ou ao registrar resumos de sessão.
---

# Guilda AI

Tudo é Markdown versionado no Git. Idioma: português do Brasil, com acentuação correta.

## Instalar (máquina nova)

1. **Pergunte à pessoa onde ficará a base** (tarefas, regras, contexto). Não assuma `D:\`
   nem outro disco: o caminho muda de máquina para máquina. Sugira `~/Guilda AI`.
2. Rode `node install.mjs --base "<pasta escolhida>"` na raiz deste repositório.
   - Copia `template/` para a base, sem sobrescrever arquivos existentes.
   - Se o HERDR existir (`~/.config/herdr-app`), instala o mod `guild-menu` (painel visual
     Salão da Guilda) apontando para a base escolhida. Se o HERDR não existir na máquina, o instalador oferece instalá-lo (`--instalar-herdr` aceita sem perguntar); `--sem-herdr` pula.
   - Liga o Claude e o Codex à guilda em qualquer pasta (`ligar.mjs`): uma linha curta nas instruções
     globais (`~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`) apontando para o `AGENTS.md` da base, e a base
     liberada no Claude (`permissions.additionalDirectories`). Faz backup e não repete. Use `--sem-ligar` para pular.
3. Peça para reiniciar o HERDR e abrir o terminal na pasta da base.

## Operar o quadro

As regras completas estão no `AGENTS.md` da base (fonte da verdade). Resumo:
- Status = pasta (`pendentes/`, `em-andamento/`, `concluidas/`); nome `AAAA-MM-DD-titulo-curto.md`.
- Ao pegar: mover para `em-andamento/`, preencher `agente`, atualizar `atualizada`, registrar o andamento.
- Só mover para `concluidas/` com **Resultado** preenchido. Nunca apagar tarefas.
- Ler `sessoes/` e as tarefas em andamento antes de começar; ler `regras/` antes de mexer em regra de negócio.
- Nunca gravar segredos. Modelo de tarefa: `modelos/tarefa.md`.

## Projetos (galhos)

Cada projeto tem o próprio repositório Git; a guilda guarda só o registro (ficha, contexto,
missões com `projeto: <nome>`, resumos de sessão). No repositório do projeto vão apenas
`README.md` e `AGENTS.md` de qualidade (modelos em `modelos/projeto/`).
Para adotar: `node adopt.mjs --base "<base>" --nome <projeto> --pasta "<pasta do projeto>"`
(pergunta o que faltar; nunca sobrescreve arquivos nem mexe no `.gitignore` do projeto).

## Dois repositórios

- **Este (público):** lógica genérica, instalador e painel; sem dados pessoais.
- **Base (privado):** tarefas, sessões, decisões e projetos reais da pessoa.
Ao atualizar design, regra do HERDR ou lógica, atualizar os dois e copiar o `AGENTS.md` da base
para `template/AGENTS.md`.

## Grimório de Skills (painel)

O painel **Grimório** lista as skills instaladas na máquina (Claude, Codex, pasta comum `~/.agents/skills`
e plugins), com busca, filtros (Claude, Codex, Plugins, Compartilhadas) e a origem de cada uma; a mesma
skill presente em mais de uma IA aparece como "⇄ compartilhada". É instalado pelo `install.mjs`
(`herdr/skills-menu/`) e lê as skills e, no botão "⇄ Usar também no Codex/Claude", compartilha uma skill com a outra IA (`share.mjs`: link para skills pessoais, cópia para as de plugin; nunca sobrescreve).

### Central de skills (opcional)

Nada de skills ou plugins é instalado ou exigido pela guilda: cada pessoa usa o que já tem, e o Grimório
só lista. Instalar mais fica na máquina da pessoa. A **Central automática** é opcional, por máquina e
desligada por padrão (botão no Grimório; `sync.mjs --auto on|off`, preferência em
`<herdr>/data/skills-menu/preferencias.json`). Ligada, o `sync.mjs` move as skills pessoais novas para
`<base>/skills/` e cria os links; detalhes em `template/skills/README.md`. Não instale skills nem plugins
sem a pessoa pedir.

## Laboratório do Alquimista (criar skills e plugins)

Painel `herdr/lab-menu/`: explica o que é uma skill e um plugin (o que contém, para que serve, quando usar), guarda o
rascunho em `laboratorio/rascunhos/` da base e abre uma IA (Claude ou Codex) que segue `laboratorio/roteiro-ritual.md`:
uma pergunta por vez, melhorias a cada versão e geração só após aprovação. Skill vai para `skills/<nome>/` (o Grimório liga
nas IAs); plugin para `plugins/<nome>/`. Os guias vêm de `template/laboratorio/`.
