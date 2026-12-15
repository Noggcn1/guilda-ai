# guilda-ai — regras para agentes

Leia o `README.md` primeiro. Este arquivo vale sem nenhum outro contexto externo.

## O que é este repositório
Skill pública da Guilda AI: modelo da base, instalador, adoção de projetos e o painel
"Salão da Guilda" do HERDR. Contém só lógica genérica. **Nunca** coloque aqui tarefas, sessões,
links ou dados pessoais: isso vive na base privada do usuário.

## Idioma e tom
- Português do Brasil, com acentuação correta. Identificadores e comandos no original.

## Comandos
- Instalar a base e o painel: `node install.mjs --base "<pasta>" [--herdr "<herdr-app>"] [--sem-herdr]`
- Adotar um projeto: `node adopt.mjs --base "<base>" --nome <projeto> --pasta "<projeto>"`
- Checar o painel: `herdr-app check "<herdr-app>/mods/guild-menu"`
- Testar o quadro sem o HERDR: `GUILDA_DIR=<pasta> node herdr/guild-menu/board.mjs [list|add|set|move]`

## Estrutura
- `template/` — copiado para a base (AGENTS.md, CLAUDE.md, pastas). `template/AGENTS.md` é cópia do
  `AGENTS.md` da base: mantenha igual.
- `modelos/` — modelos de tarefa e de README/AGENTS.md de projeto.
- `herdr/guild-menu/` — mod do painel. Os marcadores `__GUILDA_DIR__` e `__CLOUD_CWD__` são
  trocados pelo instalador; não coloque caminhos fixos.

## Jev e estrelas
- Sem modelo mais alto fixo para analisar: o nível é sempre por estrela (★1 a ★5); o Jev (`board.mjs jev`) sugere e a
  tabela "Dificuldade → modelo e fluxo" do `template/AGENTS.md` dá o modelo. Sem Jev, vale o nível da missão.
- Skills da missão: `board.mjs jev` também escolhe até 6 skills (pré-filtro local em `regras/skills-uso.md` da base);
  o "quando usar" e as folhas 🍃/🍂/⬜ ficam nesse arquivo, lido e gravado por `herdr/skills-menu/uso.mjs`
  (`docs/manual-skills-uso.md`). A chamada ao Jev é comum: `herdr/guild-menu/jev.mjs`.
- Manuais passo a passo (sem dados pessoais): `docs/manual-jev-openrouter.md`, `docs/manual-mcp-discord.md`, `docs/manual-clickup-mcp.md` e `docs/manual-icone-herdr.md`
  (ícone Solarius e script de troca em `herdr/icone/`).

## Armadilhas
- No Windows, `fs.cpSync` derruba o Node: use a cópia manual do `install.mjs`.
- Ao editar o `main.js`, reinstale com `install.mjs` e rode o `check`; o HERDR aplica o mod ao reiniciar (`herdr-app do app.restart`).
- Nunca sobrescreva arquivos do usuário (base ou projeto): os scripts só criam o que falta.

## Antes de terminar
- [ ] `node --check` nos `.mjs` e `herdr-app check` passando
- [ ] `template/AGENTS.md` igual ao `AGENTS.md` da base
- [ ] Sem dados pessoais (nomes, e-mails, links do claude.ai)
- [ ] Commit e push aqui **e** na base privada quando a regra ou o dado mudaram nos dois
