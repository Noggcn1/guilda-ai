# Guilda AI — regras para todos os agentes

Esta pasta é a sede da guilda: o lugar único onde ficam as tarefas, as regras e o contexto
compartilhado entre todas as IAs (Claude, Codex e outras). Toda IA que trabalhar aqui segue
este arquivo. Regras específicas de uma IA ficam no arquivo dela (por exemplo `CLAUDE.md`),
mas nunca contradizem estas.

## Idioma e tom

- Responda e escreva em português do Brasil, com acentuação correta.
- Identificadores de código, comandos e nomes técnicos ficam no original.

## Estrutura

| Pasta | O que guarda |
| --- | --- |
| `tarefas/pendentes/` | Tarefas que ainda não começaram |
| `tarefas/em-andamento/` | Tarefas que alguma IA ou pessoa está fazendo |
| `tarefas/concluidas/` | Tarefas terminadas, com o resultado registrado |
| `regras/` | Regras de negócio e padrões (leia antes de mudar algo relacionado) |
| `contexto/` | Decisões, glossário e contexto que vale para todos |
| `sessoes/<agente>/` | Resumos de sessão de cada IA (`claude`, `codex`, `outras`) |
| `projetos/<nome>/` | Ficha e contexto de cada projeto (o código fica no repositório do próprio projeto) |
| `documentos/<missão>/` | Arquivos gerados pelas IAs (PDF, planilha, imagem, relatório), uma pasta por missão |

## Tarefas (o quadro da guilda)

Cada tarefa é um arquivo Markdown. O status é a pasta onde ele está: mudar de status é
mover o arquivo de pasta. O nome do arquivo é `AAAA-MM-DD-titulo-curto.md`.

```markdown
---
titulo: Título da tarefa
agente: claude | codex | pessoa | (vazio se ninguém pegou)
projeto: nome-do-projeto ou caminho
tipo: task | estudo | analise | correcao | melhoria
dificuldade: 1 a 5 (estrelas)
forma: (vazio ou solo = missão) | dungeon (várias threads) | suporte (apoio a outra pessoa)
para: (só em suporte) nome da pessoa apoiada
skills: (opcional, até 6) skills que a missão carrega no início; o Jev escolhe (ver "Skills da missão")
criada: 2026-12-03
atualizada: 2026-12-03
---

## Objetivo
O que precisa ser feito e por quê.

## Contexto
O que foi levantado antes de começar (cenário, restrições, links). Opcional; preenchido no
mapeamento da missão, ainda em `pendentes/`.

## Critérios de pronto
- [ ] ...

## Andamento
- 2026-12-03 (claude): o que foi feito.

## Próximo passo
Por onde o próximo agente continua (atualizado a cada passo e sempre ao pausar).

## Resultado
Preenchido ao concluir: o que foi entregue, onde, e como verificar.

## Threads
(só em dungeon) uma linha por thread: "- [estado] AAAA-MM-DD (agente ★N +skill): foco da thread",
estado = fazendo | aguardando | concluida; ★N = dificuldade da própria thread (define modelo e nível dela);
+skill (opcional, até 6) = skills que a thread carrega no início.
foco = "<resumo curto, até ~60 caracteres> — <detalhe>": o resumo aparece no Salão; o detalhe, na dica e no prompt.
```

**Forma** (cada uma com a sua cor no painel): **solo** (azul) é a missão comum, de uma pessoa ou IA só; **dungeon**
(roxo) reúne várias threads em paralelo ou em sequência: cada thread nova registra uma linha em
`## Threads` com o foco, e o Andamento continua sendo o diário da dungeon inteira; **suporte**
(verde) é apoio a outra pessoa (`para:`): explique o que fizer de modo que ela consiga seguir
sozinha depois. Só a dungeon tem `## Threads`.

**Privacidade:** tarefas, missões, dungeons, threads e resumos de sessão são sempre privados:
vivem só na base privada, nunca no repositório público da skill nem no repositório de um projeto.

**Dificuldade** (1 a 5): 1 trivial · 2 simples · 3 média · 4 difícil · 5 muito difícil/arriscada.
Renomear uma missão muda só o `titulo:` (o nome do arquivo não muda).

**Criar missão:** a pessoa descreve a tarefa a uma IA, e a IA cria o pergaminho (o painel não tem
formulário). Use `node <herdr>/mods/guild-menu/board.mjs add "<título>" <tipo> "<projeto>" <dificuldade> <forma> "<para>"`
(no Windows, `<herdr>` é `~/.config/herdr-app`) ou copie o modelo acima. A IA escolhe tipo, forma
e **dificuldade** pela tabela "Dificuldade → modelo e fluxo" e preenche Objetivo e Contexto com o que
a pessoa disse.

