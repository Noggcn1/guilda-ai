# Manual: conectar o MCP do Notion (Claude Code e Codex)

Servidor MCP oficial e remoto do Notion: `https://mcp.notion.com/mcp`. O login é OAuth pelo navegador, sem token no
repositório. Opcional, por pessoa.

## 1. Ligar no Claude Code

```bash
claude mcp add --transport http notion --scope user https://mcp.notion.com/mcp
```

Numa sessão do Claude, digite `/mcp`, escolha `notion` e **Authenticate** (abre o navegador; escolha o workspace e as
páginas que a IA pode ver). Confira com `claude mcp list`.

## 2. Ligar no Codex

Faça cópia de `~/.codex/config.toml` e acrescente:

```toml
[mcp_servers.notion]
url = "https://mcp.notion.com/mcp"
```

Depois rode `codex mcp login notion`, autorize no navegador e confira com `codex mcp list`.

## 3. Regra de uso

Ler e buscar à vontade; **pedir confirmação antes de criar, alterar, mover ou apagar páginas**. Só dê acesso às páginas
necessárias. Conteúdo com segredos ou dados de cliente nunca vai para a pasta da guilda.
