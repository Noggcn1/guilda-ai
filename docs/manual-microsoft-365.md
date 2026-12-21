# Manual: conectar o Microsoft 365 (Outlook, Teams, SharePoint)

Opcional, por pessoa. O login é da pessoa: senha, código e chave nunca passam pela IA nem vão para a guilda.

## 1. No Claude

1. Abra as configurações do Claude e vá em **Connectors** (Conectores).
2. Escolha **Microsoft 365** e use **Connect**; entre com a conta da empresa no navegador.
3. Se aparecer "precisa de aprovação do administrador", peça ao admin do Microsoft 365 da sua empresa para autorizar o conector
   (é uma regra do tenant, não do Claude).
4. Teste pedindo algo só de leitura: "liste meus próximos 3 eventos do calendário".

## 2. No Codex

O Codex só usa o Microsoft 365 se houver um servidor MCP dele disponível para a sua conta. Se a sua empresa fornece um,
acrescente em `~/.codex/config.toml` (faça cópia antes) uma seção `[mcp_servers.<nome>]` com a `url` informada e rode
`codex mcp login <nome>`. Sem servidor MCP, use o Claude para essa parte (não verificado: confira a documentação atual).

## 3. Regra de uso

Ler e buscar à vontade; **pedir confirmação antes de enviar e-mail ou mensagem do Teams, criar ou alterar evento,
apagar ou mover arquivo no SharePoint**. Prefira rascunho a envio direto. Nada de conteúdo de e-mail ou arquivo de cliente
vai para esta pasta.
