# Manual: conectar o MCP do ClickUp (Claude Code e Codex)

Servidor MCP oficial do ClickUp (beta): `https://mcp.clickup.com/mcp`. O login é OAuth pelo navegador
(não aceita chave de API), então nenhum token fica em arquivo. Opcional, por pessoa.

## 1. Ligar no Claude Code

```bash
claude mcp add --transport http clickup --scope user https://mcp.clickup.com/mcp
```

Numa sessão do Claude, digite `/mcp`, escolha `clickup` e **Authenticate** (abre o navegador; autorize o workspace).
Confira com `claude mcp list` (deve aparecer `clickup` conectado).

## 2. Ligar no Codex

Faça uma cópia de `~/.codex/config.toml` e acrescente:

```toml
[mcp_servers.clickup]
url = "https://mcp.clickup.com/mcp"
```

Depois rode `codex mcp login clickup` (OAuth no navegador). Se a sua versão do Codex exigir uma opção para
MCP remoto/OAuth, ative-a conforme a documentação dela.

## 3. Regra de uso

Ler à vontade; **pedir confirmação antes de criar, alterar, mover ou comentar tarefas** (o MCP do ClickUp escreve).
Para testar, peça só leitura (listar workspaces e espaços).