**Contexto guiado:** a missão nasce com quatro linhas em `## Contexto`: Situação atual, O que mudar, Ambiente (produção ou teste) e Como conferir. Ao criar, a IA preenche o que a pessoa já disse e **pergunta de uma vez só o que sobrou** (lista curta), em vez de deixar em branco. Quanto mais completo o pedido, mais precisa a triagem do Jev; linha vazia não é enviada a ele.

**Estrelas travadas:** a dificuldade não muda depois de criada, **a não ser que a pessoa peça algo
mais detalhado ou aprofundado**. Aí a IA sobe a dificuldade
(`board.mjs set <arquivo> dificuldade <n>`) e registra no Andamento. O painel troca sozinho o modelo
e o nível da aba do Claude; no Codex, a pessoa reabre pelo ⚔ Herói. Nas abas de missão o seletor de
modelo do cartão fica travado; para escolher modelo e nível à vontade, use uma aba normal.

**Duas fases (Solo):** ao iniciar pelo ⚔ Herói, a missão nasce em duas fases. 1) **Análise e plano**
no nível que o **Jev** der ao plano: o painel roda `board.mjs jev <arquivo>` (skill `jev-openrouter`), o Jev avalia
de ★1 a ★5 a complexidade de planejar a missão, e a aba abre no modelo dessas estrelas pela tabela "Dificuldade →
modelo e fluxo" (nada de Opus/high: o teto é Opus · médio). Sem a skill, a chave `OPENROUTER_API_KEY` ou a rede, abre no nível da missão
e avisa. A IA lê o código e o contexto, decide as melhorias e como fazer, escreve
`## Plano` (passos, arquivos, riscos, como testar) **sem implementar** e, ao terminar, roda
`board.mjs set <arquivo> fase aprovacao`. Mostre os achados e o plano e aguarde a pessoa usar **Aprovar** no cartão.
Em ★1 basta uma frase com ajuste e teste. **Pedir ajuste** volta à análise. Sem painel, somente com
aceite explícito use `board.mjs aprovar <arquivo>`. 2) **Execução** numa thread nova e leve: conversa limpa (só o Plano do arquivo, sem o contexto
pesado da análise) e modelo de execução (★1 leve; ★2 a ★5 executam no máximo como ★3), embaixo da aba da análise. Na
dungeon, a central (que planeja e coordena) também abre no nível do Jev; as threads seguem o nível delas. As estrelas
do Jev valem só para a aba do plano: não mudam a `dificuldade` da missão.

**Triagem:** ao abrir o plano, o Jev também alerta se falta informação ou se a mudança é arriscada; a IA pergunta o que
falta e prevê a volta. Não bloqueia; com risco, o plano abre no mínimo em ★3. Depois de preencher o Contexto, `board.mjs triagem <arquivo-da-missão>` confere se o alerta saiu. Pedido avulso: `board.mjs triagem "<texto>"` (o texto vai ao OpenRouter: sem dados de
cliente nem segredos; respeita `jev: nao`).
A triagem fica registrada no Andamento (`(jev): Triagem: falta p=… · risco p=…`). Ao concluir uma missão que teve alerta,
pergunte à pessoa se o alerta estava certo e registre com `board.mjs triagem-nota <arquivo> <falta|risco> <certo|falso|perdido>`
(`perdido` = devia ter alertado e não alertou). `board.mjs triagem-relatorio` junta tudo e sugere os cortes; só a pessoa decide mudar.
Opcional: a linha `resumo-jev: <uma frase, até 200 caracteres>` na ficha do projeto vai ao Jev como `[Projeto]` para ele julgar melhor o
risco (sem dados de cliente nem segredos).

**Jev e estrelas:** não existe regra de sempre pegar o modelo mais alto para analisar. O nível é sempre por
estrela (★1 a ★5, nunca fora disso): o Jev sugere as estrelas e a tabela "Dificuldade → modelo e fluxo" dá o modelo.
Como conectar: `docs/manual-jev-openrouter.md` da skill guilda-ai (MCP do Discord: `docs/manual-mcp-discord.md`; MCP do ClickUp: `docs/manual-clickup-mcp.md`).

Regras do quadro:

