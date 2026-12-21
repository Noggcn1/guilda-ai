# Manual: testar no navegador com o Claude in Chrome (opcional, por pessoa)

O Claude Code controla o seu Chrome (ou Edge) por uma extensão: abre páginas, clica, preenche formulários, lê o console
e tira capturas. Serve para testar telas e fluxos de verdade, na sua máquina, com as suas sessões já abertas.
Fonte: <https://code.claude.com/docs/en/chrome>.

## 1. Requisitos

- Chrome ou Edge (outro Chromium também serve). Não funciona no WSL.
- Extensão **Claude in Chrome**, versão 1.0.36 ou mais nova (Chrome Web Store).
- Claude Code atualizado e login direto na conta da Anthropic. Com chave de API, `claude setup-token` ou provedores
  como Bedrock e Foundry a integração fica desligada.

## 2. Ligar

1. Instale a extensão pela Chrome Web Store e entre com a mesma conta do Claude Code. **Só a pessoa instala**: nenhuma IA
   instala extensão por conta própria.
2. Abra o Claude Code com `claude --chrome` (ou, numa sessão já aberta, digite `/chrome` e escolha conectar).
3. Se o Claude não achar a extensão: confira em `chrome://extensions`, rode `claude --version`, use `/chrome` e
   **Reconnect extension**. Reiniciar o Chrome depois da primeira instalação costuma resolver.
4. Para deixar ligado em toda sessão, ative o padrão em `/chrome`. Isso aumenta o uso de contexto; sem isso, use
   `claude --chrome` só quando for testar.

## 3. Como usar na guilda

Peça em linguagem natural: "abra a staging, entre em Meus cursos e confira se o botão Desistir aparece; veja se há erro
no console". O Claude abre uma aba nova, navega, lê a página e o console e responde com o que viu.

Registre na missão (Andamento) o que foi testado e o resultado. **Capturas e logs com dados de cliente não vão para a
pasta da guilda.**

## 4. Regra de uso

- **Ler e navegar à vontade em ambiente de teste ou staging.**
- **Pedir confirmação antes de enviar formulário, comprar, apagar, publicar ou mexer em produção.**
- **A pessoa faz o login.** Senhas, códigos e chaves não passam pela IA e não são gravados em nenhum arquivo da guilda.
- Só com a pessoa presente: a IA age na sessão do seu navegador, com os acessos que ele já tem.
- Prefira uma janela ou perfil do navegador só de testes, sem contas pessoais abertas.
