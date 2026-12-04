# guilda-ai

Skill + modelo da **Guilda AI**: uma pasta de tarefas, regras e contexto compartilhada entre
IAs (Claude, Codex e outras), com o painel visual **Salão da Guilda** do HERDR (quadro de missões, fundo temático, fonte do terminal).

## Uso

```
git clone https://github.com/Noggcn1/guilda-ai.git
cd guilda-ai
node install.mjs        # pergunta onde ficará a base
```

Ou com argumentos: `node install.mjs --base "/caminho/da/base" [--herdr "~/.config/herdr-app"] [--sem-herdr] [--instalar-herdr] [--sem-ligar]`.

O passo `ligar.mjs` (pule com `--sem-ligar`) faz as regras valerem também em projetos e worktrees: acrescenta uma linha curta nas instruções globais do Claude e do Codex e libera a base para o Claude gravar a partir de outra pasta. Pode rodar sozinho: `node ligar.mjs --base "<base>"`.

Para usar como skill do Claude Code, copie/clone este repositório em `~/.claude/skills/guilda-ai`.

## Conteúdo

- `SKILL.md` — instruções da skill.
- `install.mjs` — instalador (pergunta o local da base; nenhum caminho fixo).
- `ligar.mjs` — liga o Claude e o Codex à guilda em qualquer pasta (chamado pelo instalador).
- `adopt.mjs` — adota um projeto (ficha na guilda + README/AGENTS.md no projeto).
- `template/` — estrutura da base (AGENTS.md, CLAUDE.md, tarefas, regras, contexto, sessões).
- `modelos/` — modelos de tarefa e de README/AGENTS.md de projeto.
- `herdr/guild-menu/` — mod do HERDR com o quadro visual.
- `herdr/skills-menu/` — painel Grimório: lista as skills (Claude, Codex, plugins), mostra compatibilidade, compartilha entre IAs e mantém a central (`sync.mjs`) na base. O `register.mjs` o coloca no layout e na barra de abas.
- `herdr/lab-menu/` — painel Laboratório do Alquimista: cria skills e plugins com uma IA conduzindo o ritual (perguntas, melhorias, geração). Guias e roteiro em `template/laboratorio/`.
- `herdr/register-panels.mjs` — registra Grimório e Laboratório no layout e na barra de abas (idempotente).

Este repositório não contém tarefas, sessões nem links pessoais.