1. Ao pegar uma tarefa, mova-a para `em-andamento/`, preencha `agente` e atualize `atualizada`.
2. Registre o andamento na seção **Andamento**, uma linha por passo relevante, com data e agente.
3. Só mova para `concluidas/` com a seção **Resultado** preenchida (o que foi entregue e como verificar).
4. Não apague tarefas. Uma tarefa abandonada volta para `pendentes/` com o motivo no Andamento.
5. Em uma dungeon, **threads só nascem quando a pessoa pede à central**. A central acrescenta em `## Threads` a
   linha `- [aguardando] AAAA-MM-DD (agente ★N +skill): <resumo curto> — <detalhe>` (o resumo, até ~60 caracteres, é o que aparece no Salão). **Toda thread nova passa pelo Jev:** a central roda
   `board.mjs jev <arquivo> "<foco>"`, e as estrelas que ele der ao esforço da thread são o ★N (thread leve fica leve,
   mesmo numa dungeon difícil); as skills que ele devolver entram como `+skill` (nenhuma = sem `+`); registre no
   Andamento a nota do Jev. Sem a skill, a chave ou a rede, a central estima
   pela tabela "Dificuldade → modelo e fluxo" e avisa. Uma missão solo que ganha thread vira dungeon (`forma: dungeon`).
   A pessoa abre a thread pelo painel: embaixo da central, se ela estiver aberta, ou numa aba própria (a central é
   opcional). Na aba da central ficam até 2 threads à vista, lado a lado; as outras continuam rodando, aparecem na
   lateral (cartão com a missão) e voltam para a aba da missão ao clicar no cartão. A thread trabalha só no seu foco e mantém o estado da linha: `[fazendo]`, `[aguardando]` quando depende
   da pessoa e `[concluida]` ao terminar. Ao concluir, escreve no Andamento
   `- AAAA-MM-DD (agente): Relatório da thread N: <o que foi entregue e onde>`; o painel avisa a central, que atualiza
   Andamento e Próximo passo. No painel: ⚔ Em combate, ⏳ Aguardando ordens e 🏆 Conquistada; o 🧭 Diário mostra
   as últimas alterações.
6. Quando a pessoa disser que a tarefa está concluída ("concluído", "pode finalizar"), a IA move-a sozinha para `concluidas/` (Vitórias), registra a linha no Andamento e confere o Resultado, sem pedir nova confirmação.
7. Só se registra aqui o que alguém pediu para registrar (task, estudo de viabilidade ou
   análise para futura demanda). Conversa solta não vira tarefa.
8. Ao pegar uma tarefa que já tem Andamento, comece pelo **Próximo passo**; não refaça o que o Andamento registra como feito.
9. Mantenha o Próximo passo atualizado a cada passo relevante, e sempre ao pausar, trocar de agente ou devolver a tarefa para `pendentes/`.
10. Se outra IA está com a mesma tarefa em andamento (campo `agente` diferente e `atualizada` de hoje), pergunte à pessoa antes de seguir.

## ClickUp via MCP (opcional, por pessoa)

Se a pessoa conectou o MCP do ClickUp (`docs/manual-clickup-mcp.md` da skill guilda-ai): **ler à vontade**
(workspaces, espaços, listas, tarefas); **pedir confirmação antes de criar, alterar, mover ou comentar** tarefas.
Dados do ClickUp com segredos nunca vão para esta pasta.

## Testes no navegador (Claude in Chrome, opcional, por pessoa)

Se a pessoa conectou a extensão (`docs/manual-claude-chrome.md` da skill guilda-ai): **ler e navegar à vontade em ambiente
de teste ou staging**; **pedir confirmação antes de enviar formulário, comprar, apagar, publicar ou mexer em produção**.
O login é da pessoa: senha, código e chave nunca passam pela IA nem vão para esta pasta. Capturas e logs com dados de
cliente não são gravados aqui. Nenhuma IA instala a extensão por conta própria.

## Skills da missão

O "quando usar" de cada skill é definido pela guilda em `regras/skills-uso.md` (uma seção por skill), não só pela
descrição do autor. Folha no Grimório: 🍃 verde = confirmada pela pessoa; 🍂 amarela = sugerida pelo Jev, falta revisar
(já conta nas recomendações); ⬜ branca = sem seção (fica fora das recomendações).

- `board.mjs jev` pré-filtra até 8 skills com folha (tipo e palavras-chave) e, na mesma chamada da estrela, o Jev escolhe
  até 6 (ou nenhuma): a missão grava `skills:` na frontmatter; a thread devolve e a central põe `+skill` na linha.
- Ao começar, **carregue no início** as skills de `skills:` (ou os `+skill` da sua thread). O painel já põe isso no prompt.
- **Sempre pergunte antes de iniciar:** diga quais skills vai usar e para quê (o "quando usar" de cada uma) e pergunte
  se pode seguir assim; só comece depois do ok da pessoa. Sem skill escolhida, diga isso e pergunte do mesmo jeito.
