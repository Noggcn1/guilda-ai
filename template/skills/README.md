# Skills (central da guilda)

Aqui ficam as skills **pessoais** de todas as IAs (uma pasta por skill, com `SKILL.md`). As IAs usam
links para cá (`~/.claude/skills/<nome>` e `~/.codex/skills/<nome>`), então existe uma cópia só.

- O Grimório (painel do HERDR) move para cá as skills pessoais que aparecem em `~/.claude/skills` ou `~/.codex/skills`.
- Skills "universais" (✓) ganham link nas duas IAs sozinhas. As ⚠ (recursos de uma IA só) ficam
  pendentes até você aprovar no Grimório.
- `registro.json` guarda o estado por IA (ativa, pendente ou desativada). Para impedir que uma skill
  volte a ser ligada numa IA, ponha o nome em `desativadas`: `{ "desativadas": { "nome": ["codex"] } }`.
- Skills de plugin e as sincronizadas da conta não ficam aqui (o plugin/conta reescreve a pasta).
