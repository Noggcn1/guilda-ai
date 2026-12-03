# Guia: o que é um plugin

**Um plugin é um pacote que reúne várias peças de extensão de uma IA para instalar de uma vez**:
skills, comandos, agentes (subagentes), hooks (ações automáticas) e conexões (servidores MCP).

## Skill ou plugin?
| Quero... | Use |
| --- | --- |
| Ensinar um jeito de fazer **uma** coisa | **Skill** |
| Juntar várias skills + comandos/hooks/conexões num pacote só | **Plugin** |
| Executar algo automaticamente em eventos (antes/depois de uma ferramenta, ao parar) | Plugin com **hooks** |
| Conectar a um serviço externo (API, banco, app) | Plugin com **MCP** |
| Distribuir para outras pessoas ou máquinas com versão | **Plugin** (via marketplace/repositório) |

Regra prática: comece por uma skill. Vire plugin quando precisar de mais de uma peça ou de distribuição.

## O que contém (a forma depende da IA)
**Claude Code**
```
meu-plugin/
├── .claude-plugin/plugin.json   (name, description, version, author)
├── skills/<skill>/SKILL.md      (opcional)
├── commands/*.md                (opcional) comandos de barra
├── agents/*.md                  (opcional) subagentes
├── hooks/hooks.json             (opcional)
└── .mcp.json                    (opcional) servidores MCP
```
Testar sem instalar: `claude --plugin-dir <pasta do plugin>`. Distribuir: repositório Git com
`.claude-plugin/marketplace.json`.

**Codex**
```
meu-plugin/
├── .codex-plugin/plugin.json    (name, version, e opcionalmente hooks)
├── skills/<skill>/SKILL.md      (opcional)
├── .mcp.json                    (opcional)
└── scripts/                     (opcional)
```

> Os formatos mudam com as versões. **Antes de gerar**, olhe plugins reais já instalados nesta máquina
> como referência: `~/.claude/plugins/marketplaces/*/plugins/*` (Claude) e
> `~/.codex/plugins/cache/*/*/*` (Codex), e confirme na documentação oficial.

## Boas práticas
- Um plugin com um tema claro e um nome curto em minúsculas com hífens.
- `description` honesta no `plugin.json`; versão semântica (`1.0.0`).
- Skills dentro do plugin seguem o `guia-skill.md`.
- Hooks e MCP executam código: explique o que fazem e peça aprovação antes de ativar.
- Sem segredos no pacote; configurações sensíveis vão por variável de ambiente.
- Um plugin pensado para as duas IAs normalmente é **um pacote por IA**, compartilhando as mesmas skills.