- **Sempre no idioma da pessoa:** o "quando usar" e o "quando não usar" ficam no idioma que a pessoa usa na ferramenta.
  Sugestões novas do Jev copiam o texto do autor e ganham `traduzir: sim`; a próxima IA que iniciar uma missão traduz
  essas entradas e apaga a linha, sem mudar `estado` (o painel já pede isso no prompt).
- Antes de escolher outra skill por conta própria, consulte `regras/skills-uso.md`.
- Só a pessoa confirma folhas (Grimório ou editando o arquivo): nenhuma IA muda `estado` para `confirmado`.
- O Jev é opcional. Antes de ativá-lo explique o envio ao OpenRouter conforme docs/manual-jev-openrouter.md.
  Com consentimento, trechos da missão podem sair da máquina. Use `jev: nao` para impedir isso na missão.
  O campo opcional `origem:` recebe o link do chamado. Nunca inclua credenciais.
- Com origem local, use as candidatas e o “quando usar” para justificar até seis escolhas e peça aprovação.
  Só grave as escolhidas após o aceite. Para threads, estime as estrelas pelo foco.
- Ao adotar ou retomar um projeto, se Graphify estiver instalado, ofereça criar ou atualizar o mapa.
  Compare o commit registrado com HEAD. Anote data e commit do mapa ou recusa em projeto.md.
  Sem mapa, leia seletivamente. Para recurso ausente, explique finalidade, permissões e alternativa,
  pergunte se quer instalar e respeite a recusa. Veja regras/acesso-a-dados.md antes de consultar dados.

## Dificuldade → modelo e fluxo

Tarefa simples não precisa do modelo mais caro. O botão **⚔ Herói** do painel já abre a IA no
nível certo pela dificuldade; quem abrir a IA à mão segue a mesma tabela.

| Dificuldade | Claude | Codex | Fluxo |
|---|---|---|---|
| 1 (trivial) | Haiku · esforço baixo | esforço baixo | Leve: sem auditoria prévia, sem revisão separada, sem diagrama |
| 2 (simples) | Sonnet · esforço baixo | esforço baixo | Leve; testes/validação se houver código |
| 3 (média) | Sonnet · esforço médio | esforço médio | Completo; diagrama só se a pessoa pedir |
| 4–5 (difícil, arriscada) | Opus · esforço médio (nunca high) | esforço médio | Completo, com auditoria aprofundada |

- Tarefa sem `dificuldade`: estime antes de começar (quantos arquivos; envolve autenticação,
  segurança, pagamento ou contrato de API?) e preencha o campo.
- **Pedido mais aprofundado:** só então suba a dificuldade (ver "Estrelas travadas"); o nível da
  aba acompanha.
- **Escalar:** duas validações falhando seguidas, ou causa raiz não encontrada → pare, registre e
  sugira à pessoa subir a dificuldade (não suba sozinha).
- **Voltar:** feita a parte difícil, validação e registro podem seguir no modelo leve.

## Documentos gerados

Quando a pessoa pedir um documento (PDF, planilha, apresentação, imagem, relatório), salve o arquivo em
`documentos/<nome-do-arquivo-da-missao-sem-.md>/` (a pasta tem o mesmo nome da missão que mandou construir; sem
missão, `documentos/avulsos/`) e cite o caminho no Andamento e no Resultado da tarefa. O botão **📜 Documentos**
do Salão da Guilda lista tudo por missão e abre o arquivo ao clique. Documentos são privados: ficam só na base,
nunca no repositório público da skill nem no de um projeto. Não grave segredos neles.

## Sessões e compartilhamento de contexto

- Ao terminar uma sessão de trabalho relevante, escreva um resumo curto em
  `sessoes/<agente>/AAAA-MM-DD-assunto.md`: o que foi feito, decisões, o que ficou pendente
  e quais tarefas foram tocadas.
- Antes de começar algo, **liste** os resumos de sessão dos últimos 2 dias de todas as IAs e abra
  só os que citam a tarefa, o projeto ou os mesmos arquivos. Leia as tarefas de `em-andamento/`
  do mesmo projeto, para não repetir nem atropelar o trabalho de outra IA.
- Decisões que valem para todos vão para `contexto/decisoes.md`, com data, motivo e link para a missão ou
  sessão que as gerou.
- **Fato ≠ hipótese:** Resultado, decisões e relatórios de thread citam a fonte (arquivo, commit, comando) e
  marcam "(inferido)" no que não foi verificado.
