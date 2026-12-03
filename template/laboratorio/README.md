# Laboratório do Alquimista

Aqui nascem as **skills** e os **plugins** da guilda. O painel "Laboratório" do HERDR abre uma IA que
conduz um *ritual*: faz perguntas, propõe melhorias, mostra versões e só gera os arquivos quando a
pessoa aprova.

| Arquivo | Para quê |
| --- | --- |
| `guia-skill.md` | O que é uma skill, o que contém, para que serve, boas práticas |
| `guia-plugin.md` | O que é um plugin, o que contém, quando usar em vez de skill |
| `roteiro-ritual.md` | O passo a passo que a IA segue com a pessoa |
| `rascunhos/` | Um arquivo por criação (ideia, perguntas e respostas, versões, resultado) |

Onde fica o resultado:
- **Skill:** `skills/<nome>/` (a central; o Grimório liga nas IAs sozinho quando for universal).
- **Plugin:** `plugins/<nome>/` (versionado na base privada; a IA explica como instalar e testar).

Rascunho (frontmatter): `nome`, `tipo` (skill | plugin), `ias` (sempre `ambas`: tudo é universal),
`status` (ritual | gerada), `criada`, `atualizada`. Quem gerar o resultado muda `status` para `gerada`.
