# Manual: uso das skills (folhas no Grimório e escolha pelo Jev)

Cada skill instalada ganha um "quando usar" definido pela guilda, e não só pela descrição do autor. Com isso, cada
missão ou thread carrega no início só as skills que ajudam, e o resto não gasta tokens. Nenhuma chave ou dado pessoal
vai neste arquivo.

## 1. Onde fica

Tudo fica em um arquivo da base: `regras/skills-uso.md`, uma seção por skill (a chave é o `name` do `SKILL.md`):

```markdown
## ponytail
- estado: confirmado
- quando usar: tarefas de código; quer a menor mudança que resolve.
- quando não usar: textos, documentos, pesquisa.
- tipos: correcao, melhoria, task
- areas: codigo
- palavras: refatorar, bug, simplificar
```

- `tipos`: os do quadro (task, estudo, analise, correcao, melhoria).
- `areas`: codigo, revisao, documentos, design, diagrama, dados, pesquisa, web, ensino, skills, planejamento.
- `palavras`: termos que, se aparecerem no título, no objetivo ou no contexto da missão, puxam a skill para a lista.

Dá para editar o arquivo à mão: campos faltando ou fora de ordem são aceitos.

## 2. As folhas no Grimório

| Folha | Estado | Conta nas recomendações? |
|---|---|---|
| 🍃 verde | `confirmado`: você revisou | sim |
| 🍂 amarela | `sugerido`: o Jev classificou, falta revisar | sim |
| ⬜ branca | sem seção no arquivo | não |

Só você confirma uma folha. Nenhuma IA muda `estado` para `confirmado`.

## 3. Editar e confirmar

1. Abra o **📖 Grimório** no HERDR.
2. Clique na folha da linha (ou abra a linha e use **Definir/Revisar/Editar uso**).
3. Preencha **Quando usar**, **Quando não usar**, **Tipos**, **Áreas** e **Palavras-chave** (separe as listas por vírgula).
4. **✓ Confirmar** grava no arquivo com a folha verde.

Na linha aberta aparece o resumo do uso (quando usar, tipos e áreas). A busca do Grimório também procura no
"quando usar".

## 4. Sugestão do Jev (folha amarela)

O Jev só julga, não escreve texto: ele recebe o nome, a descrição e o começo do `SKILL.md` (nunca o arquivo inteiro)
e responde, para cada tipo e cada área, se a skill ajuda (probabilidade ≥ 0,6 marca). O "quando usar" vem da
primeira frase da descrição do autor, e as palavras-chave são tiradas do nome e da descrição. Você refina ao confirmar.

- **Uma skill:** botão **🔮 Sugerir com o Jev** no editor de uma skill com folha branca.
- **Em lote:** filtro **⬜ Sem folha** e o botão **🔮 Sugerir em lote (N)** no topo. O lote pega só as skills sem
  folha que não vêm de plugin (as de plugin, uma a uma, pela linha). É uma chamada por skill, cada uma custa uma
  fração de centavo.
- **Skill nova:** quando o Grimório encontra uma skill nova (fora das de plugin), o Jev sugere o uso dela sozinho,
  uma vez. Na primeira vez que o Grimório roda, ele só anota as skills que já existem: essas ficam para o lote.
- Linha de comando: `node <herdr>/mods/skills-menu/uso.mjs ler | salvar <nome> <json> | sugerir [nome...]`.

Uma sugestão nunca sobrescreve uma seção que já existe.

**Idioma:** o texto copiado da descrição do autor costuma vir em inglês. Por isso a sugestão grava `traduzir: sim`
(🌐 no Grimório). Na próxima missão aberta pelo painel, a IA traduz o "quando usar" e o "quando não usar" dessas skills
para o idioma que você usa na ferramenta e apaga a marca, sem mudar a folha. Confirmar pelo editor também tira a marca.

## 5. Como a missão escolhe as skills

Ao abrir uma missão pelo **⚔ Herói**, o painel roda `board.mjs jev <arquivo>`:

1. **Pré-filtro local (sem custo):** entre as skills instaladas com folha verde ou amarela, soma +3 se o tipo da missão
   está em `tipos` e +1 para cada palavra-chave ou área encontrada no título, no objetivo e no contexto. Ficam as 5
   maiores.
2. **Mesma chamada da estrela:** o Jev recebe essas candidatas e devolve no máximo 2 (ou nenhuma).
3. **Missão:** grava `skills: a, b` na frontmatter, e os prompts da Fase 1, da Fase 2 e da central dizem
   "Carregue no início as skills: …".
4. **Thread de dungeon:** a central roda `board.mjs jev <arquivo> "<foco>"` e escreve na linha as estrelas e as
   skills: `- [aguardando] AAAA-MM-DD (claude ★2 +ponytail): foco`. O prompt da thread manda carregar essas skills.

Ao iniciar, o Salão mostra um aviso **🧰 Skills: …** com o nome e o "quando usar" de cada skill (ou "Nenhuma skill
escolhida"). As skills também aparecem numa etiqueta 🧰 por skill no cartão da missão (nome e para que serve) e ao lado
de cada thread na árvore da dungeon (passe o mouse para ver para que serve).

Antes de começar, a IA sempre diz quais skills vai usar e para quê e pergunta se pode seguir assim; ela só começa
depois do seu ok.

Sem a skill `jev-openrouter`, a chave ou a rede, a missão abre como antes, sem skills escolhidas.

## 6. Problemas comuns

- **Folha não muda depois de confirmar:** clique em ↻ no Grimório (ele também relê sozinho a cada minuto).
- **"invalid Unicode text" do Jev:** a API recusa emoji; o `jev.mjs` já tira os emoji antes de enviar. Se voltar,
  atualize a skill da guilda.
- **Nenhuma skill escolhida:** confira se as skills têm folha e se `tipos`/`palavras` combinam com a missão.
