# Cartão do herói (traveler-agents)

Personalizações da guilda no mod `traveler-agents` do layout Traveler do HERDR
([herdr-traveler](https://github.com/franky5440-afk/herdr-traveler), licença Apache 2.0). O patch
parte do `main.js` e do `lib.js` originais desse repositório.

- **HP** = quanto sobra da cota semanal · **SP** = quanto sobra da janela de 5 horas (Claude e Codex).
- Status em estilo jogo (Na Taverna, Em missão, Descansando…), troca de personagem e bordas por estado.
- **Modelo e nível no cartão**, com letra maior: no Claude troca na mesma conversa (`/model`, `/effort`);
  no Codex, "Aplicar" reabre a aba com `codex resume --last` no modelo e nível escolhidos.
- **🪙 Gasto da sessão** no rodapé do cartão: % da janela de 5h que a sessão gastou e o total de tokens (Claude: desta aba; Codex: sessão mais recente). A statusLine também mostra isso no fim de cada resposta do Claude, e o aviso de thread concluída leva o gasto dela.
- **Guia de modelos** no 📖 ao lado do nome de cada personagem, numa janela modal (mod `model-guide`, instalado pelo `install.mjs`) e só da IA dele (Claude ou Codex): qual modelo e nível usar por dificuldade, do mais leve ao mais forte.
- **Abas de missão** (abertas pelo ⚔ Herói do Salão da Guilda): o seletor fica travado (🔒), porque o
  nível segue a dificuldade da missão. Em abas normais a troca é livre.

Arquivos:
- `traveler-agents.patch` — mudanças no `main.js` e no `lib.js`.
- `statusline.mjs` — statusLine do Claude Code que grava os números do cartão.
- `codex-limits.mjs` — lê limites, modelo e nível do Codex em `~/.codex/sessions`.

Aplicar: `node herdr/aplicar-patches.mjs` (o `install.mjs` já faz isto, inclusive copiar `statusline.mjs` e `codex-limits.mjs`; sem o `codex-limits.mjs` as barras HP/SP do Codex ficam em "—"). À mão, na pasta `mods/traveler-agents` do herdr-app, com os arquivos originais:
```
cp statusline.mjs codex-limits.mjs <herdr-app>/mods/traveler-agents/
cd <herdr-app>/mods/traveler-agents && patch -p1 < <este-repo>/herdr/traveler-agents/traveler-agents.patch
```
No Claude Code, aponte a statusLine para o script (`~/.claude/settings.json`):
```json
"statusLine": { "type": "command", "command": "node \"<herdr-app>/mods/traveler-agents/statusline.mjs\"" }
```
Se o HERDR atualizar o `traveler-agents`, reaplique o patch.

O patch foi regenerado contra o herdr-traveler `c238029` (que já traz `watchFolder`/`watch()`); confira com `git apply --check -p1 traveler-agents.patch` dentro de `mods/traveler-agents`. O `.gitattributes` mantém o `.patch` em LF (com CRLF o `git apply` falha no Windows).

O cartão do Codex não lê o arquivo de sessão do statusLine (que é do Claude), e sem sessão gravada o `codex-limits.mjs` usa o modelo e o nível do `config.toml` (ou o primeiro modelo do cache).
