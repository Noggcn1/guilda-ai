# Skills (central da guilda)

Aqui ficam as skills **pessoais** de todas as IAs (uma pasta por skill, com `SKILL.md`). As IAs usam
links para cá (`~/.claude/skills/<nome>` e `~/.codex/skills/<nome>`), então existe uma cópia só.

- O Grimório (painel do HERDR) move para cá as skills pessoais que aparecem em `~/.claude/skills` ou `~/.codex/skills`.
- Skills "universais" (✓) ganham link nas duas IAs sozinhas. As ⚠ (recursos de uma IA só) ficam
  pendentes até você aprovar no Grimório.
- Na linha de Claude ou Codex, clique em **Desativar** para remover o link daquela IA e tirar
  a entrada da lista principal. Abra o filtro **Desativadas** e clique em **Reativar** para
  recriar o link para a skill na central.
- `registro.json` guarda o estado por IA (ativa, pendente ou desativada) e a preferência em
  `desativadas`. O Grimório respeita essa preferência quando atualiza a lista.
- Skills de plugin e as sincronizadas da conta não ficam aqui (o plugin/conta reescreve a pasta).
