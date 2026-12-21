# 1.6.0 — 2026-12-21

Novo painel **Forja do Ferreiro** (⚒, ícone de bigorna próprio na barra de cima): catálogo dos manuais de instalação e conexão (ClickUp, Microsoft 365, Notion, Discord, GitHub, Git, Claude Code e Codex, Claude in Chrome, Meetily, Jev, ícone do HERDR, skills). Cada item abre o manual ou uma aba do Claude ou do Codex que guia a instalação pedindo o seu ok. Manuais novos: Microsoft 365, Notion, Git e GitHub CLI, instalar Claude Code e Codex. `register-panels.mjs` aceita ícone `.svg` só com desenho.

# 1.5.1 — 2026-12-21

Corrige Documentos (📜) e Reuniões (🎙) abrindo o Salão: o `guild-menu` lê `props()?.view` (as props do layout não chegam pelo argumento do `init`).

# 1.5.0 — 2026-12-21

Documentos (📜) e Reuniões (🎙) saem do cabeçalho do Salão e ganham botão próprio na barra de cima, ao lado das espadas (`register-panels.mjs`, mod `guild-menu` com `props.view`). Reuniões: botão para abrir o Meetily e lista em cartões que quebram linha em tela estreita, com data, tamanho e pasta.

# 1.4.0 — 2026-12-21

Testes no navegador com o Claude in Chrome (opcional): manual de instalação e uso, e regra de confirmação no `AGENTS.md`. Inclui a lista de reuniões do Meetily no Salão (1.3.x) e o manual `docs/manual-meetily.md`, que indica o Meetily Community como edição preferida.

# 1.3.0 — 2026-12-18

Triagem mensurável: registro de p no Andamento, veredito da pessoa (`triagem-nota`), `triagem-relatorio` com sugestão de cortes e linha opcional `resumo-jev:` na ficha do projeto.

# 1.2.0 — 2026-12-18

Pedido mais claro para o Jev: Contexto guiado na missão (situação, o que mudar, ambiente, como conferir), texto da triagem rotulado e sem campos vazios, e `board.mjs triagem <arquivo>` para reconferir depois de preencher.

# 1.1.0 — 2026-12-18

Triagem do Jev (falta de informação e risco), hook de pre-commit contra segredos, sessões do Claude guardadas por 365 dias e regras de fonte e origem das decisões.

# 1.0.0 — 2026-12-15

Aprovação de planos Solo, seleção local de skills, consentimento do Jev, validação de conclusão, origem no cartão, atualização com preservação de regras e perfis de documentação.