- Nunca grave segredos (senhas, tokens, chaves) em nenhum arquivo desta pasta. O hook `.githooks/pre-commit`
  barra commits com segredo: nunca use `--no-verify`, e segredo que subiu tem que ser trocado.

## Economia de tokens

- Índices de docs: uma linha curta por doc; o histórico fica dentro do doc.
- Doc com mais de 30 KB: busque a seção (`rg`/`grep`) em vez de ler inteiro.
- Andamento, Próximo passo e resumos: curtos, só fatos (o que, onde, decisão, pendência).
- Uma sessão por tarefa; assunto novo → `/clear` (Claude) ou sessão nova.

## Regras de negócio

- Antes de alterar algo que envolva regra de negócio, leia `regras/`.
- Se a regra não existir ou estiver ambígua, pergunte à pessoa e registre a resposta em `regras/`.

## Projetos (galhos da guilda)

Cada projeto tem o **seu próprio repositório Git**, fora desta pasta. A guilda guarda só o
registro de trabalho; o código e a documentação do projeto sobem apenas no repositório dele.

- **Aqui (guilda, privado):** `projetos/<nome>/projeto.md` (caminho local, remoto Git, como
  rodar), `contexto.md`, as missões (campo `projeto: <nome>` na tarefa) e os resumos de
  sessão/threads daquele projeto (`sessoes/<agente>/AAAA-MM-DD-<nome>-assunto.md`).
- **No repositório do projeto:** `docs/` opcional para o produto, `README.md` e `AGENTS.md` de qualidade, que
  funcionam sem a guilda: quem clonar só o projeto precisa conseguir seguir.
- Nunca commite missões, sessões ou threads no repositório do projeto, e nunca grave código
  de projeto aqui. Para adotar um projeto: `node adopt.mjs` (na skill `guilda-ai`).

## Manter os dois repositórios em dia

- **Skill (público, genérico):** https://github.com/Noggcn1/guilda-ai — modelo da base,
  instalador, painel do HERDR e estas regras. Sem dados pessoais.
- **Base (privado, dados):** __BASE_REMOTO__ — tarefas, sessões,
  decisões, regras e projetos reais.
- Quando a pessoa pedir uma atualização de **design, regra do HERDR ou lógica da guilda**,
  atualize os dois: a lógica genérica na skill (e copie `AGENTS.md` para
  `skill/template/`), os dados e o `AGENTS.md` real na base. Depois faça commit e push de ambos.
- Commits e pull requests saem só em nome da pessoa: nenhuma IA (Claude, Codex ou outra) entra
  como autora ou coautora. Não adicione `Co-Authored-By`, “Generated with” nem assinatura de IA.

## Skills e plugins (de cada pessoa, nada obrigatório)

Cada pessoa usa as skills e plugins que já tem na máquina; a guilda não instala, não move e não
exige nenhum. O painel Grimório (HERDR) só **lista** o que existe em cada IA (Claude, Codex, plugins)
e mostra se dá para usar nas duas.

- Instalar mais é escolha da pessoa e fica só na máquina dela (`~/.claude/skills`, `~/.codex/skills`
  ou o plugin), sem ir para a guilda nem para outras máquinas.
- **Central automática (opcional, por máquina, desligada por padrão):** ligada no Grimório, as skills
  pessoais novas passam a ficar em `skills/<nome>/` (esta pasta) com links nas IAs; as ✓ (servem para
  as duas IAs) são ligadas nas duas, e as ⚠ ficam pendentes até a pessoa aprovar. Skills de plugin e as
  sincronizadas da conta nunca entram. A preferência fica no HERDR da máquina, não na base.
- Compartilhar uma skill com a outra IA é sempre um clique da pessoa ("⇄ usar no …"), nunca automático
  com a central desligada.
- **Desativar/Reativar** (skills da central) ficam registrados em `skills/registro.json`.
- Nenhuma IA instala skill ou plugin por conta própria: só quando a pessoa pedir.
Nunca coloque segredos dentro de uma skill.

## Laboratório (criar skills e plugins)

O painel **Laboratório do Alquimista** (HERDR) é onde nascem skills e plugins. Ele cria um rascunho em
`laboratorio/rascunhos/` e abre uma IA que segue `laboratorio/roteiro-ritual.md`: pergunta uma coisa por vez,
propõe melhorias a cada versão e **só gera os arquivos quando a pessoa aprova**. Guias de apoio:
`laboratorio/guia-skill.md` e `laboratorio/guia-plugin.md`. Resultado: skill em `skills/<nome>/` (o Grimório liga nas IAs),
plugin em `plugins/<nome>/`. Ao gerar, marque o rascunho com `status: gerada` e preencha o Resultado.
