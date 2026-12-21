# guilda-ai

Skill + modelo da **Guilda AI**: uma pasta de tarefas, regras e contexto compartilhada entre
IAs (Claude, Codex e outras), com o painel visual **Salão da Guilda** do HERDR (quadro de missões, fundo temático, fonte do terminal).

## Pré-requisitos: instalar as IAs

A guilda funciona com as IAs de linha de comando que você já usa; nenhuma é obrigatória e o instalador não instala nenhuma por conta própria. Precisa de [Node.js](https://nodejs.org) (LTS) e [Git](https://git-scm.com). Para instalar:

| IA | Instalar | Iniciar |
| --- | --- | --- |
| Claude Code | Windows (PowerShell): `irm https://claude.ai/install.ps1 \| iex` · macOS/Linux: `curl -fsSL https://claude.ai/install.sh \| bash` · ou `npm install -g @anthropic-ai/claude-code` | `claude` |
| Codex (OpenAI) | `npm install -g @openai/codex` | `codex` |
| Gemini CLI (Google) | `npm install -g @google/gemini-cli` | `gemini` |

Cada uma pede login na primeira vez. Outras IAs que leiam um `AGENTS.md` também servem: basta abri-las na pasta da base. Confira os comandos na documentação oficial de cada ferramenta, porque podem mudar. Só o Claude e o Codex são ligados automaticamente pelo `ligar.mjs`; nas demais, peça para ler `AGENTS.md` da base.

> **Abrir o HERDR:** abra pelo menu Iniciar, não de dentro de uma sessão do Claude/Codex. O instalador já abre com o ambiente limpo; se o HERDR herdar `CLAUDE_CODE_CHILD_SESSION`, o Claude dentro dele não aparece como agente ("No agents"). Se acontecer, feche o HERDR e abra de novo pelo menu Iniciar.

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
- `herdr/guild-menu/` — mod do HERDR com o quadro visual. Tem o botão **📜 Documentos**: lista os arquivos que as IAs geram (`documentos/<missão>/`), agrupados pela missão que mandou construir, e abre ao clique.
- `herdr/skills-menu/` — painel Grimório: lista as skills (Claude, Codex, plugins), mostra compatibilidade, compartilha entre IAs e mantém a central (`sync.mjs`) na base e o "quando usar" de cada skill com folhas 🍃/🍂/⬜ (`uso.mjs`, `regras/skills-uso.md`). O `register.mjs` o coloca no layout e na barra de abas.
- `herdr/lab-menu/` — painel Laboratório do Alquimista: cria skills e plugins com uma IA conduzindo o ritual (perguntas, melhorias, geração). Guias e roteiro em `template/laboratorio/`.
- `herdr/forja-menu/` — painel Forja do Ferreiro (⚒): catálogo dos manuais de `docs/` (MCP, Git, Claude/Codex, ícone) com botão para abrir o manual ou uma IA que guia a instalação.
- `herdr/register-panels.mjs` — registra Grimório e Laboratório no layout e na barra de abas (idempotente).
- `herdr/aplicar-patches.mjs` — aplica (idempotente, com backup) as personalizações do layout Traveler: `traveler-agents` (cartão do herói, HP/SP, copia também `statusline.mjs` e `codex-limits.mjs`), `traveler-tabs` (retratos nas abas acompanham o personagem do agente) e `traveler-spaces` (imagem do espaço menor (48 px), sempre um lugar (nunca um personagem), trocável com um clique, e fonte pixelada). O `install.mjs` chama este script; precisa do git no PATH.
- `herdr/register-panels.mjs` também **remove o Inbox** do layout traveler (ele falha ao criar a pasta no Windows) e deixa o Salão como painel inicial.

Este repositório não contém tarefas, sessões nem links pessoais.

## Skills recomendadas

O instalador baixa dos repositórios oficiais (não vêm copiadas nesta skill) e liga em `~/.claude/skills` e `~/.codex/skills`:

- [skill-creator](https://github.com/anthropics/skills/tree/main/skills/skill-creator) (Anthropic, Apache 2.0): criar e melhorar skills; o Laboratório usa no ritual.
- [codebase-to-course](https://github.com/zarazhangrui/codebase-to-course): transforma um código em curso interativo em HTML.
- [diagram-design](https://github.com/cathrynlavery/diagram-design) (MIT): desenho de diagramas (arquitetura, fluxo, sequência, ER...).

Rodar à parte: `node skills-extras.mjs --base "<pasta da base>"`. Pular no instalador: `--sem-skills-extras`.

## Missão em duas fases

A missão Solo nasce com análise e plano no nível que o Jev der ao plano (skill opcional `jev-openrouter`; sem ela, no nível da missão) e execução numa thread nova e leve, no máximo no modelo do ★3 (ver AGENTS.md, "Duas fases"). O nível é sempre por estrela (★1 a ★5) sugerida pelo Jev; não há modelo mais alto fixo.

## Manuais

- [Conectar o Jev pelo OpenRouter](docs/manual-jev-openrouter.md)
- [Uso das skills: folhas no Grimório e escolha pelo Jev](docs/manual-skills-uso.md)
- [Conectar o MCP do Discord](docs/manual-mcp-discord.md)
- [Conectar o MCP do ClickUp](docs/manual-clickup-mcp.md)
- [Testar no navegador com o Claude in Chrome](docs/manual-claude-chrome.md)
- [Gravar reuniões com o Meetily Community](docs/manual-meetily.md)
- [Trocar o ícone do HERDR pelo Solarius](docs/manual-icone-herdr.md) (arquivos em `herdr/icone/`)

## Operação e atualização

O Gemini tem suporte manual. Abra a CLI na base e peça que leia AGENTS.md. O Herói e o Grimório integram Claude e Codex.

Na instalação, --base-remoto aceita a URL da base sem credenciais. O [Jev](docs/manual-jev-openrouter.md) é opcional e exige consentimento. Consulte também o [MCP do GitHub](docs/manual-github-mcp.md).

Execute `node atualizar.mjs --base "<base>"` na branch main limpa para consultar a versão e o histórico. Repita com --aceitar e --herdr "<herdr-app>" ou --sem-herdr. O atualizador faz backup das regras intactas. Se forem personalizadas ou não houver hash anterior, revise AGENTS.md.novo e integre as diferenças. Para instalações anteriores à primeira versão, atualize primeiro o clone limpo com git pull --ff-only.

Use `node adopt.mjs --base "<base>" --pasta "<projeto>" --nome projeto --docs guia` ou --docs completo. Repita com --verificar para conferir os documentos do perfil. O comando retorna 1 se faltar conteúdo. Na retomada, ofereça o mapa Graphify se disponível e registre data e commit ou recusa na ficha.
