# HP/SP do Codex no cartão do personagem

O mod `traveler-agents` (do layout do HERDR) só mostrava HP/SP para o Claude, porque o Codex não
tem `statusLine`. Esta adaptação lê os limites do Codex nos arquivos de sessão dele:

- **HP** = semana (janela de 7 dias) · **SP** = janela de 5 horas, como no Claude.
- `codex-limits.mjs` lê o último `rate_limits` de `~/.codex/sessions/**.jsonl`.
- `codex-hp-sp.patch` altera o `main.js` do `traveler-agents` para chamar o script a cada 30 s.

Aplicar (na pasta `mods/traveler-agents` do herdr-app):
```
cp codex-limits.mjs <herdr-app>/mods/traveler-agents/
cd <herdr-app>/mods/traveler-agents && patch -p1 < <este-repo>/herdr/traveler-agents/codex-hp-sp.patch
```
Se o HERDR atualizar o `traveler-agents`, reaplique. Os números são os do último uso do Codex.
