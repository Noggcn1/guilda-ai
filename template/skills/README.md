# Skills (central da guilda, opcional)

Nada aqui é obrigatório. Cada pessoa usa as skills e plugins que já tem na máquina, e o Grimório
(painel do HERDR) apenas lista o que existe em cada IA. Instalar mais fica só na máquina da pessoa.

Esta pasta só é usada se a pessoa ligar a **Central automática** no Grimório (vale por máquina,
desligada por padrão). Com ela ligada:

- as skills **pessoais** novas de `~/.claude/skills` ou `~/.codex/skills` vêm para cá (uma pasta
  por skill, com `SKILL.md`) e as IAs usam links para cá, então existe uma cópia só;
- as "universais" (✓) ganham link nas duas IAs; as ⚠ (recursos de uma IA só) ficam pendentes até
  a pessoa aprovar no Grimório;
- **Desativar** remove o link daquela IA; **Reativar**, no filtro Desativadas, recria;
- `registro.json` guarda o estado por IA e as desativadas;
- skills de plugin e as sincronizadas da conta nunca vêm para cá.

Desligar a central não desfaz nada: o que já está aqui continua ligado.
