# Manual: conectar o MCP do Discord (Claude Code e Codex)

Passo a passo para que o Claude Code e o Codex leiam e enviem mensagens num servidor do Discord pelo MCP
`@taeraekim/discord-mcp` (versão fixada `1.2.0`). Nenhum dado pessoal ou token vai neste arquivo.

## 1. Criar o bot no Discord

1. Abra o [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** → dê um nome.
2. Menu **Bot** → **Reset Token** → copie o token (ele só aparece uma vez). Guarde num gerenciador de senhas.
3. Ainda em **Bot**, ligue os *Privileged Gateway Intents*: **Message Content Intent** e **Server Members Intent**.
4. Menu **OAuth2 → URL Generator**: marque o escopo `bot` e as permissões que vai usar (Ver canais, Ler histórico,
   Enviar mensagens; adicione outras só se precisar). Abra a URL gerada e convide o bot para o seu servidor.

## 2. Guardar o token como variável de ambiente (nunca em arquivo)

Windows (PowerShell, variável do usuário):

```powershell
[Environment]::SetEnvironmentVariable("DISCORD_TOKEN", "<cole-o-token>", "User")
```

Linux/macOS: exporte `DISCORD_TOKEN` no perfil do shell ou use um gerenciador de segredos.
Feche e reabra o terminal (e o HERDR) para que os programas vejam a variável.

## 3. Ligar no Claude Code

```bash
# Windows
claude mcp add discord --scope user -- cmd /c npx -y @taeraekim/discord-mcp@1.2.0
# Linux/macOS
claude mcp add discord --scope user -- npx -y @taeraekim/discord-mcp@1.2.0
```

O servidor lê `DISCORD_TOKEN` do ambiente. Confira com `claude mcp list` (deve aparecer `discord ✓`).

## 4. Ligar no Codex

Em `~/.codex/config.toml`:

```toml
[mcp_servers.discord]
command = "cmd"                       # Linux/macOS: "npx"
args = ["/c", "npx", "-y", "@taeraekim/discord-mcp@1.2.0"]   # Linux/macOS: ["-y", "@taeraekim/discord-mcp@1.2.0"]
env_vars = ["DISCORD_TOKEN"]          # repassa a variável; o token não fica no arquivo
```

## 5. Testar

Numa sessão nova, peça: "liste os canais do servidor" e depois "envie 'teste' no canal #<canal>".
As ferramentas aparecem como `mcp__discord__list_channels`, `read_messages`, `send_message` etc.

## Segurança

- Fixe a versão do pacote (`@1.2.0`) e revise o código antes de subir de versão.
- Dê ao bot só as permissões necessárias; servidores de teste primeiro.
- Se o token aparecer em log, conversa ou commit, troque-o no Portal (**Reset Token**) e atualize a variável.
